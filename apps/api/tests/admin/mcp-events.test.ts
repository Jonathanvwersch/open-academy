import { randomUUID } from 'node:crypto';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { and, eq, gte, inArray, lte, sql } from 'drizzle-orm';
import { afterAll, expect, test, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { mcpEvents, users } from '../../src/db/schema.js';
import { connect, removeTestConnections } from '../mcp/study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const previousToken = process.env.STATS_TOKEN;
const statsToken = `stats-events-${randomUUID()}`;
process.env.STATS_TOKEN = statsToken;
const since = new Date('2035-09-02T12:00:00.000Z');
const until = new Date('2035-09-02T18:00:00.000Z');
const createdUserIds: string[] = [];
const headers = { authorization: `Bearer ${statsToken}` };

afterAll(async () => {
  if (previousToken === undefined) delete process.env.STATS_TOKEN;
  else process.env.STATS_TOKEN = previousToken;
  await db
    .delete(mcpEvents)
    .where(and(gte(mcpEvents.createdAt, since), lte(mcpEvents.createdAt, until)));
  if (createdUserIds.length > 0) {
    await db.delete(mcpEvents).where(inArray(mcpEvents.userId, createdUserIds));
    await db.delete(users).where(inArray(users.id, createdUserIds));
  }
  await removeTestConnections(db);
  await db.$client.end();
});

test('GET /api/admin/stats/events requires the stats token', async () => {
  const app = createApp({ db, tutorProvider: null });
  delete process.env.STATS_TOKEN;
  try {
    const disabled = await app.request('/api/admin/stats/events');
    expect(disabled.status).toBe(503);
    expect(await disabled.json()).toEqual({ error: 'Stats are not configured.' });
  } finally {
    process.env.STATS_TOKEN = statsToken;
  }
  const missing = await app.request('/api/admin/stats/events');
  const wrong = await app.request('/api/admin/stats/events', {
    headers: { authorization: 'Bearer not-the-token' },
  });
  expect(missing.status).toBe(401);
  expect(wrong.status).toBe(401);
  expect(await wrong.json()).toEqual({ error: 'Unauthorized.' });
});

test('events timeline filters payloads and stats includes recent tool activity', async () => {
  process.env.STATS_TOKEN = statsToken;
  const [ada] = await db
    .insert(users)
    .values({
      displayName: 'Events fixture Ada',
      email: 'ada-events@example.com',
      googleSubject: `events-google-${randomUUID()}`,
    })
    .returning();
  const [gus] = await db.insert(users).values({ displayName: 'Events fixture Gus' }).returning();
  if (!ada || !gus) throw new Error('Expected fixture learners');
  createdUserIds.push(ada.id, gus.id);
  const at = (seconds: number) => new Date(since.getTime() + seconds * 1000);
  const lessonParams = { name: 'read_lesson', arguments: { lessonId: 'vectors', step: 1 } };
  const lessonBody = { jsonrpc: '2.0', id: 1, result: { markdown: 'A vector is a list.' } };
  await db.insert(mcpEvents).values([
    row(ada.id, 'study', 'initialize', null, 200, false, at(60)),
    row(ada.id, 'study', 'tools/call', 'submit_answer', 400, true, at(120), {
      errorMessage: 'Missing answer.',
      requestParams: { name: 'submit_answer', arguments: { answer: '4' } },
    }),
    row(gus.id, 'public', 'tools/call', 'list_courses', 200, false, at(180), {
      clientName: 'Claude',
      userAgent: 'ua-gus',
      requestParams: { name: 'list_courses', arguments: {} },
    }),
    row(ada.id, 'study', 'tools/call', 'read_lesson', 200, false, at(240), {
      requestParams: lessonParams,
      responseBody: lessonBody,
    }),
    row(null, 'study', 'tools/call', 'probe', 401, true, at(300), {
      userAgent: 'ua-scanner',
      requestParams: { name: 'probe', arguments: { token: 'ghp_should_not_matter' } },
      responseBody: { error: 'Connect your learner to study.' },
    }),
    row(null, 'public', null, null, 405, true, at(30), { method: 'GET', userAgent: 'ua-405' }),
    row(null, 'study', null, null, 499, true, at(40), { userAgent: 'ua-499' }),
    row(null, 'public', null, null, 403, true, at(50), {
      method: 'OPTIONS',
      userAgent: 'ua-options',
    }),
  ]);

  const app = createApp({ db, tutorProvider: null });
  const base = `/api/admin/stats/events?since=${since.toISOString()}&until=${until.toISOString()}`;
  const timeline = await app.request(base, { headers });
  expect(timeline.status).toBe(200);
  const body = (await timeline.json()) as Timeline;
  expect(body.window).toEqual({ since: since.toISOString(), until: until.toISOString() });
  expect(body.count).toBe(4);
  expect(body.events.map((event) => event.toolName ?? event.rpcMethod)).toEqual([
    'read_lesson',
    'list_courses',
    'submit_answer',
    'initialize',
  ]);
  expect(body.events[0]).toMatchObject({
    endpoint: 'study',
    method: 'POST',
    rpcMethod: 'tools/call',
    toolName: 'read_lesson',
    status: 200,
    isError: false,
    durationMs: 15,
    errorMessage: null,
    clientName: 'Cursor',
    userAgent: 'ua-ada',
    userId: ada.id,
    displayName: 'Events fixture Ada',
    email: 'ada-events@example.com',
    authType: 'google',
    requestParams: lessonParams,
    responseBody: lessonBody,
  });

  const noisy = (await (
    await app.request(`${base}&includeNoise=true&limit=1`, { headers })
  ).json()) as Timeline;
  expect(noisy.count).toBe(1);
  expect(noisy.events[0]).toMatchObject({
    toolName: 'probe',
    status: 401,
    userId: null,
    displayName: null,
    email: null,
    authType: null,
    requestParams: { name: 'probe', arguments: { token: 'ghp_should_not_matter' } },
  });
  const chronological = (await (
    await app.request(`${base}&order=asc&limit=2`, { headers })
  ).json()) as Timeline;
  expect(chronological.events.map((event) => event.rpcMethod)).toEqual([
    'initialize',
    'tools/call',
  ]);
  const byUser = (await (
    await app.request(`${base}&userId=${ada.id}`, { headers })
  ).json()) as Timeline;
  expect(byUser.count).toBe(3);
  expect(byUser.events.every((event) => event.userId === ada.id)).toBe(true);
  const byTool = (await (
    await app.request(`${base}&toolName=list_courses&endpoint=public`, { headers })
  ).json()) as Timeline;
  expect(byTool.count).toBe(1);
  expect(byTool.events[0]).toMatchObject({
    endpoint: 'public',
    toolName: 'list_courses',
    userId: gus.id,
    displayName: 'Events fixture Gus',
    email: null,
    authType: 'guest',
    requestParams: { name: 'list_courses', arguments: {} },
  });
  const studyOnly = (await (
    await app.request(`${base}&endpoint=study&includeNoise=true`, { headers })
  ).json()) as Timeline;
  expect(studyOnly.events.every((event) => event.endpoint === 'study')).toBe(true);
  expect(studyOnly.events.some((event) => event.status === 401)).toBe(true);
  expect(studyOnly.events.some((event) => event.status === 499)).toBe(true);
  expect((await app.request(`${base}&limit=0`, { headers })).status).toBe(400);
  expect((await app.request(`${base}&userId=not-a-uuid`, { headers })).status).toBe(400);
  expect((await app.request(`${base}&endpoint=both`, { headers })).status).toBe(400);

  const stats = (await (
    await app.request(
      `/api/admin/stats?since=${since.toISOString()}&until=${until.toISOString()}`,
      { headers },
    )
  ).json()) as {
    recentActivity: Array<{
      toolName: string | null;
      endpoint: string;
      status: number;
      userId: string | null;
      displayName: string | null;
      email: string | null;
      authType: string | null;
      requestParams: unknown;
      isError: boolean;
      errorMessage: string | null;
    }>;
  };
  expect(stats.recentActivity.map((event) => event.toolName)).toEqual([
    'probe',
    'read_lesson',
    'list_courses',
    'submit_answer',
  ]);
  expect(stats.recentActivity[1]).toMatchObject({
    endpoint: 'study',
    status: 200,
    isError: false,
    userId: ada.id,
    displayName: 'Events fixture Ada',
    email: 'ada-events@example.com',
    authType: 'google',
    requestParams: lessonParams,
  });
  expect(stats.recentActivity[2]).toMatchObject({
    endpoint: 'public',
    userId: gus.id,
    displayName: 'Events fixture Gus',
    email: null,
    authType: 'guest',
  });
  expect(stats.recentActivity[3]).toMatchObject({
    toolName: 'submit_answer',
    isError: true,
    errorMessage: 'Missing answer.',
    requestParams: { name: 'submit_answer', arguments: { answer: '4' } },
  });
});

test('public and study sessions store initialize and tool payloads, and 401 scanners do not', async () => {
  process.env.STATS_TOKEN = statsToken;
  const content = await loadContent('tests/fixtures/content');
  const app = createApp({ db, content, demo: { ttlHours: 24 }, tutorProvider: null });
  const agent = `oa-events-${randomUUID()}`;
  const scanner = `${agent}-scanner`;
  const secret = 'ghp_abcdefghijklmnopqrstuvwxyz';
  const client = new Client({ name: 'Cursor', version: '1.0' });
  try {
    await client.connect(
      new StreamableHTTPClientTransport(new URL('http://localhost/api/mcp'), {
        fetch: async (input, init) =>
          app.request(input, {
            ...init,
            headers: { ...headerRecord(init?.headers), 'user-agent': agent },
          }),
      }),
    );
    await client.callTool({ name: 'read_lesson', arguments: { lessonId: 'vectors' } });
  } finally {
    await client.close();
  }
  const study = await connect(app);
  const studyClient = await study.open();
  try {
    await studyClient.callTool({ name: 'read_lesson', arguments: { lessonId: 'vectors' } });
  } finally {
    await studyClient.close();
  }
  const denied = await app.request('http://localhost/api/mcp/study', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'user-agent': scanner },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'read_lesson', arguments: { lessonId: 'vectors', token: secret } },
    }),
  });
  expect(denied.status).toBe(401);

  const publicRows = await db.select().from(mcpEvents).where(eq(mcpEvents.userAgent, agent));
  const initialize = publicRows.find((row) => row.rpcMethod === 'initialize');
  const tool = publicRows.find((row) => row.toolName === 'read_lesson');
  expect(initialize).toMatchObject({ endpoint: 'public', status: 200 });
  expect(initialize?.requestParams).toMatchObject({
    clientInfo: { name: 'Cursor' },
    protocolVersion: expect.any(String),
  });
  expect(initialize?.responseBody).toMatchObject({ result: expect.any(Object) });
  expect(tool).toMatchObject({
    endpoint: 'public',
    rpcMethod: 'tools/call',
    requestParams: { name: 'read_lesson', arguments: { lessonId: 'vectors' } },
  });
  expect(tool?.responseBody).toMatchObject({ result: expect.any(Object) });

  if (!study.userId) throw new Error('Expected a study learner');
  const studyRows = await db.select().from(mcpEvents).where(eq(mcpEvents.userId, study.userId));
  const studyInitialize = studyRows.find((row) => row.rpcMethod === 'initialize');
  const studyTool = studyRows.find((row) => row.toolName === 'read_lesson');
  expect(studyInitialize).toMatchObject({ endpoint: 'study' });
  expect(studyInitialize?.requestParams).toMatchObject({
    clientInfo: { name: 'academy-study-test' },
  });
  expect(studyInitialize?.responseBody).toMatchObject({ result: expect.any(Object) });
  expect(studyTool).toMatchObject({
    endpoint: 'study',
    rpcMethod: 'tools/call',
    userId: study.userId,
    requestParams: { name: 'read_lesson', arguments: { lessonId: 'vectors' } },
  });
  expect(studyTool?.responseBody).toMatchObject({ result: expect.any(Object) });
  const scanned = await db.select().from(mcpEvents).where(eq(mcpEvents.userAgent, scanner));
  expect(scanned).toMatchObject([
    { endpoint: 'study', status: 401, requestParams: null, responseBody: null },
  ]);
  expect(JSON.stringify(scanned)).not.toContain(secret);

  await db.delete(mcpEvents).where(eq(mcpEvents.userAgent, agent));
  await db.delete(mcpEvents).where(eq(mcpEvents.userAgent, scanner));
  await db.delete(mcpEvents).where(eq(mcpEvents.userId, study.userId));
});

