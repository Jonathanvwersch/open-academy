import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { createEngine } from '../engine/create-engine.js';
import { initialMastery } from '../memory/types.js';
import { loadSchedulerState } from '../planner/load-scheduler-state.js';
import { planSession, replan } from '../planner/scheduler.js';
import { memoryStore } from '../store/memory-store.js';
import { enrollForStudy } from './enroll.js';
import { loadContentFromDirectory } from './load.js';
import { mergePublishedContent, scopePublishedContent } from './published-content.js';

const now = new Date('2026-01-05T12:00:00Z');
const id = 'learner';
const original = 'fixture-course';
const published = 'shared-fixture-course';

async function setup(prefix = 'shared-') {
  const base = await loadContentFromDirectory(
    fileURLToPath(new URL('../../../../tests/fixtures/content', import.meta.url)),
  );
  const content = mergePublishedContent(base, scopePublishedContent(base, prefix));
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
  return { store, learner, next, content, base };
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

test('a retry keeps today’s session but renews the selection at local midnight', async () => {
  const { store, next, content } = await setup();
  await store.patchSettings(id, { timeZone: 'Pacific/Auckland' });
  await enrollForStudy(store, id, published, now, true, content);
  const session = await next();
  const sessionId = (session.body as { id: string }).id;
  const retry = (at: string) => enrollForStudy(store, id, published, new Date(at), true, content);
  await retry('2026-01-06T10:59:00Z');
  expect(await store.listSessions(id, { ids: [sessionId] })).toMatchObject([{ status: 'active' }]);
  await retry('2026-01-06T11:00:00Z');
  expect(await store.listSessions(id, { ids: [sessionId] })).toMatchObject([
    { status: 'abandoned' },
  ]);
  expect((await store.getSettings(id))?.prefs.nextStudyCourseId).toBe(published);
});

test.each(['completed', 'in_progress'] as const)(
  'replans exclude the %s enrollment lesson',
  async (status) => {
    const { store, content } = await setup();
    await enrollForStudy(store, id, published, now);
    const state = await loadSchedulerState(store, id, content, now);
    const [first] = planSession(state, content, now, 60).activities;
    if (!first) throw new Error('Missing enrollment lesson');
    expect(first.conceptId).toBe('shared-vectors');
    const plan = replan(state, content, now, 60, [{ ...first, status }]);
    expect(plan.activities.filter((item) => item.conceptId === first.conceptId)).toHaveLength(
      status === 'completed' ? 0 : 1,
    );
  },
);

test.each([true, false])(
  'an older release snapshot cannot consume selection with resume %s',
  async (resume) => {
    const { store, base, next } = await setup();
    const stale = createEngine({ content: async () => base, store }).learner({
      id,
      timeZone: 'UTC',
      now: () => now,
      random: () => 0.5,
    });
    await enrollForStudy(store, id, published, now);
    expect((await stale.createSession({ body: {}, resume })).status).toBe(409);
    expect(await store.listSessions(id, {})).toEqual([]);
    expect((await store.getSettings(id))?.prefs.nextStudyCourseId).toBe(published);
    expect((await next()).body).toMatchObject({
      activities: { 0: { conceptId: 'shared-vectors' } },
    });
  },
);

test('a closed session allows reading earned completion but rejects new progress', async () => {
  const { store, learner, next } = await setup();
  const sessionId = ((await next()).body as { id: string }).id;
  const [first] = await store.listActivities(id, {
    sessionIds: [sessionId],
    statuses: ['in_progress'],
  });
  if (!first?.conceptId) throw new Error('Missing lesson');
  const target = { sessionId, activityId: first.id };
  await enrollForStudy(store, id, published, now);
  const old = learner();
  expect(
    (await old.activityProgress({ ...target, body: { lessonViewed: true, complete: true } }))
      .status,
  ).toBe(409);
  expect(
    (await old.startLessonRun({ conceptId: first.conceptId, body: { activityId: first.id } }))
      .status,
  ).toBe(409);
  expect((await old.replanSession({ sessionId })).status).toBe(409);
  expect(await store.listMastery(id)).toEqual([]);
  expect(await store.listActivities(id, { ids: [first.id] })).toEqual([first]);
  await store.patchActivities(
    id,
    { ids: [first.id] },
    { status: 'completed', progress: { earned: true } },
  );
  expect(
    await old.activityProgress({ ...target, body: { complete: true, earned: false } }),
  ).toMatchObject({ status: 200, body: { progress: { earned: true } } });
  expect(await store.listActivities(id, { ids: [first.id] })).toMatchObject([
    { status: 'completed', progress: { earned: true } },
  ]);
});

test.each([true, false])(
  'catalog start checks whether completed topics still cover the course %s',
  async (complete) => {
    const { store, learner, content, next } = await setup();
    const prior = await next();
    await store.writeEnrollments(id, { kind: 'complete', courseIds: [published], now });
    if (complete) {
      for (const topic of content.concepts.filter((item) => item.id.startsWith('shared-'))) {
        for (const dimension of topic.dimensions)
          await store.saveMastery(id, {
            ...initialMastery(topic.id, dimension),
            state: 'retained',
          });
      }
    }
    const result = await learner().startCourse({
      courseId: published,
      makeActive: true,
      body: { method: 'beginning' },
    });
    expect(result.status).toBe(200);
    expect(await store.listEnrollments(id)).toContainEqual(
      expect.objectContaining({
        courseId: published,
        status: complete ? 'completed' : 'active',
        completedAt: now,
      }),
    );
    if (complete) {
      expect(result.body).toMatchObject({ completed: true });
      expect((await next()).body).toMatchObject({ id: (prior.body as { id: string }).id });
    } else
      expect((await next()).body).toMatchObject({
        activities: { 0: { conceptId: 'shared-vectors' } },
      });
  },
);

test.each([true, false])(
  'resume repairs a pre-existing mixed published plan with explicit id %s',
  async (explicit) => {
    const prefix = 'published-11111111-2222-4333-8444-555555555555-1--';
    const { store, learner, next } = await setup(prefix);
    const old = await next();
    const sessionId = (old.body as { id: string }).id;
    const courseId = prefix + original;
    await enrollForStudy(store, id, courseId, now, false);
    // Model an existing selection whose one-shot priority has already been consumed.
    await store.patchSettings(id, { activeCourseId: courseId });
    const resumed = await learner().createSession({
      body: {},
      resume: explicit ? { sessionId } : true,
    });
    expect(resumed.body).toMatchObject({ activities: { 0: { conceptId: `${prefix}vectors` } } });
    expect(await store.listSessions(id, { ids: [sessionId] })).toMatchObject([
      { status: 'abandoned' },
    ]);
    expect((await next()).body).toMatchObject({ id: (resumed.body as { id: string }).id });
  },
);

test('a published plan stays exhausted after the last activity and a continued quiz', async () => {
  const prefix = 'published-11111111-2222-4333-8444-555555555555-1--';
  const { store, learner, next } = await setup(prefix);
  await enrollForStudy(store, id, prefix + original, now);
  const sessionId = ((await next()).body as { id: string }).id;
  await store.patchActivities(
    id,
    { sessionIds: [sessionId] },
    { status: 'completed', progress: { quizContinued: true } },
  );
  expect((await next()).body).toMatchObject({ id: sessionId });
  expect((await learner().createSession({ body: {}, resume: { sessionId } })).body).toMatchObject({
    id: sessionId,
  });
  expect(await store.listSessions(id, {})).toHaveLength(1);
});
