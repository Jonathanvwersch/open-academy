import { starterPrompts } from '@academy/shared/starter-prompts';
import { expect, test } from 'vitest';

test('starter prompts are short copyable lines without colons or em dashes', () => {
  expect(starterPrompts).toEqual([
    'Teach me about large language models',
    'Help me get started with Open Academy',
    'Quiz me on a topic I choose',
  ]);
  for (const prompt of starterPrompts) expect(prompt).not.toMatch(/[:—–]/);
});
