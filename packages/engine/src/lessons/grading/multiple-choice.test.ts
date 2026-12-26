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

test.each([letterOptions, namedOptions])(
  'grades letters, positions and exact IDs for $id',
  (exercise) => {
    const shown = screenChoices(exercise.options, exercise.id);
    shown.forEach((option, index) => {
      expect(option.label).toBe('ABCD'[index]);
      for (const answer of [
        option.id,
        option.label,
        index + 1,
        String(index + 1),
        ...(exercise === namedOptions ? [option.label.toLowerCase()] : []),
      ]) {
        expect(gradeMultipleChoice(exercise, answer)).toMatchObject({
          status: 'graded',
          correct: Number(option.correct),
        });
      }
    });
    expect(gradeMultipleChoice(exercise, ['A', 'missing'])).toMatchObject({ status: 'invalid' });
  },
);
test('multi-select maps a mix of IDs, letters and positions to the same selection', () => {
  const exercise = {
    ...namedOptions,
    multi: true,
    options: namedOptions.options.map((option) => ({ ...option, correct: true })),
  };
  const shown = screenChoices(exercise.options, exercise.id);
  for (const answer of [
    ['a', '2'],
    ['A', shown[1]?.id],
    [1, 2],
  ]) {
    expect(gradeMultipleChoice(exercise, answer)).toMatchObject({ status: 'graded', correct: 1 });
  }
});
test('removes stacked prefixes without damaging decimals or code', () => {
  const options = screenChoices(
    [
      { id: 'one', text: 'B) 2. First' },
      { id: 'two', text: '1.25' },
      { id: 'three', text: 'A.map()' },
    ],
    'ex',
  );
  expect(options.map((o) => o.text).sort()).toEqual(['1.25', 'A.map()', 'First']);
});

test('numeric strings match option text before position and reject duplicate matches', () => {
  const exercise = {
    ...namedOptions,
    id: 'digits',
    options: ['2', '3', '4'].map((text, index) => ({
      id: `opt-${index}`,
      text,
      correct: index === 0,
    })),
  };
  const shown = screenChoices(exercise.options, exercise.id);
  expect(shown[1]?.text).not.toBe('2');
  expect(gradeMultipleChoice(exercise, '2')).toMatchObject({ status: 'graded', correct: 1 });
  expect(gradeMultipleChoice(exercise, '3')).toMatchObject({ status: 'graded', correct: 0 });
  expect(gradeMultipleChoice(exercise, 2)).toMatchObject({
    status: 'graded',
    correct: Number(shown[1]?.correct),
  });
  exercise.options[1].text = '2';
  expect(shown[1]?.text).not.toBe('2');
  expect(gradeMultipleChoice(exercise, '2')).toMatchObject({ status: 'invalid' });
});
