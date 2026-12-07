import { afterAll, beforeEach, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { configuredAuth, env } from '../../src/config.js';
import { createDb } from '../../src/db/client.js';
import { users } from '../../src/db/schema.js';

const db = createDb(env.TEST_DATABASE_URL);
let now = new Date('2026-01-01T12:00:00Z');
const app = () =>
  createApp({ db, demo: { ttlHours: 24 }, tutorProvider: null, authClock: () => now });
const cookie = (response: Response) => response.headers.get('set-cookie')?.split(';')[0] ?? '';
beforeEach(async () => {
  now = new Date('2026-01-01T12:00:00Z');
  await db.delete(users);
});
afterAll(async () => {
  await db.$client.end();
});

test('separate browsers have isolated settings and tutor disabled', async () => {
  const target = app();
  const first = cookie(await target.request('/api/auth/demo', { method: 'POST' }));
  const second = cookie(await target.request('/api/auth/demo', { method: 'POST' }));
  expect(first).not.toBe(second);
  const update = await target.request('/api/settings', {
    method: 'PUT',
    headers: { cookie: first, 'content-type': 'application/json' },
    body: JSON.stringify({ scheduleMinutes: 120 }),
  });
  expect(update.status).toBe(200);
  const settings = await target.request('/api/settings', { headers: { cookie: second } });
  expect(await settings.json()).toMatchObject({
    tutorEnabled: false,
    dailyMinutes: { monday: 60 },
  });
  expect(await db.select().from(users)).toHaveLength(2);
});

test('expired learner is replaced and cleaned up', async () => {
  const target = app();
  const first = cookie(await target.request('/api/auth/demo', { method: 'POST' }));
  now = new Date(now.getTime() + 25 * 3600_000);
  const auth = await target.request('/api/auth/me', { headers: { cookie: first } });
  expect(await auth.json()).toMatchObject({ authRequired: true });
  expect(cookie(auth)).toBe('');
  const response = await target.request('/api/auth/demo', {
    method: 'POST',
    headers: { cookie: first },
  });
  expect(cookie(response)).not.toBe(first);
  const rows = await db.select().from(users);
  expect(rows).toHaveLength(1);
  expect(first).not.toBe(`academy_demo=${rows[0]?.id}`);
});

test('garbage or missing learner cookies create learners and invalid timezones fall back', async () => {
  const target = app();
  for (const value of ['garbage', '00000000-0000-4000-8000-000000000001']) {
    const response = await target.request('/api/auth/demo', {
      method: 'POST',
      headers: { cookie: `academy_demo=${value}`, 'X-Time-Zone': 'invalid' },
    });
    expect(response.status).toBe(200);
    expect(cookie(response)).not.toBe('');
  }
  expect((await db.select().from(users)).every((user) => user.timezone === 'Europe/London')).toBe(
    true,
  );
});

test('guest creation rejects untrusted forwarded identities and recovers after an hour', async () => {
  const target = app();
  for (let index = 0; index < 30; index++)
    expect((await target.request('/api/auth/demo', { method: 'POST' })).status).toBe(200);
  const blocked = await target.request('/api/auth/demo', { method: 'POST' });
  expect(blocked.status).toBe(429);
  expect(await blocked.json()).toEqual({ error: 'Too many new demo learners, try again later' });
  expect(
    (
      await target.request('/api/auth/demo', {
        method: 'POST',
        headers: { 'x-forwarded-for': '203.0.113.2' },
      })
    ).status,
  ).toBe(429);
  now = new Date(now.getTime() + 3600_000);
  expect((await target.request('/api/auth/demo', { method: 'POST' })).status).toBe(200);
});

test('non-demo uses the first learner and reports demo null', async () => {
  await db.insert(users).values({ displayName: 'First', prefs: { scheduleMinutes: 90 } });
  const target = createApp({ db, demo: null, tutorProvider: null });
  expect(await (await target.request('/api/auth/me')).json()).toEqual({
    authenticated: false,
    authRequired: false,
    demo: null,
  });
  expect(await (await target.request('/api/settings')).json()).toMatchObject({
    dailyMinutes: { monday: 90 },
  });
  expect(await db.select().from(users)).toHaveLength(1);
});

test('production accepts guest-only mode and requires Google for accounts', () => {
  expect(configuredAuth(true)).toBeNull();
  expect(() => configuredAuth(false)).toThrow('GOOGLE_CLIENT_ID');
  expect(configuredAuth(true, 'test.apps.googleusercontent.com')?.clientId).toBe(
    'test.apps.googleusercontent.com',
  );
});

test('demo cleanup and cookies cannot delete or adopt a permanent learner', async () => {
  const [permanent] = await db
    .insert(users)
    .values({
      displayName: 'Permanent',
      createdAt: new Date('2025-01-01T00:00:00Z'),
    })
    .returning();
  if (!permanent) throw new Error('Missing permanent learner');
  const response = await app().request('/api/auth/demo', {
    method: 'POST',
    headers: { cookie: `academy_demo=${permanent.id}` },
  });
  const rows = await db.select().from(users);
  expect(rows).toHaveLength(2);
  expect(rows.some((row) => row.id === permanent.id)).toBe(true);
  expect(cookie(response)).not.toBe(`academy_demo=${permanent.id}`);
});

test('new demo learners start on their local date', async () => {
  now = new Date('2026-01-01T02:00:00Z');
  await app().request('/api/auth/demo', {
    method: 'POST',
    headers: { 'X-Time-Zone': 'America/Los_Angeles' },
  });
  const [user] = await db.select().from(users);
  expect(user?.startDate).toBe('2025-12-31');
});
