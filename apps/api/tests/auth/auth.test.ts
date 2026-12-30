import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { createDb } from '../../src/db/client.js';
import {
  authSessions,
  courseEnrollments,
  googleLoginChallenges,
  lessonRuns,
  mcpCodes,
  mcpGrants,
  reviewCards,
  users,
  xpEvents,
} from '../../src/db/schema.js';
import { digest } from '../../src/features/auth/accounts.js';
import { connect, endpoint, removeTestConnections } from '../mcp/study-client.js';
import { createTestGoogle } from './google-fixture.js';

const db = createDb(env.TEST_DATABASE_URL);
const { auth, token } = await createTestGoogle();
const clientId = auth.clientId;
let now = new Date();
const app = (guestMode = false) =>
  createApp({
    db,
    auth,
    tutorProvider: null,
    authClock: () => now,
    demo: guestMode ? { ttlHours: 24 } : null,
  });
type App = ReturnType<typeof app>;
const cookies = (r: Response) =>
  r.headers
    .getSetCookie()
    .map((v) => v.split(';')[0])
    .join('; ');
const signedCookie = (r: Response) =>
  cookies(r)
    .split('; ')
    .find((v) => v.startsWith('academy_session=')) ?? '';
async function challenge(a: App) {
  const response = await a.request('/api/auth/google/challenge', { method: 'POST' });
  expect(response.status).toBe(200);
  const { nonce } = await response.json();
  return { nonce: nonce as string, cookie: cookies(response) };
}
async function submit(
  a: App,
  c: Awaited<ReturnType<typeof challenge>>,
  credential: string,
  cookie = '',
  intent = 'signin',
  lessonId?: string,
) {
  return a.request('https://academy.example/api/auth/google', {
    method: 'POST',
    headers: {
      cookie: [c.cookie, cookie].filter(Boolean).join('; '),
      'content-type': 'application/json',
    },
    body: JSON.stringify({ credential, nonce: c.nonce, intent, lessonId }),
  });
}
async function login(
  a: App,
  subject: string,
  guestCookie = '',
  intent = 'signin',
  lessonId?: string,
) {
  const c = await challenge(a);
  return submit(a, c, await token(c.nonce, subject), guestCookie, intent, lessonId);
}
async function guestWithLesson(a: App) {
  const cookie = cookies(await a.request('/api/auth/demo', { method: 'POST' }));
  const userId = cookie.slice('academy_demo='.length);
  const [lesson] = await db
    .insert(lessonRuns)
    .values({ userId, conceptId: 'what-is-ml', status: 'completed', completedAt: now })
    .returning({ id: lessonRuns.id });
  if (!lesson) throw new Error('Expected completed lesson');
  return { cookie, lessonId: lesson.id };
}
const me = async (a: App, cookie = '') =>
  (await a.request('/api/auth/me', { headers: { cookie } })).json();
beforeEach(async () => {
  now = new Date();
  await db.delete(authSessions);
  await db.delete(googleLoginChallenges);
  await db.delete(users);
});
afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

test('Google is the only sign-in and private routes require a bound learner', async () => {
  const a = app();
  expect((await a.request('/api/learn')).status).toBe(401);
  expect(await me(a)).toMatchObject({
    authenticated: false,
    authRequired: true,
    googleSignIn: true,
  });
  expect((await a.request('/api/auth/login', { method: 'POST', body: '{}' })).status).toBe(404);
  await db.insert(users).values({ displayName: 'Original personal learner' });
  await db
    .insert(authSessions)
    .values({ tokenHash: digest('legacy'), expiresAt: new Date(+now + 10000) });
  expect((await me(a, 'academy_session=legacy')).authenticated).toBe(false);
  const response = await login(a, 'new-user');
  expect(response.status).toBe(200);
  expect(response.headers.getSetCookie().find((c) => c.startsWith('academy_session='))).toMatch(
    /Secure; HttpOnly|HttpOnly; Secure/,
  );
  expect(await me(a, signedCookie(response))).toMatchObject({ authenticated: true, demo: null });
  expect((await db.select().from(users)).length).toBe(2);
  const [session] = await db
    .select()
    .from(authSessions)
    .where(
      eq(authSessions.tokenHash, digest(signedCookie(response).slice('academy_session='.length))),
    );
  expect(session?.userId).toBeTruthy();
});

