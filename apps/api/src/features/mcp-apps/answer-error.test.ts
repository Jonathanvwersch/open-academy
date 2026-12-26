import { expect, test } from 'vitest';
import { chatAnswer, hostError, toolError } from './widgets/answer-error.js';
import { ui } from './widgets/exercise-copy.js';

test('distinguishes host failures from rejected or stale answers', () => {
  expect(hostError(new Error('Host: unavailable — retry'))).toBe('Host unavailable retry');
  expect(toolError([], { data: { staleTarget: true } })).toEqual({
    message: ui.stale,
    stale: true,
  });
  expect(toolError([{ text: JSON.stringify({ data: { error: 'Bad: answer — retry' } }) }])).toEqual(
    { message: 'Bad answer retry' },
  );
  expect(toolError([{ text: 'Method not supported' }])).toEqual({
    message: 'Method not supported',
    host: true,
  });
  expect(toolError([{ text: JSON.stringify({ error: 'Choose one option' }) }])).toEqual({
    message: 'Choose one option',
  });
  expect(toolError([{ text: JSON.stringify({ staleTarget: true }) }])).toEqual({
    message: ui.stale,
    stale: true,
  });
});

test('chat fallback names the original attempt and preserves selected ids and explanations', () => {
  const target = { exerciseId: 'original', activityId: 'activity', expectedAttempt: 2 };
  expect(chatAnswer(target, ['b', 'c'])).toContain('original · activity · 2');
  expect(chatAnswer(target, ['b', 'c'])).toContain('b,c');
  expect(chatAnswer(target, { text: 'My explanation', metCriteria: ['idea'] })).toContain(
    'text = My explanation\nmetCriteria = idea',
  );
});
