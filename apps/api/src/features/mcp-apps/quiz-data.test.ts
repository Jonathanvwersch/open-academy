import { expect, test } from 'vitest';
import { copy } from './widgets/quiz-copy.js';
import { answerFor, quizData } from './widgets/quiz-data.js';

const lesson = { conceptId: 'algebra', activityId: 'activity' };
const target = { ...lesson, kind: 'lesson_quiz', itemId: 'current' };
const question = { type: 'mc', prompt: 'Pick', options: [{ id: 'blue', label: 'A', text: 'Sky' }] };
const turn = {
  ...lesson,
  stage: 'lesson_quiz',
  next: 'submit_answer',
  questionNumber: 1,
  totalQuestions: 2,
  question,
  target,
  upNext: { target: { ...target, itemId: 'later' } },
};

test('uses only the confirmed lesson quiz target and rejects invalid turns', () => {
  expect(quizData.parse(turn)).toMatchObject({ target, question });
  for (const invalid of [
    null,
    {},
    { ...turn, target: undefined },
    { ...turn, activityId: 'other' },
    { ...turn, target: { ...target, kind: 'timed_quiz' } },
  ]) {
    expect(quizData.safeParse(invalid).success).toBe(false);
  }
  expect(
    quizData.parse({ ...lesson, stage: 'lesson_quiz_finished', next: 'finish_lesson_quiz' }).stage,
  ).toBe('lesson_quiz_finished');
  const last = { passed: true, score: 1, correctCount: 2, total: 2, attemptId: 'attempt' };
  expect(
    quizData.parse({ run: { quiz: { last } }, nextLesson: { title: 'Geometry' } }),
  ).toMatchObject({
    stage: 'summary',
    nextLesson: { title: 'Geometry' },
  });
});

test('formats selections, numbers and written answers for submit_answer', () => {
  expect(answerFor(question, ['blue'], '')).toBe('blue');
  expect(answerFor({ ...question, multi: true }, ['blue', 'green'], '')).toEqual(['blue', 'green']);
  expect(answerFor({ ...question, type: 'numeric' }, [], '-1.5')).toBe(-1.5);
  expect(answerFor({ ...question, type: 'text' }, [], '  blue ')).toBe('blue');
  expect(answerFor({ ...question, type: 'explain' }, ['idea'], 'Because')).toEqual({
    text: 'Because',
    metCriteria: ['idea'],
  });
  expect(copy('Example: x — y')).not.toMatch(/[:—]/);
});
