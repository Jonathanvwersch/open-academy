import { expect, it } from 'vitest';
import type { Attempt } from '../store/core-store.js';
import { activityRow, sessionRow } from '../store/learner-store.contract.js';
import { memoryStore } from '../store/memory-store.js';
import { updateActivityAndAdvance } from './activity-advance.js';

const learnerId = 'learner';
const now = new Date('2026-01-17T12:00:00Z');

function attemptRow(
  id: string,
  activityId: string,
  exerciseId: string,
  correct: number,
  durationMs: number | null,
  attemptNo = 1,
): Attempt {
  return {
    id,
    sessionId: 'session',
    activityId,
    exerciseId,
    exerciseVersion: '1',
    conceptId: 'vectors',
    dimension: 'math',
    mode: 'practice',
    answer: {},
    correct,
    credit: correct,
    hintsUsed: 0,
    attemptNo,
    gradedBy: 'deterministic',
    feedback: {},
    mistakeCategory: null,
    durationMs,
    createdAt: now,
  };
}

async function createActivity(
  kind: 'practice' | 'review' | 'learn' | 'lab' | 'mixed_quiz' | 'paper',
  exerciseIds = ['vectors-q1', 'vectors-q2'],
) {
  const store = memoryStore();
  const session = await store.insertSession(learnerId, sessionRow(now));
  const [activity] = await store.insertActivities(learnerId, session.id, [
    activityRow(0, {
      kind,
      exerciseIds,
      plannedMinutes: 20,
      status: 'in_progress',
    }),
  ]);
  return { store, activity };
}

it('scores each question from its first answer', async () => {
  const { store, activity } = await createActivity('practice');
  await store.insertAttempt(
    learnerId,
    attemptRow('q1-first', activity.id, 'vectors-q1', 0, 5_000, 1),
  );
  await store.insertAttempt(
    learnerId,
    attemptRow('q1-retry', activity.id, 'vectors-q1', 1, 5_000, 2),
  );
  await store.insertAttempt(
    learnerId,
    attemptRow('q2-first', activity.id, 'vectors-q2', 1, 5_000, 1),
  );

  await updateActivityAndAdvance(store, {
    activityId: activity.id,
    completed: true,
    now,
    userId: learnerId,
    timeZone: 'UTC',
  });

  expect(await store.listXpEvents(learnerId, {})).toMatchObject([
    { sourceKey: `activity:${activity.id}`, amount: 5, reason: null },
  ]);
});

it('scores only current exercise IDs after a review replaces a question', async () => {
  const { store, activity } = await createActivity('review');
  await store.insertAttempt(
    learnerId,
    attemptRow('removed-first', activity.id, 'vectors-q1', 0, 5_000),
  );
  await store.insertAttempt(
    learnerId,
    attemptRow('current-first', activity.id, 'vectors-q2', 1, 5_000),
  );
  await store.patchActivities(learnerId, { ids: [activity.id] }, { exerciseIds: ['vectors-q2'] });

  await updateActivityAndAdvance(store, {
    activityId: activity.id,
    completed: true,
    now,
    userId: learnerId,
    timeZone: 'UTC',
  });

  expect(await store.listXpEvents(learnerId, {})).toMatchObject([
    { sourceKey: `activity:${activity.id}`, amount: 25, reason: 'perfect_bonus' },
  ]);
});

it('scores all first answers when review recovery replaces every answered exercise', async () => {
  const { store, activity } = await createActivity('review');
  await store.insertAttempt(
    learnerId,
    attemptRow('replaced-first', activity.id, 'vectors-q1', 1, 5_000),
  );
  await store.insertAttempt(
    learnerId,
    attemptRow('replaced-second', activity.id, 'vectors-q2', 1, 5_000),
  );
  await store.patchActivities(
    learnerId,
    { ids: [activity.id] },
    { exerciseIds: ['replacement-one', 'replacement-two'] },
  );

  await updateActivityAndAdvance(store, {
    activityId: activity.id,
    completed: true,
    now,
    userId: learnerId,
    timeZone: 'UTC',
  });

  expect(await store.listXpEvents(learnerId, {})).toMatchObject([
    { sourceKey: `activity:${activity.id}`, amount: 25, reason: 'perfect_bonus' },
  ]);
});

