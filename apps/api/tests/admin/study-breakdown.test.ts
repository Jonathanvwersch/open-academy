import { randomUUID } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import {
  mcpEvents,
  mcpFeedback,
  sessionActivities,
  studySessions,
  users,
} from '../../src/db/schema.js';
import { connect, data, removeTestConnections } from '../mcp/study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const previous = process.env.STATS_TOKEN;
const token = randomUUID();
process.env.STATS_TOKEN = token;
const ids = [randomUUID(), randomUUID(), randomUUID(), randomUUID()] as const;
const [mcp, web, both, legacy] = ids;
const eventIds = [randomUUID(), randomUUID()];
const since = new Date('2039-01-02T00:00:00Z');
const until = new Date('2039-01-02T01:00:00Z');
const before = new Date(+since - 1);
const after = new Date(+until + 1);
const zero = { users: 0, sessions: 0, activities: 0 };

afterAll(async () => {
  if (previous === undefined) delete process.env.STATS_TOKEN;
  else process.env.STATS_TOKEN = previous;
  await db.delete(mcpFeedback).where(eq(mcpFeedback.userId, mcp));
  await db.delete(mcpEvents).where(inArray(mcpEvents.id, eventIds));
  await db.delete(users).where(inArray(users.id, [...ids]));
  await removeTestConnections(db);
  await db.$client.end();
});

test('counts distinct learners, starts and completions in inclusive windows', async () => {
  await db.insert(users).values(
    ids.map((id) => ({
      id,
      displayName: 'Stats learner',
      email: id === mcp ? 'Ops@Example.org' : null,
      createdAt: since,
    })),
  );
  async function session(
    userId: string,
    channel: 'mcp' | 'web' | null,
    startedAt: Date,
    ...times: Date[]
  ) {
    const id = randomUUID();
    await db
      .insert(studySessions)
      .values({ id, userId, channel, startedAt, plannedMinutes: 30, status: 'active' });
    await db
      .insert(sessionActivities)
      .values({ sessionId: id, idx: 0, kind: 'learn', plannedMinutes: 5 });
    for (const [idx, completedAt] of times.entries()) {
      await db.insert(sessionActivities).values({
        sessionId: id,
        idx: idx + 1,
        kind: 'review',
        plannedMinutes: 5,
        status: 'completed',
        completedAt,
      });
    }
  }
  await session(mcp, 'mcp', since, since, until, after);
  await session(mcp, 'mcp', until);
  await session(web, 'web', before, before, since);
  await session(both, 'web', since, until);
  await session(both, 'mcp', until);
  await session(legacy, null, since, until);
  await session(legacy, 'web', after, after);
  await db.insert(mcpEvents).values([
    {
      id: eventIds[0],
      endpoint: 'study',
      userId: mcp,
      status: 200,
      rpcMethod: 'tools/call',
      toolName: 'list_courses',
      createdAt: since,
    },
    {
      id: eventIds[1],
      endpoint: 'public',
      status: 200,
      rpcMethod: 'tools/call',
      toolName: 'list_courses',
      createdAt: since,
    },
  ]);
  await db.insert(mcpFeedback).values({
    endpoint: 'study',
    userId: mcp,
    kind: 'bug',
    source: 'explicit',
    summary: 'Fixture',
    dedupeHash: randomUUID(),
    createdAt: until,
  });
  const app = createApp({ db, tutorProvider: null });
  async function stats(query: string) {
    const res = await app.request(`/api/admin/stats?${query}`, {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
    return res.json();
  }
  const bounds = `since=${since.toISOString()}&until=${until.toISOString()}`;
  const study = {
    total: { users: 4, sessions: 5, activities: 5 },
    mcp: { users: 2, sessions: 3, activities: 2 },
    web: { users: 2, sessions: 1, activities: 2 },
    unknown: { users: 1, sessions: 1, activities: 1 },
    bothUsers: 1,
  };
  const unfiltered = await stats(bounds);
  expect(unfiltered.study).toEqual(study);
  expect(unfiltered.feedback.total).toBe(1);
  expect((await stats(`hours=1&until=${until.toISOString()}`)).study).toEqual(study);
  expect((await stats('until=2038-12-01')).study).toEqual({
    total: zero,
    mcp: zero,
    web: zero,
    unknown: zero,
    bothUsers: 0,
  });
  const filtered = await stats(
    `${bounds}&excludeEmails=%20OPS@example.org%20,missing@example.org&excludeUserIds=${both}&excludeUserIds=${legacy}`,
  );
  expect(filtered.study).toEqual({
    total: { users: 1, sessions: 0, activities: 1 },
    web: { users: 1, sessions: 0, activities: 1 },
    mcp: zero,
    unknown: zero,
    bothUsers: 0,
  });
  expect(filtered.summary).toMatchObject({
    newUsers: 1,
    uniqueUsers: 0,
    totalEvents: 1,
    publicEvents: 1,
  });
  expect(filtered.feedback).toMatchObject({ total: 0, items: [] });
  expect(filtered.tools).toMatchObject([{ endpoint: 'public', calls: 1 }]);
  expect(filtered.users).toEqual([]);
  expect(filtered.recentActivity).toMatchObject([{ userId: null }]);
  expect((await stats(`${bounds}&excludeUserIds=${mcp}`)).study).toEqual(
    (await stats(`${bounds}&excludeEmails=ops@example.org`)).study,
  );
});

test('the MCP and web handlers assign the channel inside learner transactions', async () => {
  const app = createApp({
    db,
    content: await loadContent('content'),
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const learner = await connect(app);
  const client = await learner.open();
  try {
    const activity = await data(client, 'get_next_activity', { lessonMode: 'check' });
    const [row] = await db
      .select()
      .from(studySessions)
      .where(eq(studySessions.id, activity.sessionId));
    expect(row?.channel).toBe('mcp');
    const response = await app.request('/api/sessions', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://localhost',
        cookie: `academy_demo=${row?.userId}`,
      },
      body: JSON.stringify({ channel: 'mcp' }),
    });
    expect(response.status).toBe(201);
    const session = await response.json();
    const [created] = await db.select().from(studySessions).where(eq(studySessions.id, session.id));
    expect(created?.channel).toBe('web');
  } finally {
    await client.close();
  }
}, 90000);
