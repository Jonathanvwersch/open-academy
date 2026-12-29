import { randomUUID } from 'node:crypto';
import { and, gte, inArray, lte } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { mcpEvents, users } from '../../src/db/schema.js';

const db = createDb(env.TEST_DATABASE_URL);
const previousToken = process.env.STATS_TOKEN;
const statsToken = `stats-errors-${randomUUID()}`;
process.env.STATS_TOKEN = statsToken;
const since = new Date('2035-06-01T00:00:00.000Z');
const until = new Date('2035-06-01T02:00:00.000Z');
const payloadSince = new Date('2035-06-02T00:00:00.000Z');
const payloadUntil = new Date('2035-06-02T02:00:00.000Z');
const createdUserIds: string[] = [];
const headers = { authorization: `Bearer ${statsToken}` };

afterAll(async () => {
  if (previousToken === undefined) delete process.env.STATS_TOKEN;
  else process.env.STATS_TOKEN = previousToken;
  await db
    .delete(mcpEvents)
    .where(and(gte(mcpEvents.createdAt, since), lte(mcpEvents.createdAt, until)));
  await db
    .delete(mcpEvents)
    .where(and(gte(mcpEvents.createdAt, payloadSince), lte(mcpEvents.createdAt, payloadUntil)));
  if (createdUserIds.length > 0) {
    await db.delete(mcpEvents).where(inArray(mcpEvents.userId, createdUserIds));
    await db.delete(users).where(inArray(users.id, createdUserIds));
  }
  await db.$client.end();
});

test('hours sets the stats window and does not override explicit bounds', async () => {
  process.env.STATS_TOKEN = statsToken;
  const content = await loadContent('tests/fixtures/content');
  const app = createApp({ db, content, demo: { ttlHours: 24 }, tutorProvider: null });
  const longer = await app.request('/api/admin/stats?hours=48', { headers });
  const longerBody = (await longer.json()) as { window: { since: string; until: string } };
  expect(longer.status).toBe(200);
  expect(
    new Date(longerBody.window.until).getTime() - new Date(longerBody.window.since).getTime(),
  ).toBe(48 * 60 * 60 * 1000);

  const pinned = await app.request(
    `/api/admin/stats?since=${since.toISOString()}&until=${until.toISOString()}&hours=1`,
    { headers },
  );
  expect(pinned.status).toBe(200);
  expect(await pinned.json()).toMatchObject({
    window: { since: since.toISOString(), until: until.toISOString() },
  });
});

test('admin stats separate protocol noise from real tool failures', async () => {
  process.env.STATS_TOKEN = statsToken;
  const [ada] = await db
    .insert(users)
    .values({
      displayName: 'Stats noise Ada',
      createdAt: new Date('2035-05-01T00:00:00.000Z'),
    })
    .returning();
  if (!ada) throw new Error('Expected fixture learner');
  createdUserIds.push(ada.id);
  const base = since.getTime() + 60_000;
  const toolErrors = Array.from({ length: 21 }, (_, index) =>
    event(ada, 'tools/call', 'save_skill_diagnostic', 200, true, new Date(base + index * 1000), {
      errorMessage: `diagnostic ${index}`,
    }),
  );
  await db
    .insert(mcpEvents)
    .values([
      event(null, null, null, 405, true, new Date(base - 50_000)),
      event(null, null, null, 499, true, new Date(base - 40_000)),
      event(null, null, null, 403, true, new Date(base - 30_000), { method: 'OPTIONS' }),
      event(null, 'initialize', null, 500, true, new Date(base - 20_000)),
      event(null, null, null, 429, true, new Date(base - 15_000)),
      event(null, null, null, 400, true, new Date(base - 10_000)),
      event(null, null, null, 403, true, new Date(base - 5_000)),
      event(null, null, null, 401, true, new Date(base - 4_000)),
      event(null, 'tools/call', 'submit_answer', 401, true, new Date(base - 3_000)),
      event(null, 'tools/call', 'list_courses', 200, false, new Date(base - 2_000)),
      ...toolErrors,
    ]);

  const content = await loadContent('tests/fixtures/content');
  const app = createApp({ db, content, demo: { ttlHours: 24 }, tutorProvider: null });
  const response = await app.request(
    `/api/admin/stats?since=${since.toISOString()}&until=${until.toISOString()}`,
    { headers },
  );
  expect(response.status).toBe(200);
  const body = (await response.json()) as {
    summary: {
      totalEvents: number;
      errors: number;
      unauthorized401s: number;
      protocolNoise: number;
      realErrors: number;
      toolCalls: number;
    };
    toolErrors: Array<{
      toolName: string;
      errorMessage: string | null;
      userId: string | null;
      displayName: string | null;
      createdAt: string;
    }>;
  };
  expect(body.summary).toMatchObject({
    totalEvents: 31,
    errors: 30,
    unauthorized401s: 2,
    protocolNoise: 3,
    realErrors: 25,
    toolCalls: 23,
  });
  expect(body.toolErrors).toHaveLength(20);
  expect(body.toolErrors[0]).toMatchObject({
    toolName: 'save_skill_diagnostic',
    userId: ada.id,
    displayName: 'Stats noise Ada',
    errorMessage: 'diagnostic 20',
    createdAt: new Date(base + 20_000).toISOString(),
  });
  expect(body.toolErrors[19]).toMatchObject({ errorMessage: 'diagnostic 1' });
  expect(body.toolErrors.some((row) => row.toolName === 'submit_answer')).toBe(false);
});

