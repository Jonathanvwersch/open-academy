import type { Hono } from 'hono';
import { z } from 'zod';
import { type Database, probeDatabase } from '../db/client.js';
import type { ApiEnv } from './context.js';

const HealthResponseSchema = z.union([
  z.object({ ok: z.literal(true), db: z.literal(true) }),
  z.object({ ok: z.literal(false), db: z.literal(false), reason: z.literal('db_unavailable') }),
]);

export function registerHealth(app: Hono<ApiEnv>, db: Database) {
  let healthyUntil = 0;
  let checking: Promise<boolean> | undefined;
  async function checkDatabase() {
    if (!(await probeDatabase(db))) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      if (!(await probeDatabase(db))) {
        console.warn('Database health check failed after retry');
        return false;
      }
    }
    healthyUntil = Date.now() + 60_000;
    return true;
  }
  app.get('/api/health', async (context) => {
    if (Date.now() >= healthyUntil) {
      checking ??= checkDatabase().finally(() => {
        checking = undefined;
      });
      if (!(await checking)) {
        return context.json(
          HealthResponseSchema.parse({ ok: false, db: false, reason: 'db_unavailable' }),
          503,
        );
      }
    }
    return context.json(HealthResponseSchema.parse({ ok: true, db: true }));
  });
}
