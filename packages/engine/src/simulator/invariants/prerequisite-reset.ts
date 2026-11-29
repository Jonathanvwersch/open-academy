import type { Card } from 'ts-fsrs';
import { Rating, State } from 'ts-fsrs';
import type { EncompassingIndex } from '../../graph/encompassing.js';
import {
  bringWeakestPrerequisiteCardDueNow,
  canBringPrerequisiteDueNow,
} from '../../lessons/prerequisite-review.js';
import { implicitRepetition } from '../../memory/implicit-repetition.js';
import type { ImplicitRepetitionTraceEvent } from '../../memory/mastery-service.js';
import type { ProfileSimulationReport } from '../report-types.js';

export interface P11CardSnapshot {
  id: string;
  dueAt: Date;
  lastReviewAt: Date | null;
  fsrs: unknown;
}

export interface P11ActivityLog {
  cardId: string;
  conceptId: string;
  dimension?: string;
  rating: string;
  previousLog?: { rating: string; createdAt: Date } | null;
}

export interface P15PrerequisiteResetContext {
  hardPrerequisiteIdsByConcept: ReadonlyMap<string, readonly string[]>;
  completedReviewConceptIds: ReadonlySet<string>;
  coveredDimensionKeys: ReadonlySet<string>;
}

type P11DescendantAssessment =
  | { kind: 'explicit' }
  | { kind: 'ambiguous' }
  | { kind: 'checked'; fiReChanged: boolean; violates: boolean };

export function auditP11DescendantCard(
  report: Pick<ProfileSimulationReport, 'p11CheckedEvents' | 'p11AmbiguousEvents'>,
  descendantId: string,
  previous: P11CardSnapshot,
  card: P11CardSnapshot,
  activityLogs: readonly P11ActivityLog[],
  encompassing: Pick<EncompassingIndex, 'weight'>,
): P11DescendantAssessment {
  const lastReviewAtChanged =
    (previous.lastReviewAt?.getTime() ?? null) !== (card.lastReviewAt?.getTime() ?? null);
  if (lastReviewAtChanged || activityLogs.some(({ cardId }) => cardId === previous.id)) {
    return { kind: 'explicit' };
  }

  const minimumRatingByConcept = new Map<string, number>();
  for (const { conceptId, rating } of activityLogs) {
    const numericRating = Number(rating);
    const currentMinimum = minimumRatingByConcept.get(conceptId);
    minimumRatingByConcept.set(
      conceptId,
      currentMinimum === undefined ? numericRating : Math.min(currentMinimum, numericRating),
    );
  }
  const hasPositiveCredit = [...minimumRatingByConcept].some(
    ([conceptId, rating]) =>
      rating >= Rating.Hard && encompassing.weight(conceptId, descendantId) > 0,
  );
  if (hasPositiveCredit) {
    report.p11AmbiguousEvents += 1;
    return { kind: 'ambiguous' };
  }

  report.p11CheckedEvents += 1;
  const previousFsrs = previous.fsrs as { stability: number; difficulty: number };
  const currentFsrs = card.fsrs as { stability: number; difficulty: number };
  const fiReChanged =
    previous.dueAt.getTime() !== card.dueAt.getTime() ||
    previousFsrs.stability !== currentFsrs.stability ||
    previousFsrs.difficulty !== currentFsrs.difficulty;
  const dueAtMovedLater = card.dueAt.getTime() > previous.dueAt.getTime();
  const dueAtDidNotMoveEarlier = card.dueAt.getTime() >= previous.dueAt.getTime();
  return {
    kind: 'checked',
    fiReChanged,
    violates: dueAtMovedLater || (fiReChanged && dueAtDidNotMoveEarlier),
  };
}

export interface P15CardSnapshot {
  id: string;
  conceptId: string;
  dimension?: string;
  dueAt: Date;
  lastReviewAt: Date | null;
  fsrs: unknown;
  suspendedAt?: Date | null;
}

