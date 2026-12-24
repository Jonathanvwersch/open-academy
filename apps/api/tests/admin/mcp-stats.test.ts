import { randomUUID } from 'node:crypto';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { and, eq, gte, inArray, lte } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { mcpClients, mcpEvents, mcpFeedback, mcpGrants, users } from '../../src/db/schema.js';

const db = createDb(env.TEST_DATABASE_URL);
const previousToken = process.env.STATS_TOKEN;
const statsToken = `stats-${randomUUID()}`;
process.env.STATS_TOKEN = statsToken;
const zero = { users: 0, sessions: 0, activities: 0 };
const emptyStudy = { total: zero, mcp: zero, web: zero, unknown: zero, bothUsers: 0 };
const since = new Date('2035-04-17T15:00:00.000Z');
const until = new Date('2035-04-17T16:00:00.000Z');
const inside = new Date('2035-04-17T15:30:00.000Z');
const middle = new Date('2035-04-17T15:40:00.000Z');
const later = new Date('2035-04-17T15:45:00.000Z');
const createdUserIds: string[] = [];
const createdClientIds: string[] = [];

afterAll(async () => {
  if (previousToken === undefined) delete process.env.STATS_TOKEN;
  else process.env.STATS_TOKEN = previousToken;
  await db
    .delete(mcpFeedback)
    .where(and(gte(mcpFeedback.createdAt, since), lte(mcpFeedback.createdAt, until)));
  await db
    .delete(mcpEvents)
    .where(and(gte(mcpEvents.createdAt, since), lte(mcpEvents.createdAt, until)));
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
    errorMessage:
      'Lesson not found. Use list_lessons for published lessons. On the study server, use list_drafts for your own private lesson IDs.',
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
  const [bug] = await db
    .insert(mcpFeedback)
    .values({
      endpoint: 'study',
      userId: ada.id,
      grantId: adaGrant.id,
      clientName: 'Cursor',
      kind: 'bug',
      source: 'explicit',
      severity: 'major',
      summary: 'Stats fixture quiz reset',
      details: 'The reset button does nothing.',
      userQuote: 'The reset button is broken.',
      toolName: 'submit_answer',
      lessonId: 'vectors',
      courseId: 'fixture-course',
      dedupeHash: `stats-bug-${randomUUID()}`,
      createdAt: later,
    })
    .returning();
  const [request] = await db
    .insert(mcpFeedback)
    .values({
      endpoint: 'study',
      userId: gus.id,
      grantId: gusGrant.id,
      clientName: 'Claude',
      kind: 'feature_request',
      source: 'explicit',
      summary: 'Stats fixture guest idea',
      dedupeHash: `stats-request-${randomUUID()}`,
      createdAt: middle,
    })
    .returning();
  const [friction] = await db
    .insert(mcpFeedback)
    .values({
      endpoint: 'public',
      kind: 'friction',
      source: 'observed_friction',
      severity: 'blocking',
      summary: 'Stats fixture repeated request',
      userQuote: 'This is annoying.',
      toolName: 'list_courses',
      dedupeHash: `stats-friction-${randomUUID()}`,
      createdAt: inside,
    })
    .returning();
  if (!bug || !request || !friction) throw new Error('Expected fixture feedback');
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
    `/api/admin/stats?since=${since.toISOString()}&until=${until.toISOString()}`,
    { headers },
  );
  expect(response.status).toBe(200);
  const payload = (await response.json()) as {
    recentActivity: Array<{
      toolName: string | null;
      userId: string | null;
      isError: boolean;
      requestParams: unknown;
    }>;
  };
  const { recentActivity, ...statsBody } = payload;
  expect(statsBody).toEqual({
    study: emptyStudy,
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
    feedback: {
      total: 3,
      explicit: 2,
      observedFriction: 1,
      uniqueUsers: 2,
      byKind: {
        bug: 1,
        friction: 1,
        feature_request: 1,
        confusion: 0,
        content_issue: 0,
        praise: 0,
        other: 0,
      },
      items: [
        {
          id: bug.id,
          createdAt: later.toISOString(),
          endpoint: 'study',
          kind: 'bug',
          source: 'explicit',
          severity: 'major',
          summary: 'Stats fixture quiz reset',
          details: 'The reset button does nothing.',
          userQuote: 'The reset button is broken.',
          toolName: 'submit_answer',
          lessonId: 'vectors',
          courseId: 'fixture-course',
          clientName: 'Cursor',
          userId: ada.id,
          displayName: 'Stats fixture Ada',
          email: 'ada@example.com',
          authType: 'google',
        },
        {
          id: request.id,
          createdAt: middle.toISOString(),
          endpoint: 'study',
          kind: 'feature_request',
          source: 'explicit',
          severity: null,
          summary: 'Stats fixture guest idea',
          details: null,
          userQuote: null,
          toolName: null,
          lessonId: null,
          courseId: null,
          clientName: 'Claude',
          userId: gus.id,
          displayName: 'Stats fixture Gus',
          email: null,
          authType: 'guest',
        },
        {
          id: friction.id,
          createdAt: inside.toISOString(),
          endpoint: 'public',
          kind: 'friction',
          source: 'observed_friction',
          severity: 'blocking',
          summary: 'Stats fixture repeated request',
          details: null,
          userQuote: 'This is annoying.',
          toolName: 'list_courses',
          lessonId: null,
          courseId: null,
          clientName: null,
          userId: null,
          displayName: null,
          email: null,
          authType: null,
        },
      ],
    },
  });
  expect(recentActivity).toHaveLength(4);
  expect(recentActivity[0]).toMatchObject({
    toolName: 'read_lesson',
    userId: ada.id,
    isError: true,
    requestParams: null,
  });
  expect(recentActivity.map((row) => row.toolName).sort()).toEqual([
    'list_courses',
    'list_courses',
    'list_lessons',
    'read_lesson',
  ]);

  const recent = await app.request('/api/admin/stats', { headers });
  const body = (await recent.json()) as { window: { since: string; until: string } };
  expect(new Date(body.window.until).getTime() - new Date(body.window.since).getTime()).toBe(
    24 * 60 * 60 * 1000,
  );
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
