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

test('item corrections distinguish unknown fields without returning keys or long values', () => {
  const schema = z.strictObject({ items: z.array(z.strictObject({ answer: z.string().max(10) })) });
  const args = {
    items: [
      { answer: 'secret'.repeat(10), 'secret:key': 'token' },
      { answer: null, 'other—secret': 'token' },
    ],
  };
  const result = schema.safeParse(args);
  if (result.success) throw new Error('Expected rejected cards');
  const message = inputCorrections(result.error, z.toJSONSchema(schema), args);
  expect(message).toContain('Check items.0.answer. This field must be at most 10 characters.');
  expect(message).toContain('Check items.1.answer. Use the string type.');
  for (const index of [0, 1])
    expect(message).toContain(`Check items.${index}. Remove field number 2`);
  expect(message).not.toMatch(/secret|token|[:—]/);
});
