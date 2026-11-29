import { resolve } from 'node:path';
import { beforeAll, expect, it } from 'vitest';
import { loadContentFromDirectory } from '../../course/load.js';
import { gradeExercise } from './index.js';
import type { CodeCompleteExercise } from './types.js';

let exercise: CodeCompleteExercise;

beforeAll(async () => {
  const content = await loadContentFromDirectory(resolve('content'));
  const candidate = content.exercisesById.get('km-runs-stop-code');
  if (candidate?.type !== 'code_complete') throw new Error('Missing k-means stop exercise');
  exercise = candidate;
});

it.each([
  ['not old != new', 1],
  ['not new != old', 1],
  ['not  old!=new', 1],
  ['not(old != new)', 1],
  ['old  ==  new', 1],
  ['notold != new', 0],
  ['notnew != old', 0],
])('grades %s with score %i', async (answer, correct) => {
  expect(await gradeExercise(exercise, answer)).toMatchObject({ status: 'graded', correct });
});