type Timeline = {
  window: { since: string; until: string };
  count: number;
  events: Array<{
    endpoint: string;
    method: string | null;
    rpcMethod: string | null;
    toolName: string | null;
    status: number;
    userId: string | null;
    requestParams: unknown;
  }>;
};

function headerRecord(value: HeadersInit | undefined) {
  return Object.fromEntries(new Headers(value).entries());
}

function row(
  userId: string | null,
  endpoint: 'public' | 'study',
  rpcMethod: string | null,
  toolName: string | null,
  status: number,
  isError: boolean,
  createdAt: Date,
  extra: Record<string, unknown> = {},
) {
  return {
    endpoint,
    rpcMethod,
    toolName,
    userId,
    grantId: null,
    clientName: 'Cursor',
    userAgent: userId ? 'ua-ada' : 'ua-anon',
    status,
    isError,
    errorMessage: null,
    method: 'POST',
    durationMs: 15,
    requestParams: null,
    responseBody: null,
    createdAt,
    ...extra,
  };
}

test('events page through tied timestamps and respect inclusive and exclusive bounds', async () => {
  const app = createApp({ db, tutorProvider: null });
  const toolName = 'page_test';
  const middle = new Date(+since + 5000);
  await db
    .insert(mcpEvents)
    .values(
      [since, middle, middle, until].map((at) =>
        row(null, 'study', 'tools/call', toolName, 200, false, at),
      ),
    );
  const request = (query: string) =>
    app.request(`/api/admin/stats/events?toolName=${toolName}&${query}`, { headers });
  const page = async (query: string) => {
    const response = await request(query);
    expect(response.status).toBe(200);
    return (await response.json()) as {
      events: { id: string; createdAt: string }[];
      nextCursor?: string;
    };
  };
  const bounds = `after=${since.toISOString()}&before=${until.toISOString()}`;
  for (const order of ['asc', 'desc']) {
    const query = `${bounds}&order=${order}&limit=1`;
    const first = await page(query);
    expect(first.nextCursor).toBeTruthy();
    const second = await page(`${query}&cursor=${first.nextCursor}`);
    expect(second.nextCursor).toBeUndefined();
    expect(second.events[0]?.id).not.toBe(first.events[0]?.id);
    expect([...first.events, ...second.events].map((event) => event.createdAt)).toEqual([
      middle.toISOString(),
      middle.toISOString(),
    ]);
  }
  expect(
    (await page(`since=${since.toISOString()}&until=${middle.toISOString()}`)).events,
  ).toHaveLength(3);
  for (const query of [
    'cursor=bad',
    'before=bad',
    'after=bad',
    'limit=501',
    `before=${since.toISOString()}&after=${until.toISOString()}`,
    `${bounds}&until=bad`,
  ]) {
    expect((await request(query)).status).toBe(400);
  }
});

