import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import type { LearnPayload, SessionPayload, TodayPayload } from '../api/index.js';
import { loadContentFromDirectory } from '../course/load.js';
import { newReviewCard } from '../memory/fsrs.js';
import { activityRow, sessionRow } from '../store/learner-store.contract.js';
import { memoryStore } from '../store/memory-store.js';
import { createEngine } from './create-engine.js';

const content = loadContentFromDirectory(
  fileURLToPath(new URL('../../../../tests/fixtures/content', import.meta.url)),
);
const timeZone = 'America/Los_Angeles';

async function fixture(mixed = false) {
  const index = await content;
  const userId = 'calendar-learner';
  let now = new Date('2026-03-08T05:30:00Z'); // 21:30 in Los Angeles.
  const store = memoryStore({
    settings: new Map([
      [
        userId,
        {
          activeCourseId: 'fixture-course',
          timeZone,
          startDate: '2026-03-07',
          studySetInitializedAt: now,
          prefs: {},
        },
      ],
    ]),
  });
  const engine = createEngine({ content: async () => index, store });
  const learner = () => engine.learner({ id: userId, timeZone, now: () => now, random: () => 0.5 });
  const session = await store.insertSession(userId, sessionRow(now));
  const [review, lesson] = await store.insertActivities(userId, session.id, [
    activityRow(0, {
      kind: 'review',
      conceptId: mixed ? null : 'vectors',
      exerciseIds: mixed
        ? ['vectors-fixture-1-basics', 'sl-check-target']
        : ['vectors-fixture-1-basics'],
      status: 'in_progress',
    }),
    activityRow(1, { exerciseIds: [], status: 'planned' }),
  ]);
  const due = new Date('2026-03-06T15:00:00Z');
  await store.insertReviewCard(userId, {
    conceptId: 'vectors',
    dimension: 'math',
    fsrs: newReviewCard(due),
    dueAt: due,
    lastReviewAt: null,
    reps: 0,
    lapses: 0,
  });
  return {
    userId,
    store,
    learner,
    setNow: (next: string) => {
      now = new Date(next);
    },
    session,
    review,
    lesson,
    due,
  };
}

it('applies a pause to a saved plan on both clients and restores the original queue at local midnight', async () => {
  const { learner, store, userId, session, review, lesson, setNow, due } = await fixture();
  const read = async () =>
    (await learner().session({ sessionId: session.id })).body as SessionPayload;
  expect((await read()).current.activityId).toBe(review.id);
  expect(
    (await learner().updateTutoringMemory({ body: { action: 'pause_reviews', until: 'tonight' } }))
      .status,
  ).toBe(200);
  const paused = await read();
  expect(paused.reviewsPaused).toBe(true);
  expect(paused.current).toMatchObject({ activityId: lesson.id, deferredReviewId: review.id });
  expect(paused.current.openableIds).toContain(review.id);
  expect(((await learner().learn()).body as LearnPayload).tasks.map(({ id }) => id)).toEqual([
    lesson.id,
  ]);
  expect(
    ((await learner().today()).body as TodayPayload).plan.activities.map(({ kind }) => kind),
  ).toEqual(['learn']);
  setNow('2026-03-08T08:00:00Z');
  expect((await read()).reviewsPaused).toBeUndefined();
  expect((await read()).current.activityId).toBe(review.id);
  expect((await store.getReviewCard(userId, 'vectors', 'math'))?.dueAt).toEqual(due);
});

