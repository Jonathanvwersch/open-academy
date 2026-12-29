import type { EngineResult } from '@open-academy/engine';
import type { Context, Hono, Next } from 'hono';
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
    return send(context, result);
  });
}

// A hover may preload the review from a course page. Use the actual referring
// page of subsequent learner requests, independent of which resource was fetched.
export async function rememberLessonView(context: Context<ApiEnv>, next: Next) {
  await next();
  if (!context.res.ok) return;
  const page = URL.parse(context.req.header('Referer') ?? '');
  const topic = page?.pathname.match(/^\/lessons\/([a-z0-9-]+)$/)?.[1];
  if (!topic || !page || page.origin !== new URL(context.req.url).origin) return;
  setCookie(context, 'academy_starter_topic', topic, {
    path: '/api/mcp/oauth/authorize',
    httpOnly: true,
    sameSite: 'Lax',
    secure: page.protocol === 'https:',
    maxAge: 600,
  });
}
