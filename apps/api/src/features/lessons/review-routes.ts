import type { EngineResult } from '@open-academy/engine';
import type { Context, Hono } from 'hono';
import { setCookie } from 'hono/cookie';
import type { ApiEnv, ApiServices } from '../../http/context.js';

const send = (context: Context<ApiEnv>, result: EngineResult) =>
  context.json(result.body, result.status);

export function registerLessonsRoutes(api: Hono<ApiEnv>, deps: ApiServices) {
  api.get('/lessons/:conceptId', async (context) => {
    return send(
      context,
      await deps.learner(context).lesson({ conceptId: context.req.param('conceptId') }),
    );
  });
  api.get('/lessons/:conceptId/review', async (context) => {
    const conceptId = context.req.param('conceptId');
    const result = await deps.learner(context).lessonReview({ conceptId });
    // OAuth can open from a desktop client without a browser referrer.
    const page = URL.parse(context.req.header('Referer') ?? '');
    if (
      result.status === 200 &&
      page?.origin === new URL(context.req.url).origin &&
      page.pathname === `/lessons/${conceptId}`
    ) {
      setCookie(context, 'academy_starter_topic', conceptId, {
        path: '/api/mcp/oauth/authorize',
        httpOnly: true,
        sameSite: 'Lax',
        secure: page.protocol === 'https:',
        maxAge: 600,
      });
    }
    return send(context, result);
  });
}