it('keeps manual reviews available during recurring quiet hours, including the DST change', async () => {
  const { learner, store, userId, session, review, lesson, setNow } = await fixture();
  await learner().updateTutoringMemory({
    body: {
      action: 'set_preferences',
      preferences: { reviewQuietHours: { start: '21:00', end: '07:00' } },
    },
  });
  await store.patchActivities(userId, { ids: [lesson.id] }, { status: 'skipped' });
  const read = async (id: string) =>
    (await learner().session({ sessionId: id })).body as SessionPayload;
  const current = (await read(session.id)).current;
  expect(current).toMatchObject({ deferredReviewId: review.id });
  expect(current.activityId).toBeUndefined();
  const queued = await learner().createSession({ body: { requestedReviews: true } });
  expect(queued).toMatchObject({
    status: 200,
    body: { id: session.id, reviewActivityId: review.id },
  });
  // While Explain it is awaiting Continue, its session cannot open another activity.
  const exerciseId = 'vectors-fixture-1-basics';
  await store.patchActivities(
    userId,
    { ids: [lesson.id] },
    {
      status: 'completed',
      exerciseIds: [exerciseId],
      progress: { lessonRunnerContinued: true, completedExerciseIds: [exerciseId] },
    },
  );
  expect((await read(session.id)).current.openableIds).toEqual([]);
  const manual = await learner().createSession({ body: { requestedReviews: true } });
  expect(manual.status).toBe(201);
  const manualId = (manual.body as { id: string }).id;
  const requested = await read(manualId);
  expect(requested.activities.map(({ kind }) => kind)).toEqual(['review']);
  expect(requested.current.activityId).toBe(requested.activities[0]?.id);
  expect((await learner().createSession({ body: { requestedReviews: true } })).body).toMatchObject({
    id: manualId,
  });
  expect((await store.listSessions(userId, { ids: [session.id] }))[0]?.status).toBe('active');
  await store.patchActivities(userId, { ids: [lesson.id] }, { status: 'skipped' });
  setNow('2026-03-08T13:59:59Z');
  expect((await read(session.id)).current.activityId).toBeUndefined();
  setNow('2026-03-08T14:00:00Z');
  // A recurring rule will start again tonight. Visible clients keep their refresh timer.
  expect((await read(session.id)).reviewsPaused).toBe(false);
  expect(((await learner().today()).body as TodayPayload).reviewsPaused).toBe(false);
  expect(((await learner().learn()).body as LearnPayload).today.reviewsPaused).toBe(false);
  expect((await read(session.id)).current.activityId).toBe(review.id);
});

it('resumes an attempted review ahead of another queued review during quiet hours', async () => {
  const { learner, store, userId, session, review } = await fixture();
  const [attemptedReview] = await store.insertActivities(userId, session.id, [
    activityRow(2, {
      kind: 'review',
      exerciseIds: ['vectors-fixture-1-basics', 'vectors-fixture-2-basics'],
      status: 'in_progress',
    }),
  ]);
  await store.insertAttempt(userId, {
    id: '00000000-0000-4000-8000-000000000001',
    sessionId: session.id,
    activityId: attemptedReview.id,
    exerciseId: attemptedReview.exerciseIds[0],
    exerciseVersion: '1',
    conceptId: 'vectors',
    dimension: 'math',
    mode: 'review',
    answer: { value: 2 },
    correct: 1,
    credit: 1,
    hintsUsed: 0,
    attemptNo: 1,
    gradedBy: 'deterministic',
    feedback: {},
    mistakeCategory: null,
    durationMs: null,
    createdAt: new Date('2026-03-08T05:29:00Z'),
  });
  await learner().updateTutoringMemory({ body: { action: 'pause_reviews', until: 'tonight' } });
  const read = (await learner().session({ sessionId: session.id })).body as SessionPayload;
  expect(read.current.deferredReviewId).toBe(review.id);
  const resumed = await learner().createSession({ body: { requestedReviews: true } });
  expect(resumed).toMatchObject({
    status: 200,
    body: { id: session.id, reviewActivityId: attemptedReview.id },
  });
});

it('targets a due topic without resuming an unrelated open review', async () => {
  const { learner, store, userId, session } = await fixture();
  const due = new Date('2026-03-07T15:00:00Z');
  await store.insertReviewCard(userId, {
    conceptId: 'supervised-learning',
    dimension: 'conceptual',
    fsrs: newReviewCard(due),
    dueAt: due,
    lastReviewAt: null,
    reps: 0,
    lapses: 0,
  });
  const start = (reviewTopicId: string) =>
    learner().createSession({ body: { requestedReviews: true, reviewTopicId } });
  const requested = await start('supervised-learning');
  expect(requested.status).toBe(201);
  const { id } = requested.body as { id: string };
  expect(id).not.toBe(session.id);
  expect(await store.listActivities(userId, { sessionIds: [id] })).toMatchObject([
    { kind: 'review', conceptId: 'supervised-learning' },
  ]);
  expect((await start('supervised-learning')).body).toMatchObject({ id });
  expect((await start('derivatives')).status).toBe(409);
});

const targetedReview = { requestedReviews: true, reviewTopicId: 'supervised-learning' };

it('reuses a mixed review in the active session by topic', async () => {
  const { learner, session, review } = await fixture(true);
  expect(await learner().createSession({ body: targetedReview })).toMatchObject({
    status: 200,
    body: { id: session.id, reviewActivityId: review.id },
  });
});

