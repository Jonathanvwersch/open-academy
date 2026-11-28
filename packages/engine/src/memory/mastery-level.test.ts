import { expect, it } from 'vitest';
import type { StoredReviewCard } from '../store/learner-store.js';
import { MAXIMUM_INTERVAL_DAYS, newReviewCard } from './fsrs.js';
import { hasFullMastery } from './mastery-level.js';

function reviewCard(stability: number, suspendedAt: Date | null = null): StoredReviewCard {
  const dueAt = new Date('2026-03-02T12:00:00.000Z');
  return {
    id: `vectors-${stability}`,
    conceptId: 'vectors',
    dimension: 'math',
    fsrs: { ...newReviewCard(dueAt), stability },
    dueAt,
    lastReviewAt: null,
    reps: 1,
    lapses: 0,
    suspendedAt,
  };
}

it('requires at least one active review card', () => {
  expect(hasFullMastery([])).toBe(false);
  expect(hasFullMastery([reviewCard(MAXIMUM_INTERVAL_DAYS, new Date())])).toBe(false);
});

it('requires every active card to reach the maximum stability', () => {
  expect(hasFullMastery([reviewCard(59.9)])).toBe(false);
  expect(hasFullMastery([reviewCard(MAXIMUM_INTERVAL_DAYS)])).toBe(true);
  expect(hasFullMastery([reviewCard(MAXIMUM_INTERVAL_DAYS), reviewCard(59.9)])).toBe(false);
});

it('ignores suspended cards', () => {
  expect(hasFullMastery([reviewCard(MAXIMUM_INTERVAL_DAYS), reviewCard(1, new Date())])).toBe(true);
});
