import { expect, test } from 'vitest';
import { ExerciseSchema } from './exercise-schemas.js';
import type { ContentIssue } from './types.js';
import { validateExerciseRules } from './validate-exercises.js';

function optionIssues(text: string, prompt = 'What does this return?') {
  return exerciseIssues({
    prompt,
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

test.each([
  'sshd_config',
  'authorized_keys',
  'docker_compose',
  '/etc/ssh/sshd_config',
  'linux_home_assistant',
  'hw_transcoding',
  '/dev/sda_1',
  'foo_bar',
  'a_b_c',
  '/tmp/x_1',
  './dir/file_1',
  '~/path/a_1',
  './dir/x_1',
])('allows technical identifier %s in prose', (name) => {
  expect(exerciseIssues({ prompt: `Use ${name} here.` })).toEqual([]);
});

test.each(['x_1/x_2', '2x_1', 'x_1', 'a_n', 'v_0', 'x_{i+1}', 'a_(n)', 'x_12', 'x₁', 'θ'])(
  'detects plain maths %s',
  (value) => {
    expect(optionIssues(value)).toEqual(['plain-text maths; wrap in $…$']);
  },
);

test.each([
  'kill -9',
  'pkill -9',
  'kill -15',
  'SIGKILL (-9)',
  'SIGTERM (-15)',
  'signal -9',
  'flag -9',
  'tail -20',
  'head -10',
  'nice -10',
  'chmod -755',
  'permissions -0644',
  '/tmp/-9',
  './dir/-9',
  '~/dir/-9',
  'dir/-9',
  'file mode -755',
])('allows Unix syntax %s', (value) => {
  expect(optionIssues(value)).toEqual([]);
});

test.each([
  'Which Unix signal?',
  'Which process signal?',
  'Which command flag?',
  'Which number sends SIGKILL?',
  'Which CLI flag?',
  'Which option for kill?',
  'Which command line flag?',
])('allows a bare flag for %s', (prompt) => {
  expect(optionIssues('-9', prompt)).toEqual([]);
});

test.each([
  '-1',
  '-9',
  'The slope is -3',
  '-2.5',
  'y = -4',
  '−2',
  '1/-2',
  'x/-2',
  '1 /-2',
  'The mode is -123',
  'kill -9 returns -1',
])('detects a negative number in %s', (value) => {
  expect(optionIssues(value)).toEqual([expect.stringContaining('writes a negative number')]);
});

test.each([
  ['What is the slope of the signal?', '-3'],
  ['A signal changes from $3$ to $-6$. What is its change?', '-9'],
  ['Which signal?', '-9'],
  ['What is the tail probability?', '-1'],
  ['What is the height of the flag?', '-3'],
  ['How far did the head move?', '-2'],
])('keeps negative number checks for %s', (prompt, value) => {
  expect(optionIssues(value, prompt)).toEqual([
    expect.stringContaining('writes a negative number'),
  ]);
});
