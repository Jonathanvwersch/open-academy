import { createHash } from 'node:crypto';
import type { IndexedPaper } from '@open-academy/engine';
import { and, eq, sql } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { paperFiles, paperPages } from '../../db/schema.js';
import { defaultPaperFetcher, type PaperFetcher, paperSourceKey } from './fetcher.js';

export type PaperPdfLoader = (paper: IndexedPaper) => Promise<{ bytes: Buffer; sha256: string }>;

export function createPaperPdfLoader(
  db: Database,
  fetcher: PaperFetcher = defaultPaperFetcher(),
): PaperPdfLoader {
  const pdfLoads = new Map<string, ReturnType<PaperPdfLoader>>();
  return async (paper: IndexedPaper) => {
    const source = paperSourceKey(paper);
    const key = JSON.stringify([paper.id, source]);
    const [cached] = await db
      .select({ bytes: paperFiles.bytes, sha256: paperFiles.sha256 })
      .from(paperFiles)
      .where(and(eq(paperFiles.paperId, paper.id), eq(paperFiles.source, source)))
      .limit(1);
    if (cached) return cached;
    const existing = pdfLoads.get(key);
    if (existing) return existing;
    const pending = (async () => {
      const bytes = Buffer.from(await fetcher.fetch(paper));
      if (bytes.length > 40 * 1024 * 1024 || bytes.subarray(0, 4).toString() !== '%PDF') {
        throw new Error('Fetched file is not a valid PDF under 40 MB');
      }
      const sha256 = createHash('sha256').update(bytes).digest('hex');
      return db.transaction(async (tx) => {
        const file = {
          paperId: paper.id,
          source,
          bytes,
          sha256,
          fetchedAt: new Date(),
          pageCount: null,
        };
        const changed = await tx
          .insert(paperFiles)
          .values(file)
          .onConflictDoUpdate({
            target: paperFiles.paperId,
            set: file,
            setWhere: sql`${paperFiles.source} is distinct from ${source}`,
          })
          .returning({ id: paperFiles.paperId });
        if (changed.length) {
          await tx.delete(paperPages).where(eq(paperPages.paperId, paper.id));
          return { bytes, sha256 };
        }
        const [winner] = await tx
          .select({ bytes: paperFiles.bytes, sha256: paperFiles.sha256 })
          .from(paperFiles)
          .where(eq(paperFiles.paperId, paper.id));
        return winner;
      });
    })();
    pdfLoads.set(key, pending);
    try {
      return await pending;
    } finally {
      pdfLoads.delete(key);
    }
  };
}
