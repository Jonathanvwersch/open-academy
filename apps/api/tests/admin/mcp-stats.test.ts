import { randomUUID } from 'node:crypto';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { and, eq, gte, inArray, lte } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { mcpClients, mcpEvents, mcpGrants, users } from '../../src/db/schema.js';

const db = createDb(env.TEST_DATABASE_URL);
const previousToken = process.env.STATS_TOKEN;
const statsToken = `stats-${randomUUID()}`;
process.env.STATS_TOKEN = statsToken;
const since = new Date('2035-04-17T15:00:00.000Z');
const until = new Date('2035-04-17T16:00:00.000Z');
const noiseSince = new Date('2035-06-01T00:00:00.000Z');
const noiseUntil = new Date('2035-06-01T02:00:00.000Z');
const inside = new Date('2035-04-17T15:30:00.000Z');
const later = new Date('2035-04-17T15:45:00.000Z');
const createdUserIds: string[] = [];
const createdClientIds: string[] = [];

afterAll(async () => {
  if (previousToken === undefined) delete process.env.STATS_TOKEN;
  else process.env.STATS_TOKEN = previousToken;
  await db
    .delete(mcpEvents)
    .where(and(gte(mcpEvents.createdAt, since), lte(mcpEvents.createdAt, until)));
  await db
    .delete(mcpEvents)
    .where(and(gte(mcpEvents.createdAt, noiseSince), lte(mcpEvents.createdAt, noiseUntil)));
  if (createdUserIds.length > 0) {
    await db.delete(mcpGrants).where(inArray(mcpGrants.userId, createdUserIds));
    await db.delete(mcpEvents).where(inArray(mcpEvents.userId, createdUserIds));
    await db.delete(users).where(inArray(users.id, createdUserIds));
  }
  if (createdClientIds.length > 0) {
    await db.delete(mcpClients).where(inArray(mcpClients.id, createdClientIds));
  }
  await db.$client.end();
});

test('public and study MCP requests are recorded, including 401s and tool errors', async () => {
  const content = await loadContent('tests/fixtures/content');
  const app = createApp({ db, content, demo: { ttlHours: 24 }, tutorProvider: null });
  const agent = `oa-stats-${randomUUID()}`;
  const endpoint = new URL('http://localhost/api/mcp');
  const client = new Client({ name: 'Cursor', version: '1.0' });
  try {
    await client.connect(
      new StreamableHTTPClientTransport(endpoint, {
        fetch: async (input, init) =>
          await app.request(input, {
            ...init,
            headers: { ...headerRecord(init?.headers), 'user-agent': agent },
          }),
      }),
    );
    const failed = await client.callTool({
      name: 'read_lesson',
      arguments: { lessonId: 'missing-lesson' },
    });
    expect(failed.isError).toBe(true);
  } finally {
    await client.close();
  }

  const denied = await app.request('http://localhost/api/mcp/study', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'user-agent': `${agent}-scanner` },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
  });
  expect(denied.status).toBe(401);

  const rows = await db.select().from(mcpEvents).where(eq(mcpEvents.userAgent, agent));
  const lesson = rows.find((row) => row.toolName === 'read_lesson');
  expect(rows.some((row) => row.rpcMethod === 'initialize' && row.clientName === 'Cursor')).toBe(
    true,
  );
  expect(lesson).toMatchObject({
    endpoint: 'public',
    rpcMethod: 'tools/call',
    toolName: 'read_lesson',
    isError: true,
    errorMessage: 'Unknown public lesson. Use list_lessons to find a lesson ID.',
    method: 'POST',
    userId: null,
  });
  const scanner = await db
    .select()
    .from(mcpEvents)
    .where(eq(mcpEvents.userAgent, `${agent}-scanner`));
  expect(scanner).toMatchObject([
    {
      endpoint: 'study',
      rpcMethod: 'tools/list',
      status: 401,
      isError: true,
      errorMessage: 'Connect your learner to study.',
      method: 'POST',
      userId: null,
    },
  ]);
  await db.delete(mcpEvents).where(eq(mcpEvents.userAgent, agent));
  await db.delete(mcpEvents).where(eq(mcpEvents.userAgent, `${agent}-scanner`));
});

