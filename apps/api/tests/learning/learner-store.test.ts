import { newReviewCard } from '@open-academy/engine/internal/memory/fsrs';
import { activeSessionForDate } from '@open-academy/engine/internal/planner/session-state';
import {
  activityRow,
  sessionRow,
} from '@open-academy/engine/internal/store/learner-store.contract';
import { describeLearnerStoreContract } from '@open-academy/engine/testing';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, afterEach, expect, test } from 'vitest';
import { env } from '../../src/config.js';
import { createDb } from '../../src/db/client.js';
import { drizzleLearnerStore } from '../../src/db/learner-store.js';
import {
  hintEvents,
  paperProgress,
  projectProgress,
  projectSubmissions,
  remediationFlags,
  reviewCards,
  sessionActivities,
  studySessions,
  users,
} from '../../src/db/schema.js';

const db = createDb(env.TEST_DATABASE_URL);
const learners: string[] = [];

afterEach(async () => {
  await db.delete(users).where(inArray(users.id, learners.splice(0)));
});

afterAll(async () => {
  await db.$client.end();
});

describeLearnerStoreContract('drizzleLearnerStore', async (options) => {
  const [{ id: learnerId }, { id: otherLearnerId }] = await db
    .insert(users)
    .values([{ displayName: 'Store test' }, { displayName: 'Other store learner' }])
    .returning();
  learners.push(learnerId, otherLearnerId);
  if (options?.seedCourseProgress) {
    await db.insert(projectProgress).values([
      { userId: learnerId, projectId: 'z', status: 'in_progress' },
      { userId: learnerId, projectId: 'a', status: 'completed' },
    ]);
    await db.insert(paperProgress).values([
      { userId: learnerId, paperId: 'z' },
      { userId: learnerId, paperId: 'a', completedAt: new Date('2026-01-17T12:00:00Z') },
    ]);
    await db.insert(projectSubmissions).values([
      {
        userId: learnerId,
        projectId: 'z',
        results: { tests: [{ id: 'older', passed: false }] },
        passed: 0,
        total: 1,
        createdAt: new Date('2026-01-17T12:00:00Z'),
      },
      {
        userId: learnerId,
        projectId: 'a',
        results: { tests: [{ id: 'newer', passed: true }] },
        passed: 1,
        total: 1,
        createdAt: new Date('2026-01-18T12:00:00Z'),
      },
    ]);
  }
  const [{ id: sessionId }] = await db
    .insert(studySessions)
    .values({ userId: learnerId, plannedMinutes: 5 })
    .returning({ id: studySessions.id });
  const [{ id: activityId }] = await db
    .insert(sessionActivities)
    .values({ sessionId, idx: 0, kind: 'practice', plannedMinutes: 5 })
    .returning({ id: sessionActivities.id });
  const hint = { exerciseId: 'vectors-q1', activityId, text: 'A hint.' };
  await db.insert(hintEvents).values([
    { ...hint, userId: learnerId, level: 5, createdAt: new Date('2026-01-17T12:00:01Z') },
    { ...hint, userId: learnerId, level: 1, createdAt: new Date('2026-01-17T12:00:00Z') },
    { ...hint, userId: otherLearnerId, level: 5, createdAt: new Date('2026-01-19T12:00:00Z') },
  ]);
  return {
    store: drizzleLearnerStore(db),
    learnerId,
    otherLearnerId,
    activityId,
    async addOpenFlag(conceptId, targetPrereqId) {
      await db.insert(remediationFlags).values({ userId: learnerId, conceptId, targetPrereqId });
    },
    async resolveOpenFlag(id) {
      await db
        .update(remediationFlags)
        .set({ status: 'resolved' })
        .where(eq(remediationFlags.id, id));
    },
  };
});

test('the quiz store excludes suspended cards from implicit repetition reads and writes', async () => {
  const [{ id: learnerId }] = await db
    .insert(users)
    .values({ displayName: 'Suspended store test' })
    .returning();
  learners.push(learnerId);
  const dueAt = new Date('2026-01-14T12:00:00.000Z');
  const [{ id }] = await db
    .insert(reviewCards)
    .values({
      userId: learnerId,
      conceptId: 'vectors',
      dimension: 'math',
      fsrs: newReviewCard(dueAt),
      dueAt,
      suspendedAt: dueAt,
    })
    .returning({ id: reviewCards.id });
  const quizStore = drizzleLearnerStore(db, { activeReviewCardsOnly: true });
  const regularStore = drizzleLearnerStore(db);
  const nextDueAt = new Date('2026-01-15T12:00:00.000Z');
  expect(await quizStore.listReviewCards(learnerId, ['vectors'])).toEqual([]);
  expect(await regularStore.listReviewCards(learnerId, ['vectors'])).toHaveLength(1);
  expect(
    await quizStore.updateReviewCardIfDue(learnerId, id, dueAt, {
      fsrs: newReviewCard(nextDueAt),
      dueAt: nextDueAt,
    }),
  ).toBe(false);
  expect((await regularStore.getReviewCard(learnerId, 'vectors', 'math'))?.dueAt).toEqual(dueAt);
});