it('reuses a mixed review in the requested review queue by topic', async () => {
  const { learner, store, userId } = await fixture();
  const mixed = await store.insertSession(userId, {
    ...sessionRow(new Date('2026-03-08T05:29:00Z')),
    plan: { requestedReviews: true },
  });
  await store.insertActivities(userId, mixed.id, [
    activityRow(0, {
      kind: 'review',
      conceptId: null,
      exerciseIds: ['vectors-fixture-1-basics', 'sl-check-target'],
      status: 'in_progress',
    }),
  ]);
  const result = await learner().createSession({ body: targetedReview });
  expect(result.body).toMatchObject({ id: mixed.id, activities: [{ kind: 'review' }] });
  expect(await store.listSessions(userId, { status: 'active' })).toHaveLength(2);
});

it('targets a queued prerequisite in an older requested session while its original review is active', async () => {
  const { learner, store, userId } = await fixture();
  const older = await store.insertSession(userId, {
    ...sessionRow(new Date('2026-03-08T05:29:00Z')),
    plan: { requestedReviews: true },
  });
  const [original, prerequisite] = await store.insertActivities(userId, older.id, [
    activityRow(0, {
      kind: 'review',
      conceptId: 'gradients',
      exerciseIds: ['gradients-fixture-pool-conceptual-1'],
      status: 'in_progress',
    }),
    activityRow(1, {
      kind: 'review',
      conceptId: 'derivatives',
      exerciseIds: ['derivatives-fixture-pool-conceptual-1'],
      status: 'planned',
    }),
  ]);
  const session = await learner().session({ sessionId: older.id });
  expect(session.body).toMatchObject({ current: { activityId: original.id } });
  const answer = (expectedAttempt: number) =>
    learner().exerciseAttempt({
      body: {
        sessionId: older.id,
        activityId: prerequisite.id,
        exerciseId: prerequisite.exerciseIds[0],
        mode: 'review',
        dontRemember: true,
        expectedAttempt,
      },
    });
  expect((await answer(1)).status).toBe(409);
  const result = await learner().createSession({
    body: { requestedReviews: true, reviewTopicId: 'derivatives' },
  });
  expect(result.body).toMatchObject({ id: older.id, reviewActivityId: prerequisite.id });
  expect((await answer(2)).status).toBe(409);
  expect(await answer(1)).toMatchObject({ status: 200, body: { attemptNo: 1 } });
  expect((await answer(1)).status).toBe(409);
});

it('keeps automatic reviews within the daily budget and allows an explicit longer review', async () => {
  const { learner, store, userId, session, due } = await fixture();
  await learner().endSession({ sessionId: session.id });
  await store.patchSettings(userId, { prefs: { saturdayMinutes: 5 } });
  await store.insertReviewCard(userId, {
    conceptId: 'supervised-learning',
    dimension: 'conceptual',
    fsrs: newReviewCard(due),
    dueAt: due,
    lastReviewAt: null,
    reps: 0,
    lapses: 0,
  });
  const automatic = await learner().createSession({
    resume: true,
    body: { reviewTopicId: targetedReview.reviewTopicId },
  });
  const plan = automatic.body as { empty?: boolean; activities?: { plannedMinutes: number }[] };
  const minutes = plan.empty
    ? 0
    : plan.activities?.reduce((total, row) => total + row.plannedMinutes, 0);
  expect(minutes).toBeLessThanOrEqual(5);
  expect((await learner().createSession({ body: targetedReview })).body).toMatchObject({
    activities: [{ kind: 'review', conceptId: 'supervised-learning', plannedMinutes: 6 }],
  });
});

it('checks activities after acquiring the session lock shared with replanning', async () => {
  const { learner, store, userId, session, lesson } = await fixture();
  await store.patchActivities(userId, { sessionIds: [session.id] }, { status: 'completed' });
  const transaction = store.transaction.bind(store);
  store.transaction = (run) =>
    transaction(async (tx) => {
      const lock = tx.lockSession.bind(tx);
      tx.lockSession = async (owner, id) => {
        // A concurrent replan commits just before we acquire its row lock.
        await tx.patchActivities(owner, { ids: [lesson.id] }, { status: 'planned' });
        return lock(owner, id);
      };
      return run(tx);
    });
  expect((await learner().createSession({ resume: 'continue', body: {} })).body).toMatchObject({
    id: session.id,
  });
  expect(await store.listSessions(userId, { ids: [session.id] })).toMatchObject([
    { status: 'active' },
  ]);
});