test('identity is verified for Google, this application, this browser, and one unexpired challenge', async () => {
  const a = app();
  const c = await challenge(a);
  for (const credential of [
    await token('wrong'),
    await token(c.nonce, 'a', 'another-audience'),
    await token(c.nonce, 'a', clientId, '-1m'),
    'invalid',
  ]) {
    expect((await submit(a, c, credential)).status).toBe(401);
  }
  const valid = await token(c.nonce);
  expect((await submit(a, { ...c, cookie: '' }, valid)).status).toBe(401);
  expect((await submit(a, c, valid)).status).toBe(200);
  expect((await submit(a, c, valid)).status).toBe(401);
  const expired = await challenge(a);
  now = new Date(+now + 11 * 60_000);
  expect((await submit(a, expired, await token(expired.nonce))).status).toBe(401);
});

test('saving after the first lesson keeps the same guest, its enrollment, settings and history past guest expiry', async () => {
  const a = app(true);
  const visit = await a.request('/api/auth/demo', { method: 'POST' });
  const guestCookie = cookies(visit);
  expect((await me(a, guestCookie)).firstCompletedLessonId).toBeUndefined();
  const [guest] = await db.select().from(users);
  if (!guest) throw Error('Missing guest');
  await a.request('/api/learn', { headers: { cookie: guestCookie } });
  const dueAt = new Date(+now + 5 * 86_400_000);
  await db.insert(reviewCards).values({
    userId: guest.id,
    conceptId: 'what-is-ml',
    dimension: 'conceptual',
    fsrs: {},
    dueAt,
  });
  await db.insert(xpEvents).values({
    userId: guest.id,
    conceptId: 'what-is-ml',
    kind: 'activity',
    sourceKey: 'first-lesson',
    amount: 30,
    localDate: '2026-12-03',
  });
  const [lesson] = await db
    .insert(lessonRuns)
    .values({ userId: guest.id, conceptId: 'what-is-ml', status: 'completed', completedAt: now })
    .returning();
  expect((await me(a, guestCookie)).firstCompletedLessonId).toBe(lesson?.id);
  const response = await login(a, 'learner-a', guestCookie, 'save', lesson?.id);
  expect(response.status).toBe(200);
  expect(await me(a, signedCookie(response))).toMatchObject({ authenticated: true, demo: null });
  const secondDevice = await login(a, 'learner-a');
  expect(secondDevice.status).toBe(200);
  const accounts = await db.select().from(users).where(eq(users.googleSubject, 'learner-a'));
  expect(accounts).toHaveLength(1);
  expect(accounts[0]?.id).toBe(guest.id);
  expect(accounts[0]?.prefs).not.toHaveProperty('demo');
  const sessions = await db.select().from(authSessions);
  expect(sessions.map((s) => s.userId)).toEqual([guest.id, guest.id]);
  now = new Date(+now + 2 * 86_400_000);
  await a.request('/api/auth/me', { headers: { cookie: guestCookie } });
  expect((await db.select().from(lessonRuns).where(eq(lessonRuns.userId, guest.id)))[0]?.id).toBe(
    lesson?.id,
  );
  expect(
    await db.select().from(courseEnrollments).where(eq(courseEnrollments.userId, guest.id)),
  ).toHaveLength(1);
  expect(
    await db
      .select({ dueAt: reviewCards.dueAt })
      .from(reviewCards)
      .where(eq(reviewCards.userId, guest.id)),
  ).toEqual([{ dueAt }]);
  expect(
    await db
      .select({ amount: xpEvents.amount })
      .from(xpEvents)
      .where(eq(xpEvents.userId, guest.id)),
  ).toEqual([{ amount: 30 }]);
  expect((await me(a, signedCookie(secondDevice))).authenticated).toBe(true);
});

