import { beforeAll, expect, it } from 'vitest';
import { gradeExercise } from './index.js';
import { parseNumeric } from './shared.js';
import { loadAuthoredExercises } from './tests/authored-exercises.js';

let exercises: Awaited<ReturnType<typeof loadAuthoredExercises>>;

beforeAll(async () => {
  exercises = await loadAuthoredExercises([
    'tool-use-agents.yaml',
    'request-scheduling.yaml',
    'prompting.yaml',
    'ppo.yaml',
    'quantization.yaml',
  ]);
});

it.each([
  ['tua-call-transfer', 'read_fields("training_runs")', 1],
  ['tua-call-transfer', "read_fields ( 'training_runs' )", 1],
  ['tua-call-transfer', 'read_fields("TRAINING_RUNS")', 0],
  ['tua-call-transfer', 'READ_FIELDS ( "training_runs" )', 0],
  ['tua-review-read-doc', 'read_page("Training  settings")', 0],
  ['rs-admit-fit', ' True ', 1],
  ['rs-admit-fit', 'true', 0],
  ['pr-task-greedy', 'POSITIVE', 0],
  ['ppo-recall-clip-formula', ' The   minimum. ', 1],
  ['qzp-clipped-activation', '−2.54', 1],
])('grades %s with answer %s as %i', async (id, answer, correct) => {
  const exercise = exercises.get(id);
  if (!exercise) throw new Error(`Missing exercise ${id}`);
  expect(await gradeExercise(exercise, answer)).toMatchObject({ status: 'graded', correct });
});

it.each([
  ['3e−2', 0.03],
  ['−3 / 4', -0.75],
  ['3 / −4', -0.75],
  ['3−4', undefined],
])('parses %s as %s', (text, expected) => {
  expect(parseNumeric(text)).toBe(expected);
});
