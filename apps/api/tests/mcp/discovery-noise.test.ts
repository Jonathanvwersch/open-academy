import { eq } from 'drizzle-orm';
import { afterAll, afterEach, expect, test, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { mcpEvents, mcpGrants } from '../../src/db/schema.js';
import { createStudyIdentity } from '../../src/features/public-lessons/authorization.js';
import { call, connect, endpoint, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const content = await loadContent('tests/fixtures/content');
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

test('discovery-only OAuth connections count once without event rows or repeated queries', async () => {
  const token = crypto.randomUUID();
  vi.stubEnv('STATS_TOKEN', token);
  let now = Date.now();
  const app = createApp({ db, content, demo: { ttlHours: 24 }, authClock: () => new Date(now) });
  const stats = async (suffix = '') => {
    const response = await app.request(`/api/admin/stats${suffix}`, {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(response.status).toBe(200);
    return response.json();
  };
  const before = await stats();
  const owner = await connect(app);
  const headers = {
    authorization: `Bearer ${(await owner.provider.tokens())?.access_token}`,
    accept: 'application/json, text/event-stream',
    'content-type': 'application/json',
  };
  const post = (method: string) =>
    app.request(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        jsonrpc: '2.0',
        method,
        id: method.startsWith('notifications/') ? undefined : 1,
        params: {},
      }),
    });
  const select = vi.spyOn(db, 'select');
  const insert = vi.spyOn(db, 'insert');
  expect((await app.request(endpoint, { headers })).status).toBe(405);
  expect(select).not.toHaveBeenCalled();
  for (const method of [
    'server/discover',
    'server/discover',
    'tools/list',
    'resources/list',
    'resources/templates/list',
    'prompts/list',
    'notifications/initialized',
    'notifications/custom',
  ]) {
    expect((await post(method)).status).toBe(method.startsWith('notifications/') ? 202 : 200);
  }
  expect(select).toHaveBeenCalledTimes(1);
  expect(insert).not.toHaveBeenCalled();
  const after = await stats();
  expect(after.summary.newGrants).toBe(before.summary.newGrants + 1);
  expect(after.approximatePerInstance.protocolNoise).toBe(9);
  expect(await stats(`/events?includeNoise=true&userId=${owner.userId}`)).toMatchObject({
    approximatePerInstance: { protocolNoise: 9 },
    events: [],
    count: 0,
  });
  now += 31_000;
  select.mockClear();
  expect((await post('tools/list')).status).toBe(200);
  expect(select).toHaveBeenCalledTimes(1);
  const client = await owner.open();
  try {
    await call(client, 'list_courses');
    const rows = await db
      .select({ method: mcpEvents.rpcMethod })
      .from(mcpEvents)
      .where(eq(mcpEvents.userId, owner.userId));
    expect(rows.map((row) => row.method).sort()).toEqual(['initialize', 'tools/call']);
    await post('tools/list');
    await db.delete(mcpGrants).where(eq(mcpGrants.userId, owner.userId));
    expect((await post('tools/call')).status).toBe(401);
    expect((await post('server/discover')).status).toBe(401);
  } finally {
    await client.close();
    await db.delete(mcpEvents).where(eq(mcpEvents.userId, owner.userId));
  }
});

test('protocol cache isolates tokens and resources and never extends access expiry', async () => {
  const app = createApp({ db, content, demo: { ttlHours: 24 } });
  const a = await connect(app);
  const b = await connect(app);
  const first = `Bearer ${(await a.provider.tokens())?.access_token}`;
  const second = `Bearer ${(await b.provider.tokens())?.access_token}`;
  const now = new Date();
  const expiry = new Date(+now + 1000);
  await db.update(mcpGrants).set({ accessUntil: expiry }).where(eq(mcpGrants.userId, a.userId));
  const identity = createStudyIdentity(db);
  const resource = endpoint.href;
  expect((await identity(first, resource, now, 'protocol'))?.id).toBe(a.userId);
  expect((await identity(second, resource, now, 'protocol'))?.id).toBe(b.userId);
  expect(
    await identity(first, 'https://other.example/api/mcp/study', now, 'protocol'),
  ).toBeUndefined();
  expect(await identity(first, resource, expiry, 'protocol')).toBeUndefined();
});
