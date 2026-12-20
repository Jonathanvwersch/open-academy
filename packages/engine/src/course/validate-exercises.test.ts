import { expect, test } from 'vitest';
import { ExerciseSchema } from './exercise-schemas.js';
import type { ContentIssue } from './types.js';
import { validateExerciseRules } from './validate-exercises.js';

function optionIssues(text: string) {
  return exerciseIssues({
    options: [
      { id: 'a', text, correct: true, feedback: 'Yes.' },
      { id: 'b', text: 'zero', correct: false, feedback: 'That is not the sentinel.' },
    ],
  });
}

function exerciseIssues(overrides: Record<string, unknown>) {
  const exercise = ExerciseSchema.parse({
    id: 'code-option',
    dimension: 'implementation',
    type: 'mc',
    role: 'practice',
    difficulty: 1,
    est_minutes: 1,
    prompt: 'What does this return?',
    hints: [],
    solution: 'It returns the sentinel.',
    options: [
      { id: 'a', text: 'zero', correct: true, feedback: 'Yes.' },
      { id: 'b', text: 'one', correct: false, feedback: 'That is not the sentinel.' },
    ],
    ...overrides,
  });
  const issues: ContentIssue[] = [];
  validateExerciseRules(exercise, 'exercises/code.yaml', issues);
  return issues.map((issue) => issue.message);
}

test('plain negative numbers in options still fail', () => {
  expect(optionIssues('1 and -1')).toEqual([
    expect.stringContaining(
      'option "a" writes a negative number in plain text ("-1"); write it in maths, e.g. "$-1$"',
    ),
  ]);
});

test('inline and fenced code may contain negative numbers and plain maths', () => {
  for (const text of [
    '`-1`',
    '`x = -1`',
    '```\nreturn -1;\n```',
    '```csharp\nint x = -1;\n```',
    '~~~\nreturn -1;\n~~~',
    '`3` and `-1`',
  ]) {
    expect(optionIssues(text)).toEqual([]);
  }

  expect(
    exerciseIssues({
      prompt: 'Read this.\n```\nx_1 = -1\n```',
    }),
  ).toEqual([]);
  expect(
    exerciseIssues({
      prompt: 'Read this.\n~~~\nx_1 = -1\n~~~',
    }),
  ).toEqual([]);
  expect(exerciseIssues({ prompt: 'Use x_1 here.' })).toEqual(['plain-text maths; wrap in $…$']);
});