test('GET /api/admin/stats returns the protected activity window', async () => {
  const [ada] = await db
    .insert(users)
    .values({
      displayName: 'Stats fixture Ada',
      email: 'ada@example.com',
      googleSubject: `stats-google-${randomUUID()}`,
      createdAt: inside,
    })
    .returning();
  const [gus] = await db
    .insert(users)
    .values({ displayName: 'Stats fixture Gus', createdAt: inside })
    .returning();
  const [newer] = await db
    .insert(users)
    .values({ displayName: 'Stats fixture New', createdAt: later })
    .returning();
  if (!ada || !gus || !newer) throw new Error('Expected fixture learners');
  createdUserIds.push(ada.id, gus.id, newer.id);
  const [client] = await db
    .insert(mcpClients)
    .values({
      name: 'Stats fixture client',
      redirectUris: ['http://127.0.0.1/callback'],
      registeredAt: inside,
    })
    .returning();
  if (!client) throw new Error('Expected fixture OAuth client');
  createdClientIds.push(client.id);
  const grant = {
    clientId: client.id,
    resource: 'https://app.openacademy.dev/api/mcp/study',
    accessUntil: new Date('2036-01-01T00:00:00.000Z'),
    refreshUntil: new Date('2036-01-01T00:00:00.000Z'),
    createdAt: inside,
  };
  const [adaGrant] = await db
    .insert(mcpGrants)
    .values({
      ...grant,
      userId: ada.id,
      accessHash: `access-${randomUUID()}`,
      refreshHash: `refresh-${randomUUID()}`,
    })
    .returning();
  const [gusGrant] = await db
    .insert(mcpGrants)
    .values({
      ...grant,
      userId: gus.id,
      accessHash: `access-${randomUUID()}`,
      refreshHash: `refresh-${randomUUID()}`,
    })
    .returning();
  if (!adaGrant || !gusGrant) throw new Error('Expected fixture grants');
  await db
    .insert(mcpEvents)
    .values([
      event(
        ada,
        adaGrant.id,
        'study',
        'initialize',
        null,
        'Cursor',
        'ua-cursor',
        200,
        false,
        inside,
      ),
      event(
        ada,
        adaGrant.id,
        'study',
        'tools/call',
        'list_courses',
        'Cursor',
        'ua-cursor',
        200,
        false,
        inside,
      ),
      event(
        ada,
        adaGrant.id,
        'study',
        'tools/call',
        'read_lesson',
        'Cursor',
        'ua-cursor',
        200,
        true,
        later,
        'Unknown public lesson. Use list_lessons to find a lesson ID.',
      ),
      event(
        gus,
        gusGrant.id,
        'study',
        'tools/call',
        'list_lessons',
        'Claude',
        'ua-claude',
        200,
        false,
        inside,
      ),
      event(
        null,
        null,
        'public',
        'tools/call',
        'list_courses',
        null,
        'ua-public',
        200,
        false,
        inside,
      ),
      event(null, null, 'study', null, null, null, 'ua-scanner', 401, true, inside),
    ]);

  const content = await loadContent('tests/fixtures/content');
  const app = createApp({ db, content, demo: { ttlHours: 24 }, tutorProvider: null });
  const headers = { authorization: `Bearer ${statsToken}` };
  const denied = await app.request(
    `/api/admin/stats?since=${since.toISOString()}&until=${until.toISOString()}`,
  );
  expect(denied.status).toBe(401);
  const response = await app.request(
    `/api/admin/stats?since=${since.toISOString()}&until=${until.toISOString()}&hours=1`,
    { headers },
  );
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({
    window: { since: since.toISOString(), until: until.toISOString() },
    summary: {
      totalEvents: 6,
      authenticatedEvents: 4,
      publicEvents: 1,
      toolCalls: 4,
      initializes: 1,
      uniqueUsers: 2,
      uniqueGrants: 2,
      newUsers: 3,
      newGrants: 2,
      newOAuthClients: 1,
      errors: 2,
      unauthorized401s: 1,
      protocolNoise: 0,
      realErrors: 1,
    },
    toolErrors: [
      {
        createdAt: later.toISOString(),
        toolName: 'read_lesson',
        userId: ada.id,
        displayName: 'Stats fixture Ada',
        errorMessage: 'Unknown public lesson. Use list_lessons to find a lesson ID.',
      },
    ],
    users: [
      {
        userId: ada.id,
        displayName: 'Stats fixture Ada',
        email: 'ada@example.com',
        authType: 'google',
        totalCalls: 3,
        toolCalls: 2,
        toolsUsed: ['list_courses', 'read_lesson'],
        clients: ['Cursor'],
        firstSeen: inside.toISOString(),
        lastSeen: later.toISOString(),
      },
      {
        userId: gus.id,
        displayName: 'Stats fixture Gus',
        email: null,
        authType: 'guest',
        totalCalls: 1,
        toolCalls: 1,
        toolsUsed: ['list_lessons'],
        clients: ['Claude'],
        firstSeen: inside.toISOString(),
        lastSeen: inside.toISOString(),
      },
    ],
    tools: [
      { toolName: 'list_courses', endpoint: 'public', calls: 1, uniqueUsers: 0, errors: 0 },
      { toolName: 'list_courses', endpoint: 'study', calls: 1, uniqueUsers: 1, errors: 0 },
      { toolName: 'list_lessons', endpoint: 'study', calls: 1, uniqueUsers: 1, errors: 0 },
      { toolName: 'read_lesson', endpoint: 'study', calls: 1, uniqueUsers: 1, errors: 1 },
    ],
    clients: [
      { clientName: 'Cursor', userAgent: 'ua-cursor', status2xx: 3, status401: 0, otherErrors: 0 },
      { clientName: 'Claude', userAgent: 'ua-claude', status2xx: 1, status401: 0, otherErrors: 0 },
      { clientName: null, userAgent: 'ua-public', status2xx: 1, status401: 0, otherErrors: 0 },
      { clientName: null, userAgent: 'ua-scanner', status2xx: 0, status401: 1, otherErrors: 0 },
    ],
  });

  const recent = await app.request('/api/admin/stats', { headers });
  const body = (await recent.json()) as { window: { since: string; until: string } };
  expect(new Date(body.window.until).getTime() - new Date(body.window.since).getTime()).toBe(
    24 * 60 * 60 * 1000,
  );
  const longer = await app.request('/api/admin/stats?hours=48', { headers });
  const longerBody = (await longer.json()) as { window: { since: string; until: string } };
  expect(longer.status).toBe(200);
  expect(
    new Date(longerBody.window.until).getTime() - new Date(longerBody.window.since).getTime(),
  ).toBe(48 * 60 * 60 * 1000);
});

