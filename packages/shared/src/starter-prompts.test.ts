import { starterPrompts } from '@academy/shared/starter-prompts';
import { expect, test } from 'vitest';

test('starter prompts are short copyable lines without colons or em dashes', () => {
  expect(starterPrompts).toEqual([
    'Teach me how a language model predicts the next word',
    'Build a course on Python for beginners',
    'Quiz me on Spanish greetings',
  ]);
  for (const prompt of starterPrompts) expect(prompt).not.toMatch(/[:—–]/);
});
