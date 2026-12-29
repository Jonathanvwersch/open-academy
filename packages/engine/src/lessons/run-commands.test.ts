import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { loadContentFromDirectory } from '../course/load.js';
import { loadAuthoredContentFixture } from '../course/tests/authored-content.js';
import { applyMastery } from '../memory/mastery-service.js';
import { memoryStore } from '../store/memory-store.js';
import { canStartLesson } from './first-question.js';
import { answerLessonProblem, startLessonRun } from './run-commands.js';
import { readLessonState } from './run-state.js';
import type { LessonCommand } from './run-types.js';

const content = loadContentFromDirectory(
  fileURLToPath(new URL('../../../../tests/fixtures/content', import.meta.url)),
);

async function fixture() {
  const store = memoryStore();
  const index = await content;
  const conceptId = 'supervised-learning';
  const lesson = index.lessonsByConcept.get(conceptId);
  if (!lesson) throw new Error('Missing lesson fixture');
  const command: LessonCommand = {
    userId: 'learner',
    conceptId,
    timeZone: 'UTC',
    resolved: { index, lesson },
  };
  let now = new Date('2026-01-01T15:00:00Z');
  let id = 0;
  const runtime = {
    now: () => now,
    random: () => 0.5,
    newId: () => `test-${++id}`,
    enableFsrsFuzz: false,
  };
  return {
    store,
    command,
    runtime,
    setNow: (value: Date) => {
      now = value;
    },
  };
}

test('start resumes the same pending problem, then recovery replaces it without awarding credit', async () => {
  const { store, command, runtime } = await fixture();
  const result = await startLessonRun(store, runtime, command);
  if (result.kind !== 'ready') throw new Error('Lesson did not start');
  const { userId, resolved } = command;
  const { run } = result;
  const [problem] = await store.listLessonProblems(userId, run.id);
  expect(problem).toBeDefined();
  await startLessonRun(store, runtime, command);
  expect(await store.listLessonProblems(userId, run.id)).toEqual([problem]);
  await store.patchLessonProblem(userId, run.id, problem.id, { exerciseId: 'removed-exercise' });
  const snapshot = await readLessonState(
    store,
    userId,
    run,
    resolved.lesson,
    resolved.index,
    runtime,
  );
  expect(snapshot?.derived.pending?.id).not.toBe(problem.id);
  expect(snapshot?.derived.pending?.exerciseId).toBe(problem.exerciseId);
  expect(snapshot?.xpEarned).toBe(0);
  expect(await store.listAttempts(userId, {})).toEqual([]);
});

test('three misses halt the lesson and retry starts a fresh round on the next local day', async () => {
  const { store, command, runtime, setNow } = await fixture();
  const { userId, conceptId, resolved } = command;
  for (let miss = 0; miss < 3; miss++) {
    const result = await startLessonRun(store, runtime, command);
    if (result.kind !== 'ready') throw new Error('Lesson did not start');
    const snapshot = await readLessonState(
      store,
      userId,
      result.run,
      resolved.lesson,
      resolved.index,
      runtime,
    );
    const problem = snapshot?.derived.pending;
    if (!problem) throw new Error('No pending problem');
    const input = { ...command, problemId: problem.id, answer: 'wrong' };
    const host = {
      applyMastery,
      grade: async () =>
        ({
          status: 'graded',
          correct: 0,
          credit: 0,
          feedback: 'Try again',
          graded_by: 'deterministic',
        }) as const,
      hasTutorReply: async () => false,
    };
    expect((await answerLessonProblem(store, runtime, input, host)).kind).toBe('answered');
    expect((await answerLessonProblem(store, runtime, input, host)).kind).toBe('conflict');
  }
  expect(await store.getLessonRun(userId, { conceptId })).toMatchObject({
    status: 'needs_retry',
    attempt: 1,
    haltCount: 1,
    retryAfter: new Date('2026-01-02T00:00:00Z'),
  });
  expect(await store.listAttempts(userId, {})).toHaveLength(3);
  setNow(new Date('2026-01-02T00:00:00Z'));
  expect(await startLessonRun(store, runtime, command)).toMatchObject({
    kind: 'ready',
    run: { attempt: 2, status: 'in_progress' },
  });
});

test('a procedural step resumes its application after tutor help and passes on an independent answer', async () => {
  const { store, command, runtime } = await fixture();
  const index = await loadAuthoredContentFixture();
  const lesson = index.lessonsByConcept.get('gradient-descent');
  if (!lesson?.knowledge_points?.[0]) throw new Error('Missing procedural lesson');
  const input = { ...command, conceptId: lesson.concept, resolved: { index, lesson } };
  const start = await startLessonRun(store, runtime, input);
  if (start.kind !== 'ready') throw new Error('Expected a started lesson');
  const snapshot = () => readLessonState(store, input.userId, start.run, lesson, index, runtime);
  async function answer(helped: boolean) {
    await startLessonRun(store, runtime, input);
    const pending = (await snapshot())?.derived.pending;
    if (!pending) throw new Error('Missing question');
    const response = await answerLessonProblem(
      store,
      runtime,
      { ...input, problemId: pending.id, answer: 'test' },
      {
        applyMastery,
        grade: async () => ({
          status: 'graded',
          correct: 1,
          credit: 1,
          feedback: 'Correct.',
          graded_by: 'deterministic',
        }),
        hasTutorReply: async () => helped,
      },
    );
    expect(response.kind).toBe('answered');
    return pending;
  }
  expect((await answer(false)).applicationCheck).toBe(false);
  const first = await answer(true);
  expect(first.applicationCheck).toBe(true);
  expect(index.exercisesById.get(first.exerciseId)?.type).not.toBe('mc');
  expect((await snapshot())?.derived.points[0]).toMatchObject({ streak: 1, status: 'active' });
  const next = await answer(false);
  expect(next.applicationCheck).toBe(true);
  expect(next.id).not.toBe(first.id);
  expect((await snapshot())?.derived.points[0]).toMatchObject({ streak: 2, status: 'passed' });
});

test('starter eligibility reads the pending problem without repairing a held or stale check', async () => {
  const { store, command, runtime } = await fixture();
  const result = await startLessonRun(store, runtime, command);
  if (result.kind !== 'ready') throw new Error('Lesson did not start');
  const { userId, conceptId, resolved } = command;
  const { run } = result;
  const [problem] = await store.listLessonProblems(userId, run.id);
  const eligible = () =>
    canStartLesson(store, userId, resolved.index, conceptId, problem.exerciseId);
  expect(await eligible()).toBe(true);
  for (const patch of [
    { mcpSubmissionHeld: true },
    { mcpSubmissionHeld: false, exerciseId: 'stale' },
  ]) {
    await store.patchLessonProblem(userId, run.id, problem.id, patch);
    expect(await eligible()).toBe(false);
    expect(await store.listLessonProblems(userId, run.id)).toEqual([{ ...problem, ...patch }]);
  }
});