test('returning identities keep their own progress and a guest save never silently replaces it', async () => {
  const a = app(true);
  const first = await login(a, 'saved');
  const { cookie: guestCookie, lessonId } = await guestWithLesson(a);
  const c = await challenge(a),
    credential = await token(c.nonce, 'saved');
  const conflict = await submit(a, c, credential, guestCookie, 'save', lessonId);
  expect(conflict.status).toBe(409);
  expect((await conflict.json()).code).toBe('existing_account');
  const switched = await submit(a, c, credential, guestCookie, 'signin');
  expect(switched.status).toBe(200);
  expect((await switched.json()).switchedLearner).toBe(true);
  expect((await me(a, guestCookie)).authenticated).toBe(false);
  const another = await login(a, 'other');
  const sessions = await db.select().from(authSessions);
  expect(new Set(sessions.map((s) => s.userId)).size).toBe(2);
  expect(
    (
      await a.request('/api/auth/logout-all', {
        method: 'POST',
        headers: { cookie: signedCookie(first) },
      })
    ).status,
  ).toBe(200);
  expect((await me(a, signedCookie(switched))).authenticated).toBe(false);
  expect((await me(a, signedCookie(another))).authenticated).toBe(true);
});

test('concurrent claims cannot create duplicate accounts or give a second identity the same guest', async () => {
  const a = app(true);
  const { cookie: guestCookie, lessonId } = await guestWithLesson(a);
  const responses = await Promise.all([
    login(a, 'same', guestCookie, 'save', lessonId),
    login(a, 'same', guestCookie, 'save', lessonId),
  ]);
  expect(responses.map((r) => r.status)).toEqual([200, 200]);
  expect(await db.select().from(users).where(eq(users.googleSubject, 'same'))).toHaveLength(1);
  expect((await login(a, 'different', guestCookie, 'save', lessonId)).status).toBe(410);
  expect(await db.select().from(users).where(eq(users.googleSubject, 'different'))).toHaveLength(0);
});

test('an expired save link cannot claim the replacement guest profile', async () => {
  const a = app(true);
  const original = await guestWithLesson(a);
  now = new Date(+now + 25 * 3_600_000);
  const replacement = await guestWithLesson(a);
  expect((await login(a, 'late', replacement.cookie, 'save', original.lessonId)).status).toBe(410);
  expect(await db.select().from(users).where(eq(users.googleSubject, 'late'))).toHaveLength(0);
  expect((await login(a, 'late', replacement.cookie, 'save', replacement.lessonId)).status).toBe(
    200,
  );
});

test('logout and expiry revoke only the affected session', async () => {
  const a = app();
  const one = await login(a, 'same');
  const two = await login(a, 'same');
  expect(
    (
      await a.request('/api/auth/logout', {
        method: 'POST',
        headers: { cookie: signedCookie(one) },
      })
    ).status,
  ).toBe(200);
  expect((await me(a, signedCookie(one))).authenticated).toBe(false);
  expect((await me(a, signedCookie(two))).authenticated).toBe(true);
  now = new Date(+now + 366 * 86_400_000);
  expect((await me(a, signedCookie(two))).authenticated).toBe(false);
  expect(await db.select().from(users).where(eq(users.googleSubject, 'same'))).toHaveLength(1);
});

test('signing in keeps the guest learner and requires new study consent', async () => {
  const a = app(true);
  const guest = await connect(a);
  const response = await login(a, 'guest-grant-promotion', guest.browser);
  expect(response.status).toBe(200);
  expect(await db.select().from(mcpGrants).where(eq(mcpGrants.userId, guest.userId))).toEqual([]);
  expect(await db.select().from(mcpCodes).where(eq(mcpCodes.userId, guest.userId))).toEqual([]);
  const [learner] = await db.select().from(users).where(eq(users.id, guest.userId));
  expect(learner.googleSubject).toBe('guest-grant-promotion');
  const tokens = await guest.provider.tokens();
  expect(tokens?.access_token).toBeTruthy();
  const initialize = await a.request(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${tokens?.access_token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-06-18',
        capabilities: {},
        clientInfo: { name: 'guest-consent-test', version: '1' },
      },
    }),
  });
  expect(initialize.status).toBe(401);
  const account = await connect(a, 'allow', signedCookie(response));
  const client = await account.open();
  try {
    const tools = await client.listTools();
    expect(tools.tools.some(({ name }) => name === 'restart_topic')).toBe(false);
    expect(tools.tools.some(({ name }) => name === 'get_study_progress')).toBe(true);
  } finally {
    await client.close();
  }
});
