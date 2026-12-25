import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { createEngine } from '../engine/create-engine.js';
import { memoryStore } from '../store/memory-store.js';
import { enrollForStudy } from './enroll.js';
import { loadContentFromDirectory } from './load.js';
import { mergePublishedContent, scopePublishedContent } from './published-content.js';

const now = new Date('2026-01-05T12:00:00Z');
const id = 'learner';
const original = 'fixture-course';
const published = 'shared-fixture-course';

async function setup() {
  const base = await loadContentFromDirectory(
    fileURLToPath(new URL('../../../../tests/fixtures/content', import.meta.url)),
  );
  const content = mergePublishedContent(base, scopePublishedContent(base, 'shared-'));
  const store = memoryStore({
    settings: new Map([
      [
        id,
        {
          activeCourseId: original,
          studySetInitializedAt: now,
          startDate: '2026-01-05',
          timeZone: 'UTC',
          prefs: { scheduleMinutes: 45 },
        },
      ],
    ]),
  });
  await enrollForStudy(store, id, original, now, false);
  const engine = createEngine({ content: async () => content, store });
  const learner = () => engine.learner({ id, timeZone: 'UTC', now: () => now, random: () => 0.5 });
  const next = () => learner().createSession({ body: {}, resume: true });
  return { store, learner, next, content };
}

test.each([true, false])('selection takes priority once with prior session %s', async (started) => {
  const { store, learner, next } = await setup();
  if (started)
    expect((await next()).body).toMatchObject({ activities: { 0: { conceptId: 'vectors' } } });
  await enrollForStudy(store, id, published, now);
  expect((await store.getSettings(id))?.activeCourseId).toBe(published);
  expect((await learner().today()).body).toMatchObject({
    courseStart: { courseId: published },
    plan: { activities: { 0: { conceptId: 'shared-vectors' } } },
  });
  const result = await next();
  expect(result.body).toMatchObject({ activities: { 0: { conceptId: 'shared-vectors' } } });
  expect((await store.getSettings(id))?.prefs).toEqual({ scheduleMinutes: 45 });
  expect((await next()).body).toMatchObject({ id: (result.body as { id: string }).id });
  expect((await store.listEnrollments(id)).map((row) => row.status)).toEqual(['active', 'active']);
});

test('enrollment without selection preserves the session and the active course', async () => {
  const { store, next } = await setup();
  const prior = await next();
  expect(await enrollForStudy(store, id, published, now, false)).toEqual({
    activeCourseId: original,
  });
  expect(await store.listEnrollments(id)).toContainEqual(
    expect.objectContaining({ courseId: published }),
  );
  expect((await next()).body).toMatchObject({ id: (prior.body as { id: string }).id });
  expect((await store.getSettings(id))?.prefs).toEqual({ scheduleMinutes: 45 });
});

test('a later course selection takes precedence over enrollment', async () => {
  const { store, learner, next } = await setup();
  await enrollForStudy(store, id, published, now);
  await learner().setActiveCourse({ body: { courseId: original } });
  expect((await next()).body).toMatchObject({ activities: { 0: { conceptId: 'vectors' } } });
  expect((await store.getSettings(id))?.prefs).toEqual({ scheduleMinutes: 45 });
});

test('enrollment resumes paused study only when selected and preserves completion', async () => {
  const { store } = await setup();
  await enrollForStudy(store, id, published, now, false);
  await store.writeEnrollments(id, {
    kind: 'set_status',
    courseIds: [published],
    status: 'paused',
    completedAt: null,
  });
  const enrollment = async () =>
    (await store.listEnrollments(id)).find((row) => row.courseId === published);
  await enrollForStudy(store, id, published, now, false);
  expect((await enrollment())?.status).toBe('paused');
  await enrollForStudy(store, id, published, now);
  expect((await enrollment())?.status).toBe('active');
  await store.writeEnrollments(id, { kind: 'complete', courseIds: [published], now });
  await enrollForStudy(store, id, published, now);
  expect(await enrollment()).toMatchObject({ status: 'completed', completedAt: now });
});

test('automatic enrollment priority respects a short session budget', async () => {
  const { store, learner } = await setup();
  await enrollForStudy(store, id, published, now);
  const session = await learner().createSession({ body: { budgetMinutes: 5 } });
  expect(session.status).toBe(201);
  const activities = await store.listActivities(id, { statuses: ['planned', 'in_progress'] });
  expect(activities.reduce((sum, row) => sum + row.plannedMinutes, 0)).toBeLessThanOrEqual(5);
});

test.each([
  { topics: ['shared-vectors', 'shared-derivatives'], expected: 'active' },
  { topics: ['shared-vectors', 'vectors'], expected: 'abandoned' },
  { topics: [], expected: 'abandoned' },
])(
  'retrying enrollment leaves a mixed review $expected for $topics',
  async ({ topics, expected }) => {
    const { store, next, content } = await setup();
    await enrollForStudy(store, id, published, now);
    const session = await next();
    const sessionId = (session.body as { id: string }).id;
    await store.patchActivities(
      id,
      { sessionIds: [sessionId], statuses: ['in_progress'] },
      {
        kind: 'review',
        conceptId: null,
        reason: { topicIds: topics },
      },
    );
    await enrollForStudy(store, id, published, now, true, content);
    expect(await store.listSessions(id, { ids: [sessionId] })).toMatchObject([
      { status: expected },
    ]);
  },
);
