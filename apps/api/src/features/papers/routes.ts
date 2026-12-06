import type { Hono } from 'hono';
import { z } from 'zod';
import type { ApiEnv, ApiServices } from '../../http/context.js';
import { judgeExplanation } from '../tutor/judge-explanation.js';
import type { PaperPdfLoader } from './pdf-loader.js';

export function registerPaperRoutes(
  api: Hono<ApiEnv>,
  deps: Pick<ApiServices, 'content' | 'learner' | 'tutor'> & {
    loadPdf: PaperPdfLoader;
  },
) {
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
    const paper = (await deps.content(c)).papersById.get(c.req.param('id'));
    if (!paper) return c.json({ error: 'Paper not found' }, 404);
    try {
      const { bytes, sha256 } = await deps.loadPdf(paper);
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