test('admin stats separate protocol noise from real tool failures', async () => {
  const [ada] = await db
    .insert(users)
    .values({
      displayName: 'Stats noise Ada',
      createdAt: new Date('2035-05-01T00:00:00.000Z'),
    })
    .returning();
  if (!ada) throw new Error('Expected fixture learner');
  createdUserIds.push(ada.id);
  const base = noiseSince.getTime() + 60_000;
  const toolErrors = Array.from({ length: 21 }, (_, index) =>
    event(
      ada,
      null,
      'study',
      'tools/call',
      'save_skill_diagnostic',
      'Cursor',
      'ua-noise',
      200,
      true,
      new Date(base + index * 1000),
      `diagnostic ${index}`,
    ),
  );
  await db
    .insert(mcpEvents)
    .values([
      event(null, null, 'study', null, null, null, 'ua-noise', 405, true, new Date(base - 50_000)),
      event(
        null,
        null,
        'study',
        null,
        null,
        null,
        'ua-noise',
        499,
        true,
        new Date(base - 40_000),
        null,
        'POST',
      ),
      event(
        null,
        null,
        'study',
        null,
        null,
        null,
        'ua-noise',
        403,
        true,
        new Date(base - 30_000),
        null,
        'OPTIONS',
      ),
      event(
        null,
        null,
        'study',
        'initialize',
        null,
        null,
        'ua-noise',
        500,
        true,
        new Date(base - 20_000),
      ),
      event(null, null, 'study', null, null, null, 'ua-noise', 429, true, new Date(base - 15_000)),
      event(null, null, 'study', null, null, null, 'ua-noise', 400, true, new Date(base - 10_000)),
      event(
        null,
        null,
        'study',
        null,
        null,
        null,
        'ua-noise',
        403,
        true,
        new Date(base - 5_000),
        null,
        'POST',
      ),
      event(null, null, 'study', null, null, null, 'ua-noise', 401, true, new Date(base - 4_000)),
      event(
        null,
        null,
        'study',
        'tools/call',
        'submit_answer',
        null,
        'ua-noise',
        401,
        true,
        new Date(base - 3_000),
      ),
      event(
        null,
        null,
        'study',
        'tools/call',
        'list_courses',
        'Cursor',
        'ua-noise',
        200,
        false,
        new Date(base - 2_000),
      ),
      ...toolErrors,
    ]);

  const content = await loadContent('tests/fixtures/content');
  const app = createApp({ db, content, demo: { ttlHours: 24 }, tutorProvider: null });
  const response = await app.request(
    `/api/admin/stats?since=${noiseSince.toISOString()}&until=${noiseUntil.toISOString()}`,
    { headers: { authorization: `Bearer ${statsToken}` } },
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
    toolErrors: Array<{ toolName: string; errorMessage: string | null; userId: string | null }>;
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

function headerRecord(value: HeadersInit | undefined) {
  return Object.fromEntries(new Headers(value).entries());
}

function event(
  user: { id: string } | null,
  grantId: string | null,
  endpoint: 'public' | 'study',
  rpcMethod: string | null,
  toolName: string | null,
  clientName: string | null,
  userAgent: string,
  status: number,
  isError: boolean,
  createdAt: Date,
  errorMessage: string | null = null,
  method: string | null = 'POST',
) {
  return {
    endpoint,
    rpcMethod,
    toolName,
    userId: user?.id ?? null,
    grantId,
    clientName,
    userAgent,
    status,
    isError,
    errorMessage,
    method,
    durationMs: 12,
    createdAt,
  };
}