it('still counts rushed answers to replaced review questions', async () => {
  const exerciseIds = ['old-1', 'old-2', 'old-3', 'current'];
  const { store, activity } = await createActivity('review', exerciseIds);
  for (const [index, exerciseId] of exerciseIds.entries()) {
    await store.insertAttempt(
      learnerId,
      attemptRow(
        `recovered-${exerciseId}`,
        activity.id,
        exerciseId,
        index === 3 ? 1 : 0,
        index === 3 ? 5_000 : 3_000,
      ),
    );
  }
  await store.patchActivities(learnerId, { ids: [activity.id] }, { exerciseIds: ['current'] });

  await updateActivityAndAdvance(store, {
    activityId: activity.id,
    completed: true,
    now,
    userId: learnerId,
    timeZone: 'UTC',
  });

  expect(await store.listXpEvents(learnerId, {})).toMatchObject([
    { sourceKey: `activity:${activity.id}`, amount: -10, reason: 'rushed_answers' },
  ]);
});

it('applies a stronger penalty after an earlier penalty on the local day', async () => {
  const { store, activity: first } = await createActivity('practice', ['q1', 'q2', 'q3', 'q4']);
  const [second] = await store.insertActivities(learnerId, first.sessionId, [
    activityRow(1, {
      kind: 'practice',
      exerciseIds: ['q5', 'q6', 'q7', 'q8'],
      plannedMinutes: 20,
      status: 'in_progress',
    }),
  ]);

  for (const [activity, ids] of [
    [first, ['q1', 'q2', 'q3', 'q4']],
    [second, ['q5', 'q6', 'q7', 'q8']],
  ] as const) {
    for (const [index, exerciseId] of ids.entries()) {
      await store.insertAttempt(
        learnerId,
        attemptRow(
          `${activity.id}-${exerciseId}`,
          activity.id,
          exerciseId,
          index === 3 ? 1 : 0,
          index === 3 ? 4_000 : 3_000,
        ),
      );
    }
    await updateActivityAndAdvance(store, {
      activityId: activity.id,
      completed: true,
      now,
      userId: learnerId,
      timeZone: 'UTC',
    });
  }

  expect(await store.listXpEvents(learnerId, { localDate: '2026-01-17' })).toMatchObject([
    { sourceKey: `activity:${first.id}`, amount: -10, reason: 'rushed_answers' },
    { sourceKey: `activity:${second.id}`, amount: -20, reason: 'rushed_answers' },
  ]);
});

it.each(['learn', 'mixed_quiz', 'paper'] as const)(
  'awards XP to %s activities when they have attempts',
  async (kind) => {
    const { store, activity } = await createActivity(kind, ['vectors-q1']);
    await store.insertAttempt(
      learnerId,
      attemptRow(`${activity.id}-q1`, activity.id, 'vectors-q1', 1, 1_000),
    );
    await updateActivityAndAdvance(store, {
      activityId: activity.id,
      completed: true,
      now,
      userId: learnerId,
      timeZone: 'UTC',
    });
    expect(await store.listXpEvents(learnerId, {})).toMatchObject([
      { sourceKey: `activity:${activity.id}`, amount: 25, reason: 'perfect_bonus' },
    ]);
  },
);

it('does not award activity XP for lab activities', async () => {
  const { store, activity } = await createActivity('lab', ['vectors-q1']);
  await store.insertAttempt(
    learnerId,
    attemptRow(`${activity.id}-q1`, activity.id, 'vectors-q1', 1, 1_000),
  );
  await updateActivityAndAdvance(store, {
    activityId: activity.id,
    completed: true,
    now,
    userId: learnerId,
    timeZone: 'UTC',
  });
  expect(await store.listXpEvents(learnerId, {})).toEqual([]);
});

it('keeps lesson-step XP separate for knowledge-point activities', async () => {
  const { store, activity } = await createActivity('learn', ['vectors-q1']);
  await store.insertAttempt(
    learnerId,
    attemptRow(`${activity.id}-q1`, activity.id, 'vectors-q1', 1, 5_000),
  );
  await updateActivityAndAdvance(store, {
    activityId: activity.id,
    completed: true,
    now,
    userId: learnerId,
    timeZone: 'UTC',
    knowledgePointActivity: true,
  });
  expect(await store.listXpEvents(learnerId, {})).toEqual([]);
});
