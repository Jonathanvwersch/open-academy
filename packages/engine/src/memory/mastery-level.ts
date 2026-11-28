import type { StoredReviewCard } from '../store/learner-store.js';
import { MAXIMUM_INTERVAL_DAYS } from './fsrs.js';

export function hasFullMastery(cards: readonly StoredReviewCard[]): boolean {
  const activeCards = cards.filter((card) => card.suspendedAt === null);
  return (
    activeCards.length > 0 &&
    activeCards.every((card) => card.fsrs.stability >= MAXIMUM_INTERVAL_DAYS)
  );
}
