import { afterAll, beforeEach, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { createDb } from '../../src/db/client.js';
import { courseEnrollments, studySessions, users } from '../../src/db/schema.js';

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

test('starting the demo creates a learner and a secure HTTP-only cookie with seed preferences', async () => {
  const response = await app().request('https://academy.example/api/auth/demo', {
    method: 'POST',
    headers: { 'X-Time-Zone': 'America/New_York' },
  });
  expect(await response.json()).toEqual({ ok: true });
  expect(cookie(response)).toMatch(/^academy_demo=[\da-f-]+$/);
  expect(response.headers.get('set-cookie')).toContain('HttpOnly');
  expect(response.headers.get('set-cookie')).toContain('Secure');
  expect(response.headers.get('set-cookie')).toContain('SameSite=Lax');
  expect(response.headers.get('set-cookie')).toContain('Max-Age=86400');
  const [user] = await db.select().from(users);
  expect(user).toMatchObject({
    displayName: 'Learner',
    timezone: 'America/New_York',
    startDate: '2026-01-01',
    prefs: { scheduleMinutes: 60 },
  });
});

test('checking auth and opening a learner API do not create guests', async () => {
  const target = app();
  const auth = await target.request('/api/auth/me');
  expect(await auth.json()).toEqual({
    authenticated: false,
    authRequired: true,
    demo: { ttlHours: 24 },
  });
  expect(cookie(auth)).toBe('');
  expect((await target.request('/api/learn')).status).toBe(401);
  expect(await db.select().from(users)).toHaveLength(0);
});

test('a returning browser reuses its learner', async () => {
  const target = app();
  const first = await target.request('/api/auth/demo', { method: 'POST' });
  now = new Date(now.getTime() + 3600_000);
  const second = await target.request('/api/auth/me', { headers: { cookie: cookie(first) } });
  expect(second.status).toBe(200);
  expect(second.headers.get('set-cookie')).toBeNull();
  expect(await second.json()).toMatchObject({ authRequired: false });
  const repeat = await target.request('/api/auth/demo', {
    method: 'POST',
    headers: { cookie: cookie(first) },
  });
  expect(cookie(repeat)).toBe('');
  const rows = await db.select().from(users);
  expect(rows).toHaveLength(1);
  expect(cookie(first)).toBe(`academy_demo=${rows[0]?.id}`);
});

test('opening Learn prepares the default course and starts the first lesson only on request', async () => {
  const target = app();
  const headers = {
    cookie: cookie(await target.request('/api/auth/demo', { method: 'POST' })),
    'content-type': 'application/json',
  };
  expect((await target.request('/api/courses', { headers })).status).toBe(200);
  expect(await db.select().from(courseEnrollments)).toHaveLength(0);
  const learn = async () => (await target.request('/api/learn', { headers })).json();
  const plans = await Promise.all([learn(), learn()]);
  for (const plan of plans) {
    expect(plan.activeSessionId).toBeNull();
    expect(plan.today.needsCourseChoice).toBe(false);
    expect(plan.today.courseStart).toMatchObject({ courseId: 'ml-foundations', needed: false });
    expect(plan.tasks[0]).toMatchObject({ conceptId: 'what-is-ml' });
  }
  expect(await db.select().from(studySessions)).toHaveLength(0);
  expect(await db.select().from(courseEnrollments)).toHaveLength(1);
  const catalog = await (await target.request('/api/courses', { headers })).json();
  const courses = catalog.subjects.flatMap(
    (s: { courses: { id: string; status: string }[] }) => s.courses,
  );
  expect(courses).toHaveLength(6);
  expect(courses.filter((c: { status: string }) => c.status === 'active')).toMatchObject([
    { id: 'ml-foundations' },
  ]);

  const response = await target.request('/api/sessions', { method: 'POST', headers, body: '{}' });
  expect(response.status).toBe(201);
  const session = await response.json();
  expect((await learn()).activeSessionId).toBe(session.id);
});

test('an earlier empty demo gets its first course, and a paused course stays paused', async () => {
  const target = app();
  const headers = { cookie: cookie(await target.request('/api/auth/demo', { method: 'POST' })) };
  await db.update(users).set({ studySetInitializedAt: now });
  const learn = async () => (await target.request('/api/learn', { headers })).json();
  expect((await learn()).studyCourses).toMatchObject([{ id: 'ml-foundations' }]);
  await db.update(courseEnrollments).set({ status: 'paused' });
  expect((await learn()).studyCourses).toHaveLength(0);
});
