import { expect, test } from 'vitest';
import type { Exercise } from '../../course/exercise-schemas.js';
import { screenChoices } from '../../course/option-order.js';
import { gradeMultipleChoice } from './multiple-choice.js';

const letterOptions = {
  id: 'letter-choice',
  type: 'mc' as const,
  options: [
    { id: 'a', text: 'First', correct: true },
    { id: 'b', text: 'Second', correct: false, feedback: 'Not the second.' },
    { id: 'c', text: 'Third', correct: false },
    { id: 'd', text: 'Fourth', correct: false },
  ],
} as Extract<Exercise, { type: 'mc' }>;

const namedOptions = {
  id: 'named-choice',
  type: 'mc' as const,
  options: [
    { id: 'every-positive', text: 'Positive', correct: true },
    { id: 'zero-score', text: 'Zero', correct: false },
  ],
} as Extract<Exercise, { type: 'mc' }>;

test('screen labels avoid single-letter option ids and keep other ids as letters', () => {
  const letters = screenChoices(letterOptions.options, letterOptions.id);
  expect(letters.map((option) => option.label)).toEqual(['1', '2', '3', '4']);
  expect(new Set(letters.map((option) => option.id))).toEqual(new Set(['a', 'b', 'c', 'd']));
  expect(
    screenChoices(namedOptions.options, namedOptions.id).map((option) => option.label),
  ).toEqual(['A', 'B']);
});

test('multiple choice rejects a display label and grades a real option id', () => {
  const shown = screenChoices(letterOptions.options, letterOptions.id);
  const label = shown[0]?.label ?? '1';
  const rejected = gradeMultipleChoice(letterOptions, label);
  expect(rejected).toMatchObject({ status: 'invalid' });
  if (rejected.status !== 'invalid') return;
  expect(rejected.feedback).toContain(`display label for option id ${shown[0]?.id}`);
  expect(rejected.feedback).toContain("Pass each option's id, never its display label.");
  expect(rejected.feedback).toContain('Valid option ids:');
  expect(rejected.feedback).toContain('a');
  expect(gradeMultipleChoice(letterOptions, 'A')).toMatchObject({ status: 'invalid' });
  expect(gradeMultipleChoice(letterOptions, 'a')).toMatchObject({ status: 'graded', correct: 1 });
  expect(gradeMultipleChoice(letterOptions, ' a ')).toMatchObject({ status: 'graded', correct: 1 });
  expect(gradeMultipleChoice({ ...letterOptions, multi: true }, ['a', 'nope'])).toMatchObject({
    status: 'invalid',
  });

  const named = screenChoices(namedOptions.options, namedOptions.id);
  const namedLabel = named.find((option) => option.label === 'A');
  const namedRejection = gradeMultipleChoice(namedOptions, 'A');
  expect(namedRejection).toMatchObject({ status: 'invalid' });
  if (namedRejection.status === 'invalid') {
    expect(namedRejection.feedback).toContain(namedLabel?.id);
  }
  expect(gradeMultipleChoice(namedOptions, 'every-positive')).toMatchObject({
    status: 'graded',
    correct: 1,
  });
});
