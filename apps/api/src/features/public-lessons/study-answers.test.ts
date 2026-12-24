import type { EngineLearner } from '@open-academy/engine';
import { expect, test, vi } from 'vitest';
import { answer, submit } from './study-answers.js';

test('a placement unknown goes to the engine without an attempted answer', async () => {
  const placementAnswer = vi.fn().mockResolvedValue({ status: 200, body: { complete: true } });
  const learner = { placementAnswer } as unknown as EngineLearner;
  const target = { kind: 'placement', placementId: 'run', exerciseId: 'question' } as const;
  await submit(learner, target, answer.parse({ dontKnow: true }));
  expect(placementAnswer).toHaveBeenCalledExactlyOnceWith({
    placementId: 'run',
    body: { exerciseId: 'question', dontKnow: true },
  });
  expect(answer.safeParse({ dontKnow: false }).success).toBe(false);
  expect(answer.safeParse({ dontKnow: true, text: 'a guess' }).success).toBe(false);
});

test('unknowns are rejected before dispatch to any other grading operation', async () => {
  const lesson = { activityId: 'activity', conceptId: 'topic' };
  const practice = {
    activityId: 'activity',
    exerciseId: 'question',
    sessionId: 'session',
    expectedAttempt: 1,
  };
  for (const target of [
    { kind: 'lesson', ...lesson, problemId: 'problem' },
    { kind: 'lesson_quiz', ...lesson, itemId: 'item' },
    { kind: 'exercise', ...practice, mode: 'practice' },
    { kind: 'explain_it', ...practice },
    { kind: 'timed_quiz', quizId: 'quiz', questionId: 'question', position: 0 },
  ] as const) {
    expect(await submit({} as EngineLearner, target, { dontKnow: true })).toEqual({
      status: 400,
      body: { error: 'Use dontKnow only for placement questions.' },
    });
  }
});
