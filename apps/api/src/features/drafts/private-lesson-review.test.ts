import { expect, test } from 'vitest';
import { privateLessonDueAt, privateLessonFeedback } from './private-lesson-review.js';

test('a missed private lesson is due immediately and a later correct answer is due the next morning', () => {
  const now = new Date('2026-06-01T22:40:00Z');
  expect(privateLessonDueAt({ correct: false, now, timeZone: 'UTC' })).toEqual(now);
  const nextMorning = privateLessonDueAt({ correct: true, now, timeZone: 'UTC' });
  expect(nextMorning.toISOString()).toBe('2026-06-02T00:00:00.000Z');
  expect(nextMorning.getTime()).toBeGreaterThan(now.getTime());
});

test('next-morning scheduling follows the learner calendar day', () => {
  const now = new Date('2026-06-01T22:40:00Z');
  const london = privateLessonDueAt({
    correct: true,
    now,
    timeZone: 'Europe/London',
  });
  expect(london.toISOString()).toBe('2026-06-01T23:00:00.000Z');
});

test('missed private lesson feedback tells the learner to retry the same question', () => {
  const explanation = 'The answer is 2 m because the scale is 1 to 100.';
  const feedback = privateLessonFeedback(false, explanation);
  expect(feedback).not.toContain('2 m');
  expect(privateLessonFeedback(true, explanation)).toBe(explanation);
  expect(feedback).toContain('not correct');
  expect(feedback).toContain('try again');
  expect(feedback).not.toMatch(/[:—–]/);
});
