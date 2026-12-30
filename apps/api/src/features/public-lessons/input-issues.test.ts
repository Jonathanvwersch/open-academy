import { expect, test } from 'vitest';
import { z } from 'zod';
import { inputCorrections } from './input-issues.js';

test('numeric corrections distinguish exclusive bounds from inclusive limits', () => {
  const schema = z.strictObject({
    attempt: z.int().positive(),
    step: z.int().positive(),
    offset: z.number().lt(10),
    minimum: z.number().min(1),
    maximum: z.number().max(5),
  });
  const result = schema.safeParse({ attempt: 0, step: 0, offset: 10, minimum: 0, maximum: 6 });
  if (result.success) throw new Error('Expected all five bounds to fail');
  expect(inputCorrections(result.error, z.toJSONSchema(schema, { io: 'input' }))).toBe(
    'attempt must be greater than 0. step must be greater than 0. offset must be less than 10. minimum must be at least 1. maximum must be at most 5.',
  );
});
