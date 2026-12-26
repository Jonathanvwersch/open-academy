import { expect, test } from 'vitest';
import { resolvePrivateLessonOption } from './private-lesson-choice.js';

const options = ['2 m', '20 m', '200 m'];

test('private lesson answers accept an index, a letter, an id, or the option text', () => {
  expect(resolvePrivateLessonOption(options, 0)).toEqual({ index: 0 });
  expect(resolvePrivateLessonOption(options, 2)).toEqual({ index: 2 });
  expect(resolvePrivateLessonOption(options, 'B')).toEqual({ index: 1 });
  expect(resolvePrivateLessonOption(options, 'c')).toEqual({ index: 2 });
  expect(resolvePrivateLessonOption(options, '20 m')).toEqual({ index: 1 });
  expect(resolvePrivateLessonOption(options, 3)).toEqual({
    error: expect.stringContaining('0-based index (0-2)'),
  });
  expect(resolvePrivateLessonOption(options, 'E')).toEqual({
    error: expect.stringContaining('id (a, b, c)'),
  });
  expect(resolvePrivateLessonOption(options, '1')).toEqual({ index: 0 });
});

test('numeric answer text takes precedence over a display position', () => {
  const digits = ['2', '3', '4'];
  expect(resolvePrivateLessonOption(digits, '2')).toEqual({ index: 0 });
  expect(resolvePrivateLessonOption(digits, '3')).toEqual({ index: 1 });
  expect(resolvePrivateLessonOption(digits, 2)).toEqual({ index: 2 });
  expect(resolvePrivateLessonOption(['2', '2', '4'], '2')).toHaveProperty('error');
});
