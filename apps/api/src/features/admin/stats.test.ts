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

test('feedback counts and the newest reports are included in the stats payload', async () => {
  process.env.STATS_TOKEN = 'stats-secret';
  const createdAt = new Date('2035-04-17T15:45:00.000Z');
  const results = [
    [
      {
        totalEvents: 0,
        authenticatedEvents: 0,
        publicEvents: 0,
        toolCalls: 0,
        initializes: 0,
        uniqueUsers: 0,
        uniqueGrants: 0,
        errors: 0,
        unauthorized401s: 0,
      },
    ],
    [{ count: 0 }],
    [{ count: 0 }],
    [{ count: 0 }],
    [],
    [],
    [],
    [],
    [{ total: 2, explicit: 1, observedFriction: 1, uniqueUsers: 1 }],
    [
      { kind: 'bug', count: 1 },
      { kind: 'friction', count: 1 },
    ],
    [
      {
        id: 'bug-id',
        createdAt,
        endpoint: 'study',
        kind: 'bug',
        source: 'explicit',
        severity: 'major',
        summary: 'The quiz reset does nothing',
        details: 'Clicked reset twice.',
        userQuote: 'Reset is broken.',
        toolName: 'submit_answer',
        lessonId: 'vectors',
        courseId: 'fixture-course',
        clientName: 'Cursor',
        userId: 'ada-id',
        displayName: 'Ada',
        email: 'ada@example.com',
        authType: 'google',
      },
      {
        id: 'friction-id',
        createdAt,
        endpoint: 'public',
        kind: 'friction',
        source: 'observed_friction',
        severity: null,
        summary: 'Repeated the same request',
        details: null,
        userQuote: null,
        toolName: null,
        lessonId: null,
        courseId: null,
        clientName: null,
        userId: null,
        displayName: null,
        email: null,
        authType: null,
      },
    ],
  ];
  const activityRows: unknown[] = [];
  const studyRows = [
    { owner: 'ada', channel: 'mcp', sessions: 1, activities: 2 },
    { owner: 'ada', channel: 'web', sessions: 0, activities: 1 },
    { owner: 'ada', channel: null, sessions: 1, activities: 0 },
    { owner: 'gus', channel: 'web', sessions: 2, activities: 1 },
  ];
  const responses = [...results, activityRows, [], [], studyRows];
  let call = 0;
  const db = {
    select() {
      return query(responses[call++] ?? []);
    },
  } as unknown as Database;
  const response = await statsApp(db).request('/api/admin/stats', {
    headers: { authorization: 'Bearer stats-secret' },
  });
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({
    study: {
      total: { users: 2, sessions: 4, activities: 4 },
      mcp: { users: 1, sessions: 1, activities: 2 },
      web: { users: 2, sessions: 2, activities: 2 },
      unknown: { users: 1, sessions: 1, activities: 0 },
      bothUsers: 1,
    },
    feedback: {
      total: 2,
      explicit: 1,
      observedFriction: 1,
      uniqueUsers: 1,
      byKind: {
        bug: 1,
        friction: 1,
        feature_request: 0,
        confusion: 0,
        content_issue: 0,
        praise: 0,
        other: 0,
      },
      items: [
        {
          id: 'bug-id',
          createdAt: createdAt.toISOString(),
          endpoint: 'study',
          kind: 'bug',
          source: 'explicit',
          severity: 'major',
          summary: 'The quiz reset does nothing',
          userQuote: 'Reset is broken.',
          displayName: 'Ada',
          email: 'ada@example.com',
          authType: 'google',
        },
        {
          id: 'friction-id',
          endpoint: 'public',
          authType: null,
          displayName: null,
          email: null,
          userId: null,
        },
      ],
    },
  });
});

function query(result: unknown) {
  const builder = Object.assign(Promise.resolve(result), {
    unionAll() {
      return builder;
    },
    as() {
      return builder;
    },
    from() {
      return builder;
    },
    where() {
      return builder;
    },
    innerJoin() {
      return builder;
    },
    leftJoin() {
      return builder;
    },
    groupBy() {
      return builder;
    },
    orderBy() {
      return builder;
    },
    limit() {
      return builder;
    },
  });
  return builder;
}

test('exclusion lists are validated after authentication and before queries', async () => {
  process.env.STATS_TOKEN = 'stats-secret';
  const app = statsApp();
  const headers = { authorization: 'Bearer stats-secret' };
  const path = '/api/admin/stats?';
  expect((await app.request(`${path}excludeEmails=bad`)).status).toBe(401);
  for (const query of [
    'excludeEmails=',
    'excludeEmails=a@example.org,',
    'excludeEmails=a@example.org&excludeEmails=bad',
    'excludeUserIds=invalid',
    'excludeUserIds=%27%20OR%201%3D1',
    `excludeEmails=${Array(51).fill('a@example.org').join(',')}`,
    `excludeUserIds=${Array(51).fill('00000000-0000-4000-8000-000000000001').join(',')}`,
  ]) {
    expect((await app.request(path + query, { headers })).status, query).toBe(400);
  }
});
