import { fileURLToPath } from 'node:url';
import { expect, it, vi } from 'vitest';
import { activityRow, sessionRow } from '../store/learner-store.contract.js';
import { memoryStore } from '../store/memory-store.js';
import { getLearnHome } from './learn-home.js';
import { loadContentFromDirectory } from './load.js';

it('projects Done today from original timed quiz XP in memory, without counting a retake', async () => {
  const content = await loadContentFromDirectory(
    fileURLToPath(new URL('../../../../tests/fixtures/content', import.meta.url)),
  );
  const now = new Date('2026-01-17T12:00:00Z');
  const userId = 'learner';
  const store = memoryStore({
    settings: new Map([
      [
        userId,
        {
          activeCourseId: null,
          studySetInitializedAt: now,
          startDate: '2026-01-17',
          timeZone: 'UTC',
          prefs: {},
        },
      ],
    ]),
  });
  const session = await store.insertSession(userId, sessionRow(now));
  const [activity] = await store.insertActivities(userId, session.id, [
    activityRow(0, {
      kind: 'mixed_quiz',
      conceptId: null,
      exerciseIds: [],
      status: 'completed',
      completedAt: now,
    }),
  ]);
  const quiz = {
    activityId: activity.id,
    retakeOf: null,
    seed: 1,
    difficulty: 2,
    plannedMinutes: 10,
    startedAt: now,
    deadline: now,
    finalizedAt: now,
    score: 0.75,
    xpAwarded: 8,
  };
  const original = await store.insertTimedQuiz(userId, quiz, []);
  const retake = await store.insertTimedQuiz(userId, { ...quiz, retakeOf: original.id }, []);
  for (const [id, amount] of [
    [original.id, 8],
    [retake.id, 5],
  ] as const) {
    await store.insertXpEventOnce(userId, {
      kind: 'mixed_quiz',
      sourceKey: `mixed-quiz:${id}`,
      conceptId: null,
      amount,
      earnedAt: now,
      localDate: '2026-01-17',
    });
  }
  // Yesterday contained a positive award even though its net XP was negative.
  for (const amount of [4, -7]) {
    await store.insertXpEventOnce(userId, {
      kind: 'activity',
      sourceKey: `activity:yesterday-${amount}`,
      conceptId: null,
      amount,
      earnedAt: new Date('2026-01-16T12:00:00Z'),
      localDate: '2026-01-16',
    });
  }
  const home = await getLearnHome(store, {
    userId,
    content,
    timeZone: 'UTC',
    now: () => now,
    reopenCompletedCourses: async () => {},
  });
  expect(home.doneToday).toEqual([
    {
      activityId: activity.id,
      label: 'Quiz',
      title: 'Timed quiz',
      xp: 8,
      completedAt: now.toISOString(),
    },
  ]);
  expect(home.xp).toMatchObject({ today: 13, total: 10 });
  expect(home.xp.week.find((day) => day.date === '2026-01-16')?.xp).toBe(-3);
  expect(home.streak.current).toBe(2);
});

it('reads lesson problems only for the lesson shown in an active session', async () => {
  const content = await loadContentFromDirectory(
    fileURLToPath(new URL('../../../../tests/fixtures/content', import.meta.url)),
  );
  const now = new Date('2026-01-17T12:00:00Z');
  const store = memoryStore();
  const userId = 'learner';
  const addRun = (conceptId: string) =>
    store.insertLessonRunIfAbsent(userId, {
      conceptId,
      status: 'in_progress',
      attempt: 1,
      startedAt: now,
      updatedAt: now,
      completedAt: null,
      quizPassedAt: null,
      haltedAt: null,
      retryAfter: null,
      haltedPointIndex: null,
      haltCount: 0,
    });
  const visible = await addRun('vectors');
  await addRun('derivatives');
  const session = await store.insertSession(userId, sessionRow(now));
  await store.insertActivities(userId, session.id, [
    activityRow(0, { conceptId: 'vectors', exerciseIds: [] }),
  ]);
  const read = vi.spyOn(store, 'listCourseLessonProblems');
  const home = await getLearnHome(store, {
    userId,
    content,
    timeZone: 'UTC',
    now: () => now,
    reopenCompletedCourses: async () => {},
  });
  expect(home.tasks).toMatchObject([{ conceptId: 'vectors' }]);
  expect(read.mock.calls).toEqual([[userId, [visible?.id]]]);
});

it('shows the resumable mixed review first and keeps the remaining plan in order', async () => {
  const content = await loadContentFromDirectory(
    fileURLToPath(new URL('../../../../tests/fixtures/content', import.meta.url)),
  );
  const now = new Date('2026-01-17T12:00:00Z');
  const store = memoryStore();
  const userId = 'learner';
  const session = await store.insertSession(userId, sessionRow(now));
  const [quiz, plannedReview, current] = await store.insertActivities(userId, session.id, [
    activityRow(0, { kind: 'mixed_quiz', conceptId: null, exerciseIds: [] }),
    activityRow(1, { kind: 'review', exerciseIds: ['vectors-fixture-1-basics'] }),
    activityRow(2, {
      kind: 'review',
      conceptId: null,
      status: 'in_progress',
      exerciseIds: ['vectors-fixture-1-basics', 'derivatives-fixture-1-basics'],
    }),
  ]);
  const home = await getLearnHome(store, {
    userId,
    content,
    timeZone: 'UTC',
    now: () => now,
    reopenCompletedCourses: async () => {},
  });
  expect(home.activeSessionId).toBe(session.id);
  expect(home.tasks.map((task) => task.id)).toEqual([current.id, quiz.id, plannedReview.id]);
  expect(home.tasks.filter((task) => task.inProgress)).toMatchObject([
    { id: current.id, title: 'Mixed review' },
  ]);
});
