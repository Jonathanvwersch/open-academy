import { describe, expect, it } from 'vitest';
import { SelfCheckExplanationGrader } from './explain.js';
import type { ExplainExercise } from './types.js';

describe('SelfCheckExplanationGrader', () => {
  const exercise: ExplainExercise = {
    id: 'explain-average',
    type: 'explain',
    role: 'core',
    dimension: 'conceptual',
    difficulty: 1,
    est_minutes: 1,
    lesson_only: false,
    prompt: 'How do you compute an average?',
    hints: [],
    exemplar: 'Sum the values and divide by their count.',
    rubric: [
      { id: 'sum', criterion: 'Sum the values.', required: true, weight: 1 },
      { id: 'divide', criterion: 'Divide by their count.', required: true, weight: 1 },
      { id: 'example', criterion: 'Give a numerical example.', required: false, weight: 1 },
    ],
  };

  it('gives partial credit when some required criteria are selected', async () => {
    const requiredIds = exercise.rubric.filter(({ required }) => required).map(({ id }) => id);
    expect(requiredIds.length).toBeGreaterThan(1);

    const result = await new SelfCheckExplanationGrader().grade(exercise, {
      metCriteria: requiredIds.slice(0, 1),
    });

    expect(result).toMatchObject({
      status: 'graded',
      correct: 0.5,
      feedback: 'Covered 1 of 2 key ideas.',
    });
  });

  it('scores all required criteria without optional criteria affecting the result', async () => {
    const requiredIds = exercise.rubric.filter(({ required }) => required).map(({ id }) => id);
    const optionalCriteria = exercise.rubric.filter(({ required }) => !required);
    expect(requiredIds).not.toHaveLength(0);
    expect(optionalCriteria).not.toHaveLength(0);

    const result = await new SelfCheckExplanationGrader().grade(exercise, {
      metCriteria: requiredIds,
    });

    expect(result).toMatchObject({
      status: 'graded',
      correct: 1,
      feedback: 'Covered every key idea.',
    });
  });

  it('gives no credit when no criteria are selected', async () => {
    const result = await new SelfCheckExplanationGrader().grade(exercise, { metCriteria: [] });

    expect(result).toMatchObject({
      status: 'graded',
      correct: 0,
      feedback: 'Covered 0 of 2 key ideas.',
    });
  });
});
