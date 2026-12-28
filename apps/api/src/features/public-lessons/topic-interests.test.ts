import { expect, test } from 'vitest';
import { interestTopic } from './topic-interests.js';

test('interest topics ignore empty searches, punctuation and placeholders', () => {
  for (const query of ['', '  ', '!?', '123', '🤔', 'TEST', 'asdf', 'aaaa', 'N/A']) {
    expect(interestTopic(query)).toBeUndefined();
  }
  expect(interestTopic('  East   African\n history ')).toBe('East African history');
  expect(interestTopic('日本語')).toBe('日本語');
  expect(interestTopic('C++')).toBe('C++');
});