test('quiz history summary returns the latest eligible original and count for one learner', async () => {
  const [{ id }, other] = await db
    .insert(users)
    .values([{ displayName: 'Quiz history' }, { displayName: 'Other quiz history' }])
    .returning();
  learners.push(id, other.id);
  const store = drizzleLearnerStore(db);
  const day = new Date('2026-01-02T12:00Z');
  const earlier = new Date(day.getTime() - 1000);
  const run = {
    activityId: null,
    retakeOf: null,
    seed: 1,
    difficulty: 2,
    plannedMinutes: 10,
    startedAt: earlier,
    deadline: day,
    finalizedAt: day,
    score: 0.5,
    xpAwarded: 4,
  };
  const original = await store.insertTimedQuiz(id, run, []);
  await store.insertTimedQuiz(id, { ...run, seed: 2, score: 0.75 }, []);
  await store.insertTimedQuiz(id, { ...run, retakeOf: original.id, score: 0 }, []);
  await store.insertTimedQuiz(id, { ...run, finalizedAt: new Date(day.getTime() + 1) }, []);
  await store.insertTimedQuiz(other.id, run, []);
  expect(await store.finalizedQuizSummary?.(id, earlier)).toEqual({ count: 0, latest: undefined });
  expect(await store.finalizedQuizSummary?.(id, day)).toMatchObject({
    count: 2,
    latest: { score: 0.75, difficulty: 2, finalizedAt: day },
  });
});

test('XP summaries keep source detail for one learner date and streak credit on a net-negative day', async () => {
  const [{ id: learnerId }, { id: otherLearnerId }] = await db
    .insert(users)
    .values([{ displayName: 'XP summary' }, { displayName: 'Other XP summary' }])
    .returning();
  learners.push(learnerId, otherLearnerId);
  const store = drizzleLearnerStore(db);
  const yesterday = '2026-01-17';
  const today = '2026-01-18';
  for (const [owner, localDate, sourceKey, amount] of [
    [learnerId, yesterday, 'activity:passed', 4],
    [learnerId, yesterday, 'activity:penalty', -7],
    [learnerId, today, 'quiz:one', 10],
    [learnerId, today, 'activity:two', 2],
    [otherLearnerId, yesterday, 'activity:other', 100],
  ] as const) {
    await store.insertXpEventOnce(owner, {
      kind: 'activity',
      conceptId: null,
      earnedAt: new Date(localDate),
      localDate,
      sourceKey,
      amount,
      reason: amount < 0 ? 'rushed_answers' : null,
    });
  }
  expect(await store.listProgressXpDays?.(learnerId)).toEqual(
    expect.arrayContaining([
      { localDate: yesterday, amount: 4, hasPositiveXp: true },
      { localDate: today, amount: 12, hasPositiveXp: true },
    ]),
  );
  const rows = await store.listXpSummary(learnerId, today);
  expect(rows).toHaveLength(3);
  expect(rows).toEqual(
    expect.arrayContaining([
      { localDate: yesterday, sourceKey: null, amount: -3, hasPositiveXp: true },
      { localDate: today, sourceKey: 'quiz:one', amount: 10, hasPositiveXp: true },
      { localDate: today, sourceKey: 'activity:two', amount: 2, hasPositiveXp: true },
    ]),
  );
});

test.each([
  ['2026-03-08T08:00:00Z', '2026-03-09T07:00:00Z'],
  ['2026-11-01T07:00:00Z', '2026-11-02T08:00:00Z'],
])('selects the newest active session within the local day starting at %s', async (start, end) => {
  const [{ id }] = await db.insert(users).values({ displayName: 'Session date' }).returning();
  learners.push(id);
  const store = drizzleLearnerStore(db);
  const first = new Date(start);
  const next = new Date(end);
  await store.insertSession(id, sessionRow(new Date(first.getTime() - 1)));
  await store.insertSession(id, sessionRow(next));
  expect(await activeSessionForDate(store, id, first, 'America/Los_Angeles')).toBeUndefined();
  await store.insertSession(id, sessionRow(first));
  const latest = await store.insertSession(id, sessionRow(new Date(next.getTime() - 1)));
  expect(await activeSessionForDate(store, id, first, 'America/Los_Angeles')).toEqual(latest);
});

test('carrying activities requires ownership of both sessions', async () => {
  const [owner, other] = await db
    .insert(users)
    .values([{ displayName: 'Review owner' }, { displayName: 'Other learner' }])
    .returning();
  learners.push(owner.id, other.id);
  const store = drizzleLearnerStore(db);
  const from = await store.insertSession(owner.id, sessionRow(new Date()));
  const to = await store.insertSession(other.id, sessionRow(new Date()));
  const [activity] = await store.insertActivities(owner.id, from.id, [activityRow(0)]);
  for (const id of [owner.id, other.id]) {
    await expect(store.moveActivities(id, from.id, to.id, [activity.id])).rejects.toThrow();
  }
  expect(await store.listActivities(owner.id, { sessionIds: [from.id] })).toEqual([activity]);
  expect(await store.listActivities(other.id, { sessionIds: [to.id] })).toEqual([]);
});
