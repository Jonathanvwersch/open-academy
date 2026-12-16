import type { EngineResult } from '@open-academy/engine';
import type { Context, Hono } from 'hono';
import type { ApiEnv, ApiServices } from '../../http/context.js';

const send = (context: Context<ApiEnv>, result: EngineResult) =>
  context.json(result.body, result.status);

export function registerSkillRoutes(api: Hono<ApiEnv>, deps: ApiServices) {
  api.post('/skills/diagnostic', async (context) =>
    send(
      context,
      await deps.learner(context).saveSkillDiagnostic({
        body: await context.req.json().catch(() => null),
      }),
    ),
  );
  api.post('/skills/evidence', async (context) =>
    send(
      context,
      await deps.learner(context).updateSkillEvidence({
        body: await context.req.json().catch(() => null),
      }),
    ),
  );
  api.get('/skills/map', async (context) =>
    send(
      context,
      await deps.learner(context).readSkillMap({
        diagnosticId: context.req.query('diagnosticId'),
        courseId: context.req.query('courseId'),
        topic: context.req.query('topic'),
      }),
    ),
  );
}
