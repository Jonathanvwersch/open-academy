import type { SchedulerState } from '../planner/scheduler.js';
import { dueCardKey } from './invariants/review-coverage.js';
import type { SimulationCardEvidence, SimulationViolationEvidence } from './report-types.js';

export function emptyViolationEvidence(): SimulationViolationEvidence {
  return {
    beforeCards: [],
    afterCards: [],
    implicitRepetitionTrace: [],
    prerequisiteResetEvidence: [],
    activityLogs: [],
    mastery: [],
    schedulerExplanations: [],
    budgetMinutes: null,
    reviewCapMinutes: null,
    usedMinutes: null,
    remainingMinutes: null,
    remainingReviewCapMinutes: null,
    behaviors: {
      B1BudgetMinutes: null,
      B2FocusConceptId: null,
      B3PartialExplain: null,
      B4Replan: null,
    },
    retryDecisions: [],
    planActivities: [],
    lessonRuns: [],
    planHistory: [],
  };
}
export function schedulerCardEvidence(state: SchedulerState, _now: Date): SimulationCardEvidence[] {
  return state.cards.map((card) => {
    const lastReviewAt = card.fsrs?.last_review;
    const lastReviewDate =
      lastReviewAt instanceof Date
        ? lastReviewAt
        : typeof lastReviewAt === 'string'
          ? new Date(lastReviewAt)
          : undefined;
    return {
      cardId: dueCardKey(card),
      conceptId: card.conceptId,
      dimension: card.dimension,
      dueAt: card.dueAt,
      state: card.fsrs?.state ?? null,
      lastReviewAt:
        lastReviewDate && !Number.isNaN(lastReviewDate.getTime())
          ? lastReviewDate.toISOString()
          : null,
    };
  });
}

export function databaseCardEvidence(
  cards: readonly {
    id: string;
    conceptId: string;
    dimension: string;
    dueAt: Date;
    lastReviewAt: Date | null;
    fsrs: unknown;
  }[],
): SimulationCardEvidence[] {
  return cards.map((card) => ({
    cardId: dueCardKey(card),
    conceptId: card.conceptId,
    dimension: card.dimension,
    dueAt: card.dueAt.toISOString(),
    state:
      card.fsrs &&
      typeof card.fsrs === 'object' &&
      'state' in card.fsrs &&
      typeof card.fsrs.state === 'number'
        ? card.fsrs.state
        : null,
    lastReviewAt: card.lastReviewAt?.toISOString() ?? null,
  }));
}
