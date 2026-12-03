import { createHash } from 'node:crypto';
import type { IndexedPaper } from '@open-academy/engine';
import { and, eq, sql } from 'drizzle-orm';
import type { Hono } from 'hono';
import { z } from 'zod';
import { paperFiles, paperPages } from '../../db/schema.js';
import type { ApiEnv, ApiServices } from '../../http/context.js';
import { judgeExplanation } from '../tutor/judge-explanation.js';
import type { PaperFetcher } from './fetcher.js';
import { defaultPaperFetcher, paperSourceKey } from './fetcher.js';

type CachedPdf = { bytes: Buffer; sha256: string };

export function registerPaperRoutes(
  api: Hono<ApiEnv>,
  deps: Pick<ApiServices, 'db' | 'content' | 'learner' | 'tutor'> & {
    paperFetcher?: PaperFetcher;
  },
) {
  const pdfLoads = new Map<string, Promise<CachedPdf>>();
  const fetcher = deps.paperFetcher ?? defaultPaperFetcher();
  const loadPdf = async (paper: IndexedPaper) => {
    const source = paperSourceKey(paper);
    const key = JSON.stringify([paper.id, source]);
    const [cached] = await deps.db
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
      return deps.db.transaction(async (tx) => {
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
  const paperFor = async (id: string) => (await deps.content()).papersById.get(id);

  api.get('/papers', async (c) => {
    const response = await deps.learner(c).papers();
    return c.json(response.body, response.status);
  });
  api.get('/papers/:id', async (c) => {
    const response = await deps.learner(c).paper({ id: c.req.param('id') });
    return c.json(response.body, response.status);
  });
  api.put('/papers/:id/progress', async (c) => {
    const response = await deps.learner(c).savePaperProgress({
      id: c.req.param('id'),
      body: await c.req.json().catch(() => ({})),
    });
    return c.json(response.body, response.status);
  });
  api.post('/papers/:id/summary', async (c) => {
    const body = await c.req.json().catch(() => ({}));
    if (
      !z.object({ activityId: z.string().uuid().optional() }).passthrough().safeParse(body).success
    ) {
      return c.json({ error: 'Invalid paper summary' }, 400);
    }
    const response = await deps
      .learner(c, { judgeExplanation: judgeExplanation(deps.tutor(c)) })
      .submitPaperSummary({
        id: c.req.param('id'),
        body,
      });
    return c.json(response.body, response.status);
  });
  api.get('/papers/:id/pdf', async (c) => {
    const paper = await paperFor(c.req.param('id'));
    if (!paper) return c.json({ error: 'Paper not found' }, 404);
    try {
      const { bytes, sha256 } = await loadPdf(paper);
      const headers = { ETag: `"${sha256}"`, 'Cache-Control': 'private, no-cache' };
      if (c.req.header('If-None-Match') === headers.ETag) return c.body(null, 304, headers);
      return c.body(Uint8Array.from(bytes), 200, {
        'Content-Type': 'application/pdf',
        ...headers,
      });
    } catch {
      return c.json({ error: 'Paper PDF is unavailable.' }, 502);
    }
  });
}
