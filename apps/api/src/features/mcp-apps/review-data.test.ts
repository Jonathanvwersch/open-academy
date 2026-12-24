import { expect, test } from 'vitest';
import { submission } from './widgets/exercise.js';
import { classify, gradedReview } from './widgets/review-data.js';

const ref = { sessionId: 'session', activityId: 'activity' };
const target = {
  ...ref,
  kind: 'exercise',
  mode: 'review',
  exerciseId: 'current',
  expectedAttempt: 1,
};
const question = {
  id: 'current',
  type: 'mc',
  prompt: 'Pick: $x$ — <tag>',
  code: 'if x:\n    return "a — b"',
  options: [{ label: 'A', text: 'Value: 1', id: 'one' }],
};
const turn = { ...ref, stage: 'question', kind: 'review', next: 'submit_answer', question, target };
const receipt = {
  outcome: 'correct',
  feedback: 'Yes: 1 — exactly',
  solution: 'Answer: $1$ — <tag>',
};

test('submits the confirmed review target and option ids without changing authored content', () => {
  const activity = classify({ ...turn, upNext: { target: { ...target, exerciseId: 'later' } } });
  expect(activity.type).toBe('review');
  if (activity.type !== 'review') throw new Error();
  const current = activity.turn;
  expect(current.question).toEqual(question);
  const ids = current.question.options?.map((option) => option.id) ?? [];
  expect(submission(current.target, current.question, ids, '')).toEqual({
    name: 'submit_answer',
    arguments: { target, answer: 'one' },
  });
  expect(submission(target, { ...question, multi: true }, ids, '').arguments.answer).toEqual([
    'one',
  ]);
});

test('continues from the saved turn or refreshed retry target and never from a preview', () => {
  expect(gradedReview({ ...receipt, ...turn })).toEqual({ ...receipt, nextReview: turn });
  const retry = { ...target, expectedAttempt: 2 };
  expect(
    gradedReview({ ...turn, target: retry, outcome: 'incorrect', retryAllowed: true }),
  ).toMatchObject({ retryAllowed: true, nextReview: { target: retry } });
  expect(
    gradedReview({ ...receipt, upNext: turn, next: 'next_activity' }).nextReview,
  ).toBeUndefined();
});

test.each([
  'read',
  'lesson_walkthrough',
  'lesson_quiz_ready',
  'lesson_quiz',
  'course_complete',
  'session_complete',
  'timed_quiz',
  'other',
])('hands %s to chat', (stage) => {
  expect(classify({ stage, title: 'Time: 10 — UTC' })).toEqual({
    type: 'chat',
    stage,
    title: 'Time: 10 — UTC',
  });
});
test('does not grade multistep questions or mismatched targets as reviews', () => {
  for (const data of [
    { ...turn, kind: 'multistep' },
    { ...turn, activityId: 'other' },
    { ...turn, target: undefined },
    { ...turn, target: { ...target, exerciseId: 'later' } },
  ])
    expect(classify(data).type).toBe('chat');
});
