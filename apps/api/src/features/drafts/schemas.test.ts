import { expect, test } from 'vitest';
import { invalidPackFilePathMessage, invalidPackFilePaths } from './schemas.js';

test('flags invalid course pack file paths with an actionable plain-text message', () => {
  expect(
    invalidPackFilePaths([
      'curriculum.yaml',
      'notation.yaml',
      'sources/index.yaml',
      'courses/intro.yaml',
      'lessons/vectors.yaml',
    ]),
  ).toEqual([]);

  const invalid = invalidPackFilePaths(['content/curriculum.yaml', 'lessons/Vectors.md']);
  expect(invalid).toEqual(['content/curriculum.yaml', 'lessons/Vectors.md']);
  const message = invalidPackFilePathMessage(invalid);
  expect(message).toContain('content/curriculum.yaml');
  expect(message).toContain('curriculum.yaml');
  expect(message).toContain('lessons/<slug>.yaml');
  expect(message).not.toMatch(/[:—]/);
});
