import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { EngineResult, IndexedPaper } from '@open-academy/engine';
import { and, asc, between, eq, isNull } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { paperFiles, paperPages } from '../../db/schema.js';
import { paperSourceKey } from './fetcher.js';
import type { PaperPdfLoader as CachedPaperPdfLoader } from './pdf-loader.js';

type PaperPdfDocument = {
  numPages: number;
  getPage(pageNumber: number): Promise<{
    getTextContent(): Promise<{ items: unknown[] }>;
  }>;
};

type PaperPdfLoader = (bytes: Uint8Array) => Promise<PaperPdfDocument>;

async function loadPaperPdfDocument(bytes: Uint8Array): Promise<PaperPdfDocument> {
  const staged = new URL('./pdfjs/pdf.mjs', import.meta.url);
  const bundled = existsSync(staged);
  const pdfModuleUrl = bundled
    ? staged
    : new URL(import.meta.resolve('pdfjs-dist/legacy/build/pdf.mjs'));
  const pdfjs = (await import(
    pdfModuleUrl.href
  )) as typeof import('pdfjs-dist/legacy/build/pdf.mjs');
  const standardFontDataUrl = fileURLToPath(
    new URL(bundled ? './standard_fonts/' : '../../standard_fonts/', pdfModuleUrl),
  );
  return pdfjs.getDocument({ data: Uint8Array.from(bytes), standardFontDataUrl }).promise;
}

export async function readPaperPages(
  db: Database,
  paper: IndexedPaper,
  firstPage: number,
  loadDocument: PaperPdfLoader = loadPaperPdfDocument,
) {
  const paperId = paper.id;
  const source = paperSourceKey(paper);
  const version = and(eq(paperFiles.paperId, paperId), eq(paperFiles.source, source));
  const window = () =>
    db
      .select({ page: paperPages.page, text: paperPages.text })
      .from(paperPages)
      .innerJoin(paperFiles, eq(paperFiles.paperId, paperPages.paperId))
      .where(and(version, between(paperPages.page, firstPage, firstPage + 1)))
      .orderBy(asc(paperPages.page));
  const pages = await window();
  if (pages.length) return pages;
  await db.transaction(async (tx) => {
    const [file] = await tx
      .select({ bytes: paperFiles.bytes })
      .from(paperFiles)
      .where(and(version, isNull(paperFiles.pageCount)))
      .for('update');
    if (!file) return;
    const document = await loadDocument(file.bytes);
    const rows = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      rows.push({
        paperId,
        page: pageNumber,
        text: content.items
          .map((item) =>
            typeof item === 'object' &&
            item !== null &&
            'str' in item &&
            typeof item.str === 'string'
              ? item.str
              : '',
          )
          .join(' ')
          // PDF text layers can include null characters, which PostgreSQL text rejects.
          .replaceAll('\u0000', ''),
      });
    }
    if (rows.length) await tx.insert(paperPages).values(rows);
    await tx.update(paperFiles).set({ pageCount: document.numPages }).where(version);
  });
  return window();
}

export async function readPaperPage(
  db: Database,
  loadPdf: CachedPaperPdfLoader,
  paper: IndexedPaper | undefined,
  page: number,
): Promise<EngineResult> {
  if (!paper) return { status: 404, body: { error: 'Paper not found.' } };
  const read = async () =>
    (await readPaperPages(db, paper, page)).find((item) => item.page === page);
  let selectedPage: Awaited<ReturnType<typeof read>>;
  try {
    selectedPage = await read();
    if (!selectedPage) {
      await loadPdf(paper);
      selectedPage = await read();
    }
  } catch {
    return { status: 422, body: { error: 'The paper PDF text is unavailable.' } };
  }
  if (!selectedPage) return { status: 404, body: { error: 'PDF page not found.' } };
  const text = selectedPage.text.trim();
  if (!text) {
    return {
      status: 422,
      body: { error: 'This PDF page has no extractable text. Open the original PDF.' },
    };
  }
  const maxCharacters = 12_000;
  return {
    status: 200,
    body: {
      paperId: paper.id,
      title: paper.title,
      page,
      text: text.slice(0, maxCharacters),
      truncated: text.length > maxCharacters,
    },
  };
}