export function p15CardIdentity(card: P15CardSnapshot): string {
  return `${card.conceptId}/${card.dimension ?? 'unknown'}`;
}

export type P15TraceEvent = ImplicitRepetitionTraceEvent & {
  activityOrder: number | null;
  targetSpeed?: number;
};

export interface P15PrerequisiteResetEvidence {
  sourceCardId: string;
  sourceConceptId: string;
  sourceOrder: number;
  candidateCardIds: string[];
  eligibleCardIds: string[];
  selectedCardId: string | null;
}

function p15Comparable(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(p15Comparable);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, item]) => [key, p15Comparable(item)]),
    );
  }
  return value;
}

function p15TraceState(card: {
  dueAt: Date;
  fsrs: Card;
  stability?: number;
  difficulty?: number;
}): string {
  return JSON.stringify(
    p15Comparable({
      dueAt: card.dueAt,
      stability: card.stability ?? card.fsrs.stability,
      difficulty: card.difficulty ?? card.fsrs.difficulty,
      fsrs: card.fsrs,
    }),
  );
}

export function auditP15Trace(
  beforeCards: readonly P15CardSnapshot[],
  afterCards: readonly P15CardSnapshot[],
  activityLogs: readonly P11ActivityLog[],
  trace: readonly P15TraceEvent[],
  encompassing: Pick<EncompassingIndex, 'weight' | 'ancestors' | 'descendants'>,
  now: Date,
  timeZone: string,
  activityKind: 'learn' | 'review',
  reviewLogOrder: ReadonlyMap<string, number> = new Map(),
  prerequisiteResetContext?: P15PrerequisiteResetContext,
  withdrawnConceptIds: ReadonlySet<string> = new Set(),
  speedByConcept: ReadonlyMap<string, number> = new Map(),
): {
  checked: number;
  violations: string[];
  prerequisiteResetEvidence: P15PrerequisiteResetEvidence[];
} {
  const minimumRatingByConcept = new Map<string, number>();
  for (const log of activityLogs) {
    minimumRatingByConcept.set(
      log.conceptId,
      Math.min(minimumRatingByConcept.get(log.conceptId) ?? Infinity, Number(log.rating)),
    );
  }
  const cardsById = new Map<string, P15CardSnapshot>();
  for (const card of [...beforeCards, ...afterCards]) cardsById.set(card.id, card);
  const beforeById = new Map(beforeCards.map((card) => [card.id, card]));
  const afterById = new Map(afterCards.map((card) => [card.id, card]));
  const violations: string[] = [];
  const pairCounts = new Map<string, number>();
  let checked = 0;

  for (const event of trace) {
    checked += 4;
    const pair = `${event.sourceConceptId}\u0000${event.targetCardId}`;
    const target = cardsById.get(event.targetCardId);
    const targetIdentity = target ? p15CardIdentity(target) : 'unknown target';
    pairCounts.set(pair, (pairCounts.get(pair) ?? 0) + 1);
    if (pairCounts.get(pair) !== 1) {
      violations.push(`duplicate source/card pair ${event.sourceConceptId} -> ${targetIdentity}`);
    }

    const sourceRating = minimumRatingByConcept.get(event.sourceConceptId);
    if (sourceRating === undefined) {
      if (withdrawnConceptIds.has(event.sourceConceptId)) continue;
      violations.push(`trace source ${event.sourceConceptId} has no activity rating`);
    } else if (
      event.rating === Rating.Again
        ? sourceRating !== Rating.Again
        : event.rating < Rating.Hard || event.rating !== sourceRating
    ) {
      violations.push(
        `${event.sourceConceptId} -> ${targetIdentity}: trace rating ${event.rating} does not match activity minimum ${sourceRating}`,
      );
    }

    if (!target) {
      violations.push(
        `trace target for ${event.sourceConceptId} is absent from activity snapshots`,
      );
      continue;
    }
    if (
      event.before.stability !== event.before.fsrs.stability ||
      event.before.difficulty !== event.before.fsrs.difficulty
    ) {
      violations.push(`${p15CardIdentity(target)}: trace before-state is inconsistent`);
    }
    const expectedWeight =
      event.rating === Rating.Again
        ? encompassing.weight(target.conceptId, event.sourceConceptId)
        : encompassing.weight(event.sourceConceptId, target.conceptId);
    if (event.weight <= 0 || event.weight !== expectedWeight) {
      violations.push(
        `${event.sourceConceptId} -> ${p15CardIdentity(target)}: trace weight ${event.weight} does not match ${expectedWeight}`,
      );
    }

    const result = implicitRepetition(
      { dueAt: event.before.dueAt, fsrs: event.before.fsrs },
      {
        weight: event.weight,
        rating: event.rating,
        now,
        timeZone,
        enableFuzz: false,
        speed: event.targetSpeed ?? speedByConcept.get(target.conceptId),
      },
    );
    const expectedAfter = result ?? event.before;
    if (
      event.applied !== (result !== undefined) ||
      p15TraceState(expectedAfter) !== p15TraceState(event.after)
    ) {
      violations.push(
        `${p15CardIdentity(target)}: trace after-state does not match implicitRepetition`,
      );
    }
  }

  for (const [sourceConceptId, rating] of minimumRatingByConcept) {
    if (activityKind === 'learn' && rating === Rating.Again) continue;
    if (rating !== Rating.Again && rating < Rating.Hard) continue;
    const targets =
      rating === Rating.Again
        ? encompassing.descendants(sourceConceptId)
        : encompassing.ancestors(sourceConceptId);
    for (const card of cardsById.values()) {
      if (!afterById.has(card.id) && withdrawnConceptIds.has(card.conceptId)) continue;
      const snapshot = beforeById.get(card.id) ?? card;
      if (!snapshot.fsrs || (snapshot.fsrs as Card).state === State.New) continue;
      const weight = targets.get(card.conceptId);
      if (weight === undefined || weight <= 0) continue;
      const result = implicitRepetition(
        { dueAt: snapshot.dueAt, fsrs: snapshot.fsrs as Card },
        {
          weight,
          rating: rating as Rating,
          now,
          timeZone,
          enableFuzz: false,
          speed: speedByConcept.get(card.conceptId),
        },
      );
      if (!result) continue;
      checked += 1;
      if (!pairCounts.has(`${sourceConceptId}\u0000${card.id}`)) {
        violations.push(
          `coverage missing ${sourceConceptId} -> ${p15CardIdentity(card)} with weight ${weight}`,
        );
      }
    }
  }

  const prerequisiteResetEvidence: P15PrerequisiteResetEvidence[] = [];
  const observedExpectedResets = new Set<string>();
  const lastTraceByCard = new Map<string, P15TraceEvent>();
  for (const event of trace) lastTraceByCard.set(event.targetCardId, event);
  if (activityKind === 'review' && prerequisiteResetContext) {
    for (const log of activityLogs) {
      if (Number(log.rating) !== Rating.Again || log.previousLog?.rating !== String(Rating.Again)) {
        continue;
      }
      const sourceOrder = reviewLogOrder.get(log.cardId);
      if (sourceOrder === undefined) continue;
      const hardPrerequisiteIds =
        prerequisiteResetContext.hardPrerequisiteIdsByConcept.get(log.conceptId) ?? [];
      const candidates = [...beforeById.values()].filter(
        (card) => hardPrerequisiteIds.includes(card.conceptId) && !card.suspendedAt,
      );
      const eligible = candidates.filter((card) =>
        canBringPrerequisiteDueNow({
          lastReviewAt: card.lastReviewAt,
          now,
          timeZone,
          coveredByActivity:
            prerequisiteResetContext.completedReviewConceptIds.has(card.conceptId) ||
            prerequisiteResetContext.coveredDimensionKeys.has(
              `${card.conceptId}/${card.dimension ?? ''}`,
            ),
        }),
      );
      const eligibleStates = eligible.map((card) => {
        const latestTrace = [...trace]
          .reverse()
          .find(
            (event) =>
              event.targetCardId === card.id &&
              event.activityOrder !== null &&
              event.activityOrder <= sourceOrder,
          );
        return {
          ...card,
          dimension: card.dimension ?? '',
          dueAt: latestTrace?.after.dueAt ?? card.dueAt,
          fsrs: latestTrace?.after.fsrs ?? (card.fsrs as Card),
        };
      });
      const weakest = bringWeakestPrerequisiteCardDueNow(eligibleStates, now, false);
      prerequisiteResetEvidence.push({
        sourceCardId: log.cardId,
        sourceConceptId: log.conceptId,
        sourceOrder,
        candidateCardIds: candidates.map(({ id }) => id),
        eligibleCardIds: eligible.map(({ id }) => id),
        selectedCardId: weakest?.id ?? null,
      });
      if (!weakest) continue;
      const nextTrace = trace.find(
        (event) =>
          event.targetCardId === weakest.id &&
          event.activityOrder !== null &&
          event.activityOrder > sourceOrder,
      );
      const explicitReviewOrder = reviewLogOrder.get(weakest.id);
      if (
        explicitReviewOrder !== undefined &&
        explicitReviewOrder > sourceOrder &&
        explicitReviewOrder <= (nextTrace?.activityOrder ?? Infinity)
      ) {
        continue;
      }
      const actual = afterById.get(weakest.id);
      if (!actual && withdrawnConceptIds.has(weakest.conceptId) && !nextTrace) continue;
      const observed =
        nextTrace?.before ??
        (actual?.fsrs && actual.lastReviewAt?.getTime() === weakest.lastReviewAt?.getTime()
          ? { dueAt: actual.dueAt, fsrs: actual.fsrs as Card }
          : undefined);
      if (!observed || p15TraceState(observed) !== p15TraceState(weakest)) {
        violations.push(`${p15CardIdentity(weakest)}: expected prerequisite reset is missing`);
        continue;
      }

      const latestTrace = lastTraceByCard.get(weakest.id);
      if (
        !latestTrace ||
        (latestTrace.activityOrder !== null && sourceOrder >= latestTrace.activityOrder)
      ) {
        observedExpectedResets.add(weakest.id);
      }
    }
  }

  const resetCandidateIds = new Set(
    prerequisiteResetEvidence.flatMap((reset) => reset.candidateCardIds),
  );
  for (const cardId of resetCandidateIds) {
    if (lastTraceByCard.has(cardId) || observedExpectedResets.has(cardId)) continue;
    const before = beforeById.get(cardId);
    const actual = afterById.get(cardId);
    if (
      before &&
      actual &&
      before.dueAt.getTime() !== now.getTime() &&
      actual.dueAt.getTime() === now.getTime() &&
      actual.lastReviewAt?.getTime() === before.lastReviewAt?.getTime()
    ) {
      violations.push(`${p15CardIdentity(actual)}: unexpected prerequisite reset`);
    }
  }

  for (const [cardId, lastTrace] of lastTraceByCard) {
    checked += 1;
    const actual = afterById.get(cardId);
    if (!actual) {
      const target = cardsById.get(cardId);
      if (target && withdrawnConceptIds.has(target.conceptId)) continue;
      violations.push(
        `${target ? p15CardIdentity(target) : 'unknown target'}: trace target is missing from final card state`,
      );
      continue;
    }
    const explicitReviewAfterTrace =
      lastTrace.activityOrder !== null &&
      (reviewLogOrder.get(cardId) ?? Number.NEGATIVE_INFINITY) > lastTrace.activityOrder;
    if (explicitReviewAfterTrace || observedExpectedResets.has(cardId)) continue;
    if (
      p15TraceState(lastTrace.after) !==
      p15TraceState({ dueAt: actual.dueAt, fsrs: actual.fsrs as Card })
    ) {
      violations.push(`${p15CardIdentity(actual)}: final state differs from the last trace result`);
    }
  }

  return { checked, violations, prerequisiteResetEvidence };
}