test('exclusive event bounds keep microseconds and reject inverted fractions', async () => {
  const app = createApp({ db, tutorProvider: null });
  const tool = 'fractional_events';
  const at = (fraction: string) => `2035-09-02T13:00:00.123${fraction}Z`;
  for (const fraction of ['100', '200', '300']) {
    await db.insert(mcpEvents).values({
      ...row(null, 'study', 'tools/call', tool, 200, false, since),
      createdAt: sql`${at(fraction)}::timestamptz`,
      clientName: fraction,
    });
  }
  const page = (a: string, b: string) =>
    app.request(`/api/admin/stats/events?toolName=${tool}&after=${at(a)}&before=${at(b)}`, {
      headers,
    });
  const response = await page('100', '300');
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({
    window: { since: at('100'), until: at('300') },
    count: 1,
    events: [{ clientName: '200' }],
  });
  expect((await page('300', '100')).status).toBe(400);
});

test('a cursor alone keeps the initial default window as the clock advances', async () => {
  const app = createApp({ db, tutorProvider: null });
  const tool = 'window_events';
  await db
    .insert(mcpEvents)
    .values([since, until].map((at) => row(null, 'study', 'tools/call', tool, 200, false, at)));
  const request = (query = '') =>
    app.request(`/api/admin/stats/events?limit=1&toolName=${tool}${query}`, { headers });
  try {
    vi.setSystemTime(until);
    const first = (await (await request()).json()) as { nextCursor: string; window: unknown };
    expect(first.nextCursor).toBeTruthy();
    vi.setSystemTime(new Date(+since + 25 * 3600000));
    const query = `&cursor=${first.nextCursor}`;
    expect(await (await request(query)).json()).toMatchObject({
      window: first.window,
      count: 1,
      events: [{ createdAt: since.toISOString() }],
    });
    for (const conflict of [
      'hours=1',
      'order=asc',
      `after=${since.toISOString()}`,
      `until=${since.toISOString()}`,
    ]) {
      expect((await request(`${query}&${conflict}`)).status).toBe(400);
    }
  } finally {
    vi.useRealTimers();
  }
});