it('carries unfinished activities in order and leaves finished work on the expired session', async () => {
  const { learner, store, userId, session, review, lesson, setNow } = await fixture();
  const [finished] = await store.insertActivities(userId, session.id, [
    activityRow(2, { status: 'completed', kind: 'practice', exerciseIds: [] }),
  ]);
  setNow('2026-03-16T12:00:00Z');
  const result = await learner().createSession({ resume: 'continue', body: {} });
  const { id } = result.body as { id: string };
  expect(id).not.toBe(session.id);
  expect(result.body).toMatchObject({ continuation: 'carried' });
  expect(await store.listActivities(userId, { sessionIds: [id] })).toEqual([
    { ...review, sessionId: id },
    { ...lesson, sessionId: id },
  ]);
  expect(await store.listActivities(userId, { sessionIds: [session.id] })).toEqual([finished]);
});

it('ends a session using the sitting committed while waiting for the learner lock', async () => {
  const { learner, store, userId, session, setNow } = await fixture();
  setNow('2026-03-08T15:00:00Z');
  const transaction = store.transaction.bind(store);
  store.transaction = (run) =>
    transaction(async (tx) => {
      const lock = tx.lockLearner.bind(tx);
      tx.lockLearner = async (owner, strength) => {
        expect([owner, strength]).toEqual([userId, 'no_key_update']);
        await lock(owner, strength);
        // An implicit resume commits just before end_session gets the lock.
        await tx.patchSessions(
          owner,
          { ids: [session.id] },
          {
            activeSeconds: 15,
            plan: { resumedAt: Date.parse('2026-03-08T14:59:30Z') },
          },
        );
      };
      return run(tx);
    });
  const ended = await learner().endSession({ sessionId: session.id });
  expect(ended.body).toMatchObject({ status: 'completed', activeSeconds: 45 });
  expect(await store.listSessions(userId, { ids: [session.id] })).toMatchObject([
    { status: 'completed', activeSeconds: 45 },
  ]);
});

it('only the explicitly selected queued topic can be answered alongside the active review', async () => {
  const { learner, store, userId, session } = await fixture();
  const [queued] = await store.insertActivities(userId, session.id, [
    activityRow(2, {
      kind: 'review',
      conceptId: 'derivatives',
      exerciseIds: ['derivatives-fixture-pool-conceptual-1'],
      status: 'planned',
    }),
  ]);
  const select = (reviewTopicId: string) =>
    learner().createSession({ body: { requestedReviews: true, reviewTopicId } });
  const answer = () =>
    learner().exerciseAttempt({
      body: {
        sessionId: session.id,
        activityId: queued.id,
        exerciseId: queued.exerciseIds[0],
        mode: 'review',
        expectedAttempt: 1,
        dontRemember: true,
      },
    });
  expect(await select('derivatives')).toMatchObject({
    status: 200,
    body: { reviewActivityId: queued.id },
  });
  expect((await select('vectors')).status).toBe(200);
  expect((await answer()).status).toBe(409);
  await select('derivatives');
  expect((await answer()).status).toBe(200);
});

it('accepts the presented review after the previously selected review is deferred', async () => {
  const { learner, store, userId, session, review, lesson } = await fixture();
  await store.patchActivities(userId, { ids: [lesson.id] }, { status: 'skipped' });
  const [queued] = await store.insertActivities(userId, session.id, [
    activityRow(2, {
      kind: 'review',
      conceptId: 'derivatives',
      exerciseIds: ['derivatives-fixture-pool-conceptual-1', 'derivatives-fixture-pool-transfer-1'],
      status: 'planned',
    }),
  ]);
  const select = (reviewTopicId: string) =>
    learner().createSession({ body: { requestedReviews: true, reviewTopicId } });
  const answer = (exerciseId: string) =>
    learner().exerciseAttempt({
      body: {
        sessionId: session.id,
        activityId: queued.id,
        exerciseId,
        mode: 'review',
        expectedAttempt: 1,
        dontRemember: true,
      },
    });
  expect((await select('derivatives')).body).toMatchObject({ reviewActivityId: queued.id });
  expect((await answer(queued.exerciseIds[0])).status).toBe(200);
  expect((await select('vectors')).body).toMatchObject({ reviewActivityId: review.id });
  await learner().updateTutoringMemory({ body: { action: 'pause_reviews', until: 'tonight' } });
  const state = await learner().session({ sessionId: session.id });
  expect(state.body).toMatchObject({
    current: { activityId: queued.id, deferredReviewId: review.id },
  });
  expect((await answer(queued.exerciseIds[0])).status).toBe(409);
  expect((await answer(queued.exerciseIds[1])).status).toBe(200);
});