test('HTTP 413 payload failures count as real tool errors', async () => {
  process.env.STATS_TOKEN = statsToken;
  const [ada] = await db
    .insert(users)
    .values({
      displayName: 'Stats payload Ada',
      createdAt: new Date('2035-05-01T00:00:00.000Z'),
    })
    .returning();
  if (!ada) throw new Error('Expected fixture learner');
  createdUserIds.push(ada.id);
  const createdAt = new Date(payloadSince.getTime() + 60_000);
  await db.insert(mcpEvents).values([
    event(ada, 'tools/call', 'save_course_draft', 413, true, createdAt, {
      errorMessage:
        'The request body is too large. Send a smaller request. For a course draft, save fewer files at a time and continue with the ID and revision from the last save.',
    }),
    event(ada, 'tools/call', 'list_courses', 200, false, new Date(createdAt.getTime() + 1000)),
  ]);

  const content = await loadContent('tests/fixtures/content');
  const app = createApp({ db, content, demo: { ttlHours: 24 }, tutorProvider: null });
  const response = await app.request(
    `/api/admin/stats?since=${payloadSince.toISOString()}&until=${payloadUntil.toISOString()}`,
    { headers },
  );
  expect(response.status).toBe(200);
  const body = (await response.json()) as {
    summary: { realErrors: number; toolCalls: number };
    toolErrors: Array<{ toolName: string; errorMessage: string | null; userId: string | null }>;
  };
  expect(body.summary).toMatchObject({ realErrors: 1, toolCalls: 2 });
  expect(body.toolErrors).toEqual([
    expect.objectContaining({
      toolName: 'save_course_draft',
      userId: ada.id,
      errorMessage:
        'The request body is too large. Send a smaller request. For a course draft, save fewer files at a time and continue with the ID and revision from the last save.',
    }),
  ]);
});

function event(
  user: { id: string } | null,
  rpcMethod: string | null,
  toolName: string | null,
  status: number,
  isError: boolean,
  createdAt: Date,
  extras: { errorMessage?: string | null; method?: string | null } = {},
) {
  return {
    endpoint: 'study' as const,
    rpcMethod,
    toolName,
    userId: user?.id ?? null,
    grantId: null,
    clientName:
      toolName === 'save_skill_diagnostic' || toolName === 'list_courses' ? 'Cursor' : null,
    userAgent: 'ua-noise',
    status,
    isError,
    errorMessage: extras.errorMessage ?? null,
    method: extras.method ?? 'POST',
    durationMs: 12,
    createdAt,
  };
}

test('admin counters include anonymous probes on this instance within the selected window', async () => {
  const content = await loadContent('tests/fixtures/content');
  const app = createApp({ db, content, demo: { ttlHours: 24 } });
  for (const [path, status] of [
    ['/api/mcp', 200],
    ['/api/mcp/study', 401],
  ] as const) {
    for (const method of ['initialize', 'server/discover']) {
      const response = await app.request(path, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method,
          params: {
            protocolVersion: '2025-06-18',
            capabilities: {},
            clientInfo: { name: 'Cursor', version: '1' },
          },
        }),
      });
      expect(response.status).toBe(status);
    }
  }
  await app.request('/api/mcp', { headers: { 'user-agent': 'HostedMCPBot' } });
  const stats = await app.request('/api/admin/stats', { headers });
  expect(await stats.json()).toMatchObject({
    approximatePerInstance: { unauthorized401s: 2, protocolNoise: 2, livenessBots: 1 },
  });
  const historical = await app.request('/api/admin/stats?until=2020-01-01', { headers });
  expect(await historical.json()).toMatchObject({
    approximatePerInstance: { unauthorized401s: 0, protocolNoise: 0, livenessBots: 0 },
  });
});
