import { describe, expect, it } from 'vitest';
import { activityXpAward, localDateDifference } from './xp.js';

const answers = (correct: number, total: number) =>
  Array.from({ length: total }, (_, index) => ({
    correct: index < correct ? 1 : 0,
    durationMs: null,
  }));

describe('activity XP scale', () => {
  it.each([
    [100, 100, 125, 'perfect_bonus'],
    [80, 100, 100, undefined],
    [60, 100, 75, undefined],
    [40, 100, 25, undefined],
    [39, 100, 0, undefined],
  ] as const)('awards %s/%s correct answers as %s XP', (correct, total, amount, reason) => {
    expect(activityXpAward(100, answers(correct, total), answers(correct, total), false)).toEqual({
      amount,
      ...(reason ? { reason } : {}),
    });
  });

  it('applies half planned XP for the first penalty and all planned XP for a repeat', () => {
    const submitted = [
      { correct: 0, durationMs: 3_000 },
      { correct: 0, durationMs: 3_500 },
      { correct: 0, durationMs: 3_999 },
      { correct: 1, durationMs: 4_000 },
    ];

    expect(activityXpAward(21, submitted, submitted, false)).toEqual({
      amount: -11,
      reason: 'rushed_answers',
    });
    expect(activityXpAward(21, submitted, submitted, true)).toEqual({
      amount: -21,
      reason: 'rushed_answers',
    });
  });

  it('does not count missing durations as rushed', () => {
    const submitted = [
      { correct: 0, durationMs: null },
      { correct: 0, durationMs: null },
      { correct: 0, durationMs: null },
      { correct: 1, durationMs: 1_000 },
    ];
    expect(activityXpAward(20, submitted, submitted, false)).toEqual({ amount: 0 });
  });

  it('does not count a wrong answer submitted in four seconds as rushed', () => {
    const submitted = [
      { correct: 0, durationMs: 3_000 },
      { correct: 0, durationMs: 3_500 },
      { correct: 0, durationMs: 4_000 },
      { correct: 1, durationMs: 1_000 },
    ];
    expect(activityXpAward(20, submitted, submitted, false)).toEqual({ amount: 0 });
  });
});

it.each([
  ['2024-02-28', '2024-03-01', 2],
  ['2025-03-08', '2025-03-10', 2],
  ['2025-11-03', '2025-11-01', -2],
  ['2025-01-01', '2025-01-01', 0],
  ['1800-01-01', '2100-01-01', 36_600],
  ['2100-01-01', '1800-01-01', -36_600],
] as const)('counts calendar days from %s to %s', (from, to, expected) => {
  expect(localDateDifference(from, to)).toBe(expected);
});
