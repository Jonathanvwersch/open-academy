import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { loadContentFromDirectory } from '../course/load.js';
import { activityRow, sessionRow } from '../store/learner-store.contract.js';
import { memoryStore } from '../store/memory-store.js';
import { createEngine } from './create-engine.js';

const content = loadContentFromDirectory(
  fileURLToPath(new URL('../../../../tests/fixtures/content', import.meta.url)),
);

test.each([0, 1] as const)('feedback waits for final grade %i', async (finalGrade) => {
  const index = await content;
  const exercise = index.exercisesById.get('sl-check-target');
  if (exercise?.type !== 'mc' || !exercise.solution) throw new Error('Missing practice fixture');
  // Courses built from private lessons repeat the solution on each option.
  const solution = exercise.solution;
  const exercisesById = new Map(index.exercisesById);
  exercisesById.set(exercise.id, {
    ...exercise,
    options: exercise.options.map((option) => ({ ...option, feedback: solution })),
  });
  const learnerId = 'attempt-outcome-learner';
  const now = new Date('2026-01-17T12:00:00Z');
  const store = memoryStore();
  const session = await store.insertSession(learnerId, sessionRow(now));
  const [activity] = await store.insertActivities(learnerId, session.id, [
    activityRow(0, {
      kind: 'practice',
      status: 'in_progress',
      exerciseIds: [exercise.id],
    }),
  ]);
  if (!activity) throw new Error('Activity did not insert');
  const learner = createEngine({
    content: async () => ({ ...index, exercisesById }),
    store,
  }).learner({
    id: learnerId,
    timeZone: 'UTC',
    now: () => now,
    random: () => 0.5,
  });
  const answer = (option: string) =>
    learner.exerciseAttempt({
      body: { exerciseId: exercise.id, activityId: activity.id, answer: option, mode: 'practice' },
    });
  const first = await answer('b');
  expect(first).toMatchObject({ body: { correct: 0, retryAllowed: true } });
  expect(JSON.stringify(first)).not.toContain(solution);
  const resumed = await learner.session({ sessionId: session.id });
  expect(resumed).toMatchObject({
    body: { activities: [{ lastAttempt: { retryAllowed: true } }] },
  });
  expect(JSON.stringify(resumed)).not.toContain(solution);
  expect(await answer(finalGrade ? 'a' : 'b')).toMatchObject({
    body: { correct: finalGrade, retryAllowed: false, feedback: solution, solution },
  });
});
