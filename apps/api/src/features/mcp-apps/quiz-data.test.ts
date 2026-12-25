import { emptyAnswerMessage } from '@open-academy/engine/api';
import { expect, test } from 'vitest';
import { answerFor } from './widgets/exercise.js';
import { quizData } from './widgets/quiz-data.js';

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
  const finished = { ...lesson, stage: 'lesson_quiz_finished' };
  for (const next of ['finish_quiz', 'finish_lesson_quiz']) {
    const parsed = quizData.parse({ ...finished, next });
    if (parsed.stage !== 'lesson_quiz_finished') throw new Error('Expected a grading handoff');
    expect(parsed.finishCall).toEqual({
      name: next,
      arguments: next === 'finish_quiz' ? { quiz: { kind: 'lesson', ...lesson } } : lesson,
    });
  }
  expect(quizData.safeParse({ ...finished, next: 'finish_timed_quiz' }).success).toBe(false);
  const last = { passed: true, score: 1, correctCount: 2, total: 2, attemptId: 'attempt' };
  expect(
    quizData.parse({
      run: { quiz: { last } },
      activityCompleted: false,
      nextLesson: { title: 'Geometry' },
    }),
  ).toMatchObject({
    nextLesson: undefined,
    nextStep: expect.stringContaining('Resume the original lesson'),
  });
  expect(
    quizData.parse({
      run: { quiz: { last } },
      activityCompleted: true,
      nextLesson: { title: 'Geometry' },
    }),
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
});

test('keeps negative numbers, fractions and expressions available to the grader', () => {
  const numeric = { ...question, type: 'numeric' };
  expect(answerFor(numeric, [], '-9')).toBe(-9);
  expect(answerFor(numeric, [], '1/2')).toBe('1/2');
  expect(answerFor(numeric, [], 'sqrt(2)')).toBe('sqrt(2)');
});

test('explanations can be submitted without checking criteria', () => {
  for (const rubric of [[], [{ id: 'idea', criterion: 'Explain why' }]]) {
    const answer = answerFor({ type: 'explain', prompt: 'Why?', rubric }, [], 'Because');
    expect(answer).toEqual({ text: 'Because', metCriteria: [] });
    expect(emptyAnswerMessage('explain', answer)).toBeNull();
  }
});

test('timed quizzes stay in chat even when ready to grade', () => {
  const quiz = { deadline: '2026-01-08T12:05:00Z', expired: false, unanswered: 2, result: null };
  for (const [state, phrase] of [
    [quiz, 'timer is running'],
    [{ ...quiz, expired: true }, 'Time is up'],
    [{ ...quiz, unanswered: 0 }, 'All answers are saved'],
    [{ ...quiz, result: { score: 1 } }, 'graded'],
  ] as const) {
    expect(quizData.parse(state)).toMatchObject({
      stage: 'timed',
      message: expect.stringContaining(phrase),
    });
  }
});
