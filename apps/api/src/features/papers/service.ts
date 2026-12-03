import { fileURLToPath } from 'node:url';
import type { IndexedPaper } from '@open-academy/engine';
import { and, asc, between, eq, isNull } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { paperFiles, paperPages } from '../../db/schema.js';
import { paperSourceKey } from './fetcher.js';

type PaperPdfDocument = {
  numPages: number;
  getPage(pageNumber: number): Promise<{
    getTextContent(): Promise<{ items: unknown[] }>;
  }>;
};

type PaperPdfLoader = (bytes: Uint8Array) => Promise<PaperPdfDocument>;

async function loadPaperPdfDocument(bytes: Uint8Array): Promise<PaperPdfDocument> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const standardFontDataUrl = fileURLToPath(
    new URL('../../standard_fonts/', import.meta.resolve('pdfjs-dist/legacy/build/pdf.mjs')),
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
          .join(' '),
      });
    }
    if (rows.length) await tx.insert(paperPages).values(rows);
    await tx.update(paperFiles).set({ pageCount: document.numPages }).where(version);
  });
  return window();
}
