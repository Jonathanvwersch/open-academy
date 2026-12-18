import { Hono } from 'hono';
import { afterEach, expect, test } from 'vitest';
import type { Database } from '../../db/client.js';
import type { ApiEnv } from '../../http/context.js';
import { registerAdminStats } from './stats.js';

const previous = process.env.STATS_TOKEN;

afterEach(() => {
  if (previous === undefined) delete process.env.STATS_TOKEN;
  else process.env.STATS_TOKEN = previous;
});

function statsApp(db: Database = {} as Database) {
  const app = new Hono<ApiEnv>();
  registerAdminStats(app, db);
  return app;
}

test('stats stay disabled until STATS_TOKEN is configured', async () => {
  delete process.env.STATS_TOKEN;
  const response = await statsApp().request('/api/admin/stats');
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ error: 'Stats are not configured.' });
});

test('missing and invalid bearer tokens are rejected before the database is read', async () => {
  process.env.STATS_TOKEN = 'stats-secret';
  const db = {
    select() {
      throw new Error('stats query ran');
    },
  } as unknown as Database;
  const app = statsApp(db);
  const missing = await app.request('/api/admin/stats');
  const wrong = await app.request('/api/admin/stats', {
    headers: { authorization: 'Bearer not-the-secret' },
  });
  const prefix = await app.request('/api/admin/stats', {
    headers: { authorization: 'Bearer stats-secret-and-more' },
  });
  expect(missing.status).toBe(401);
  expect(wrong.status).toBe(401);
  expect(prefix.status).toBe(401);
  expect(await wrong.json()).toEqual({ error: 'Unauthorized.' });
});

test('since and until must be ordered ISO-8601 timestamps', async () => {
  process.env.STATS_TOKEN = 'stats-secret';
  const headers = { authorization: 'Bearer stats-secret' };
  const app = statsApp();
  expect((await app.request('/api/admin/stats?since=yesterday', { headers })).status).toBe(400);
  expect((await app.request('/api/admin/stats?until=2026-13-40', { headers })).status).toBe(400);
  const reversed = await app.request(
    '/api/admin/stats?since=2026-02-02T00:00:00.000Z&until=2026-02-01T00:00:00.000Z',
    { headers },
  );
  expect(reversed.status).toBe(400);
  expect(await reversed.json()).toEqual({ error: 'since must be before until.' });
  const hours = await app.request('/api/admin/stats?hours=0', { headers });
  const fractional = await app.request('/api/admin/stats?hours=1.5', { headers });
  const huge = await app.request('/api/admin/stats?hours=9000', { headers });
  expect(hours.status).toBe(400);
  expect(fractional.status).toBe(400);
  expect(huge.status).toBe(400);
  expect(await hours.json()).toEqual({ error: 'hours must be a whole number from 1 to 8760.' });
});
