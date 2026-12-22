import { starterPrompts } from '@academy/shared/starter-prompts';
import { expect, test } from 'vitest';

test('starter prompts are short copyable lines without colons or em dashes', () => {
  expect(starterPrompts).toHaveLength(3);
  expect(starterPrompts).toEqual([
    'Teach me how a language model predicts the next word',
    'Turn this codebase into an interactive lesson',
    'Quiz me on Spanish greetings',
  ]);
  expect(starterPrompts).toContain('Turn this codebase into an interactive lesson');
  for (const prompt of starterPrompts) expect(prompt).not.toMatch(/[:—–]/);
});
