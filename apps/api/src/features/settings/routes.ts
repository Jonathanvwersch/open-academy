import type { EngineResult } from '@open-academy/engine';
import type { Context, Hono } from 'hono';
import type { ApiEnv, ApiServices } from '../../http/context.js';

const send = (context: Context<ApiEnv>, result: EngineResult) =>
  context.json(result.body, result.status);

export function registerSettingsRoutes(api: Hono<ApiEnv>, deps: ApiServices) {
  api.get('/settings', async (context) => {
    return send(context, await deps.learner(context).settings());
  });
  api.get('/settings/tutoring-memory', async (context) => {
    // Vercel forwards the catch-all rewrite's path parameter in the query string.
    const { path: _rewritePath, ...query } = context.req.query();
    return send(context, await deps.learner(context).tutoringMemory({ query }));
  });
  api.put('/settings/tutoring-memory', async (context) => {
    const body = await context.req.json().catch(() => null);
    return send(context, await deps.learner(context).updateTutoringMemory({ body, source: 'web' }));
  });
  api.put('/settings', async (context) => {
    const body = await context.req.json().catch(() => ({}));
    return send(context, await deps.learner(context).saveSettings({ body }));
  });
}
