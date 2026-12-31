import { expect, test } from 'vitest';
import { invalidPackFilePathMessage, invalidPackFilePaths, privateLesson } from './schemas.js';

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

  const invalid = invalidPackFilePaths([
    'notation.yaml',
    'content/curriculum.yaml',
    'lessons/Vectors.md',
  ]);
  const message = invalidPackFilePathMessage(invalid);
  expect(message).toContain('files.entry.1 (content/curriculum.yaml)');
  expect(message).toContain('files.entry.2');
  expect(message).toContain('curriculum.yaml');
  expect(message).toContain('lessons/<slug>.yaml');
  expect(message).not.toMatch(/[:—]/);
});

test.each([
  ['title', 160],
  ['objective', 2000],
  ['explanation', 24000],
  ['workedExample', 6000],
] as const)(
  'private lesson %s accepts exactly %i characters and rejects one more',
  (field, limit) => {
    const lesson = {
      title: 'Distances',
      objective: 'Read a map.',
      explanation: 'Use the scale.',
      workedExample: 'One centimetre represents a metre.',
      questions: [
        {
          prompt: 'How many metres?',
          options: ['One', 'Two'],
          correctIndex: 0,
          feedback: 'Use the scale.',
        },
      ],
      [field]: 'x'.repeat(limit),
    };
    const saved = privateLesson.parse(lesson);
    expect(privateLesson.parse(saved)[field]).toHaveLength(limit);
    expect(privateLesson.safeParse({ ...lesson, [field]: 'x'.repeat(limit + 1) }).success).toBe(
      false,
    );
  },
);
