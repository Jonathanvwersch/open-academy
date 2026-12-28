import { expect, test } from 'vitest';
import { submission } from './widgets/exercise.js';
import { stageLabel, ui } from './widgets/exercise-copy.js';
import { payload } from './widgets/payload.js';
import { classify, gradedReview, reviewDisplay, reviewFeedback } from './widgets/review-data.js';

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

test.each([
  [{ outcome: 'correct' }, false, 'correct', 'Five'],
  [{ outcome: 'incorrect' }, false, 'incorrect', 'Five'],
  [{ outcome: 'incorrect', retryAllowed: true }, false, 'incorrect', undefined],
  [{ outcome: 'correct' }, true, 'review', 'Five'],
  [{ outcome: 'correct', dontRemember: true }, false, 'review', 'Five'],
  [{ outcome: 'correct', assisted: true }, false, 'correct', 'Five'],
  [{ outcome: 'incorrect', assisted: true }, false, 'incorrect', 'Five'],
  [{ correct: 1, assisted: true }, false, 'correct', 'Five'],
  [{ correct: 0, assisted: true }, false, 'incorrect', 'Five'],
  [{ assisted: true }, false, 'incorrect', 'Five'],
  [{ assisted: true, dontRemember: true }, false, 'review', 'Five'],
] as const)('receipt fallback for %j with forgot=%s', (data, forgot, outcome, explanation) => {
  const grade = gradedReview({ ...data, exemplar: 'Five' });
  if (!grade) throw new Error('Missing grade');
  expect(reviewDisplay(grade, forgot)).toEqual({ outcome, explanation });
});

test.each([
  [{ solution: 'Count three steps.', feedback: 'Try counting.' }, 'Count three steps.'],
  [{ solution: 'Five', explanation: 'Two plus three is five.' }, 'Two plus three is five.'],
  [{ feedback: 'Missed a key idea.\nCount again.\nINCORRECT.' }, 'Count again.'],
  [{ feedback: 'Correct. Covered every key idea.' }, 'Five'],
  [{ feedback: 'Marked for review.' }, 'Five'],
  [{ retryAllowed: true, feedback: 'Incorrect. Try counting.' }, 'Try counting.'],
] as const)('chooses one substantive explanation for %j', (data, explanation) => {
  const grade = gradedReview({ outcome: 'incorrect', correctAnswer: 'Five', ...data });
  if (!grade) throw new Error('Missing grade');
  expect(reviewDisplay(grade).explanation).toBe(explanation);
});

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
  expect(
    gradedReview({ ...receipt, ...turn, reviewTitle: 'Vectors', title: 'Addition' }),
  ).toMatchObject({
    reviewTitle: 'Vectors',
    nextReview: { title: 'Addition' },
  });
  const retry = { ...target, expectedAttempt: 2 };
  expect(
    gradedReview({ ...turn, target: retry, outcome: 'incorrect', retryAllowed: true }),
  ).toMatchObject({ retryAllowed: true, nextReview: { target: retry } });
  expect(
    gradedReview({ ...receipt, upNext: turn, next: 'get_next_activity' })?.nextReview,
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

test('ungraded results allow recovery and preserve feedback', () => {
  for (const data of [
    undefined,
    null,
    {},
    turn,
    { outcome: 'unknown' },
    { feedback: receipt.feedback },
  ]) {
    expect(gradedReview(data)).toBeUndefined();
  }
  expect(reviewFeedback({ feedback: receipt.feedback })).toBe(receipt.feedback);
  expect(reviewFeedback(undefined)).toBeUndefined();
  expect(reviewFeedback(undefined, [{ text: JSON.stringify(receipt) }])).toBe(receipt.feedback);
  expect(reviewFeedback(undefined, [{ text: 'not JSON' }])).toBeUndefined();
  expect(gradedReview({ ...receipt, stage: 42 })).toEqual({ ...receipt, nextReview: undefined });
});

test('labels known activities and hides unknown stage names', () => {
  expect(stageLabel('lesson_quiz_ready')).toBe('Lesson quiz ready');
  expect(stageLabel('course_complete')).toBe('Course complete');
  expect(stageLabel('read')).toBe('Lesson reading');
  expect(stageLabel('internal_step')).toBe(ui.activity);
  expect(stageLabel()).toBe(ui.activity);
});

test('reads text-only receipts with empty feedback and isolates the next target', () => {
  const data = {
    ...turn,
    outcome: 'incorrect',
    saved: true,
    hasSolution: true,
    feedback: '',
    correctAnswer: null,
    solution: receipt.solution,
    answerOptions: { correct: ['one'] },
  };
  for (const value of [data, { data }]) {
    const content = [{ type: 'text', text: JSON.stringify(value) }];
    expect(gradedReview(payload({ content }))).toMatchObject({
      outcome: 'incorrect',
      solution: receipt.solution,
      nextReview: turn,
    });
    expect(reviewFeedback(undefined, content)).toBeUndefined();
    expect(payload({ structuredContent: { data: receipt }, content })).toEqual(receipt);
  }
  for (const text of ['<script>', 'null', '[]', '"text"', '{"data":false}']) {
    expect(payload({ content: [{ text }] })).toBeUndefined();
  }
});

test.each([false, true])(
  'exact review shows the answer and explanation after a miss with forgot=%s',
  (forgot) => {
    const grade = gradedReview({
      graded_by: 'exact',
      outcome: 'incorrect',
      correctAnswer: 'hello',
      explanation: 'A daytime greeting.',
      feedback: 'hello\nA daytime greeting.',
      dontRemember: forgot,
    });
    if (!grade) throw new Error('Missing grade');
    expect(reviewDisplay(grade).explanation).toBe('hello\nA daytime greeting.');
  },
);
