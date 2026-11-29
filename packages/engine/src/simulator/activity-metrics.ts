import { Rating, State } from 'ts-fsrs';
import type { ContentIndex } from '../course/types.js';
import { buildEncompassingIndex } from '../graph/encompassing.js';
import { isDueToday, startOfNextCalendarDay } from '../memory/fsrs.js';
import { processActivity } from './activity-actions.js';
import type { SimulatorAudit } from './audit.js';
import type { SimulatorDriver } from './driver.js';
import { databaseCardEvidence } from './evidence.js';
import { addViolation } from './invariants/audit-support.js';
import {
  auditP11DescendantCard,
  auditP15Trace,
  type P15TraceEvent,
  p15CardIdentity,
} from './invariants/prerequisite-reset.js';
import { dueCardKey, dueTopicsCoveredByForAudit } from './invariants/review-coverage.js';
import { isReviewActivity, type ProfileRuntime, type SimActivity } from './runtime-types.js';
import { processTimedQuiz } from './timed-quiz.js';

export function attributeActivityLogs<T extends { id: string }>(
  beforeIds: ReadonlySet<string>,
  afterLogs: readonly T[],
  checkedIds: Set<string>,
): T[] {
  const newLogs = afterLogs.filter(({ id }) => !beforeIds.has(id) && !checkedIds.has(id));
  for (const { id } of afterLogs) checkedIds.add(id);
  return newLogs;
}

/** The API skips planned work that a placement withdrawal no longer unlocks. */
export async function activityWasSkipped(
  audit: SimulatorAudit,
  activityId: string,
): Promise<boolean> {
  const status = await audit.activityStatus(activityId);
  return status === 'skipped';
}

export async function processActivityWithMetrics(
  api: SimulatorDriver,
  audit: SimulatorAudit,
  content: ContentIndex,
  runtime: ProfileRuntime,
  now: Date,
  timeZone: string,
  day: number,
  courseId: string,
  sessionId: string,
  activity: SimActivity,
) {
  const userId = api.userId ?? '';
  const tracksCards = activity.kind === 'learn' || isReviewActivity(activity);
  const readActivityLogs = () => audit.activityReviewLogsAt(userId, now);
  const beforeSchedulerState = tracksCards
    ? await audit.schedulerState(userId, now, content)
    : undefined;
  const beforeCards = tracksCards ? await audit.reviewCards(userId) : [];
  const previousLogsByCardId = new Map<string, { rating: string; createdAt: Date }>();
  const completedReviewConceptIds = new Set<string>();
  if (isReviewActivity(activity)) {
    const activityCardIds = beforeCards
      .filter((card) =>
        activity.exerciseIds.some((exerciseId) => {
          const exercise = content.exercisesById.get(exerciseId);
          return exercise?.concept === card.conceptId && exercise.dimension === card.dimension;
        }),
      )
      .map((card) => card.id);
    if (activityCardIds.length > 0) {
      const previousLogs = await audit.reviewLogHistory(activityCardIds);
      for (const log of previousLogs) {
        if (!previousLogsByCardId.has(log.cardId)) {
          previousLogsByCardId.set(log.cardId, { rating: log.rating, createdAt: log.createdAt });
        }
      }
    }
    const priorSessionActivities = await audit.sessionActivities(sessionId);
    for (const priorActivity of priorSessionActivities) {
      if (
        priorActivity.id !== activity.id &&
        isReviewActivity(priorActivity) &&
        priorActivity.status === 'completed'
      ) {
        for (const exerciseId of priorActivity.exerciseIds) {
          const conceptId = content.exercisesById.get(exerciseId)?.concept;
          if (conceptId) completedReviewConceptIds.add(conceptId);
        }
      }
    }
  }
  const beforeLogIds = new Set(tracksCards ? (await readActivityLogs()).map(({ id }) => id) : []);
  runtime.activeBehaviors.B3PartialExplain = false;
  const implicitRepetitionTrace: P15TraceEvent[] = [];
  if (isReviewActivity(activity)) {
    runtime.reviewActivityAttemptIndex.set(activity.id, 0);
    runtime.reviewActivityDimensionOrder.set(activity.id, new Map());
  }
  api.activityTrace = tracksCards
    ? (trace) => {
        for (const event of trace)
          implicitRepetitionTrace.push({
            ...event,
            targetSpeed: runtime.p28Audit.speed(event.targetConceptId ?? ''),
            activityOrder: isReviewActivity(activity)
              ? Math.max(0, (runtime.reviewActivityAttemptIndex.get(activity.id) ?? 0) - 1)
              : null,
          });
      }
    : undefined;
  let result: Awaited<ReturnType<typeof processActivity>>;
  try {
    result =
      activity.kind === 'mixed_quiz'
        ? await processTimedQuiz(
            api,
            audit,
            content,
            runtime,
            now,
            day,
            courseId,
            sessionId,
            activity,
          )
        : await processActivity(
            api,
            audit,
            content,
            runtime,
            now,
            day,
            courseId,
            sessionId,
            activity,
          );
  } finally {
    api.activityTrace = undefined;
  }
  if (runtime.activeBehaviors.B3PartialExplain) {
    const dayPlans = [...(runtime.planEvidenceByDay.get(day) ?? [])];
    const activityKey = runtime.activityKeyById.get(activity.id);
    let planIndex = -1;
    for (let index = dayPlans.length - 1; index >= 0; index -= 1) {
      if (dayPlans[index].activities.some(({ activityId }) => activityId === activityKey)) {
        planIndex = index;
        break;
      }
    }
    if (planIndex >= 0) {
      const plan = dayPlans[planIndex];
      dayPlans[planIndex] = {
        ...plan,
        behaviors: { ...plan.behaviors, B3PartialExplain: true },
      };
      runtime.planEvidenceByDay.set(day, dayPlans);
    }
  }
  const afterCards = tracksCards ? await audit.reviewCards(userId) : [];
  const activityLogs = tracksCards ? await readActivityLogs() : [];
  const newLogs = attributeActivityLogs(beforeLogIds, activityLogs, runtime.checkedReviewLogIds);
  const p15ActivityLogs = newLogs.map((log) => ({
    ...log,
    previousLog: previousLogsByCardId.get(log.cardId) ?? null,
  }));
  const activityCardKeys = new Map(
    [...beforeCards, ...afterCards].map((card) => [card.id, dueCardKey(card)]),
  );
  if (tracksCards) {
    runtime.violationEvidenceContext = {
      ...runtime.violationEvidenceContext,
      beforeCards: databaseCardEvidence(beforeCards),
      afterCards: databaseCardEvidence(afterCards),
      implicitRepetitionTrace: implicitRepetitionTrace.map((event) => ({
        ...event,
        targetCardId: activityCardKeys.get(event.targetCardId) ?? event.targetCardId,
      })),
      activityLogs: newLogs
        .map(({ cardId, conceptId, dimension, rating }) => ({
          cardId: activityCardKeys.get(cardId) ?? conceptId,
          conceptId,
          dimension,
          rating: String(rating),
          previousLog: (() => {
            const previousLog = previousLogsByCardId.get(cardId);
            return previousLog
              ? {
                  rating: previousLog.rating,
                  createdAt: previousLog.createdAt.toISOString(),
                }
              : null;
          })(),
        }))
        .sort(
          (left, right) =>
            left.conceptId.localeCompare(right.conceptId) ||
            (left.dimension ?? '').localeCompare(right.dimension ?? '') ||
            left.cardId.localeCompare(right.cardId) ||
            left.rating.localeCompare(right.rating),
        ),
      behaviors: {
        ...runtime.violationEvidenceContext.behaviors,
        B3PartialExplain: runtime.activeBehaviors.B3PartialExplain,
      },
    };
  }
  const savedActivityStatus =
    isReviewActivity(activity) || activity.kind === 'learn'
      ? await audit.activityStatus(activity.id)
      : undefined;
  const activityCompleted = savedActivityStatus === 'completed';
  if (newLogs.length > 0) {
    const loggedConceptIds = new Set(newLogs.map((log) => log.conceptId));
    runtime.pendingP18 = runtime.pendingP18.filter(
      (event) => !loggedConceptIds.has(event.conceptId),
    );
  }
  const beforeById = new Map(beforeCards.map((card) => [card.id, card]));
  const afterById = new Map(afterCards.map((card) => [card.id, card]));
  const encompassing = tracksCards ? buildEncompassingIndex(content) : undefined;
  if (isReviewActivity(activity) && activityCompleted && beforeSchedulerState) {
    const minimumRatingByConcept = new Map<string, number>();
    for (const log of newLogs) {
      const rating = Number(log.rating);
      minimumRatingByConcept.set(
        log.conceptId,
        Math.min(minimumRatingByConcept.get(log.conceptId) ?? Infinity, rating),
      );
    }
    for (const [sourceConceptId, rating] of minimumRatingByConcept) {
      if (rating >= Rating.Good) continue;
      for (const conceptId of dueTopicsCoveredByForAudit(
        sourceConceptId,
        beforeSchedulerState,
        content,
        now,
      )) {
        if (
          newLogs.some((log) => log.conceptId === conceptId) ||
          !afterCards.some(
            (card) => card.conceptId === conceptId && isDueToday(card.dueAt, now, timeZone),
          )
        ) {
          continue;
        }
        if (
          !runtime.pendingP18.some((event) => event.day === day && event.conceptId === conceptId)
        ) {
          runtime.pendingP18.push({ day, conceptId, sourceConceptId });
        }
      }
    }
  }
  if (tracksCards && encompassing && activityCompleted) {
    const sourceConcepts = [...new Set(newLogs.map((log) => log.conceptId))];
    const reviewLogOrder = new Map(
      newLogs.flatMap((log) => {
        if (!log.dimension) return [];
        const order = runtime.reviewActivityDimensionOrder
          .get(activity.id)
          ?.get(`${log.conceptId}/${log.dimension}`);
        return order === undefined ? [] : [[log.cardId, order] as const];
      }),
    );
    const prerequisiteResetContext = isReviewActivity(activity)
      ? {
          hardPrerequisiteIdsByConcept: new Map(
            [...new Set(p15ActivityLogs.map((log) => log.conceptId))].map((conceptId) => [
              conceptId,
              content.conceptsById
                .get(conceptId)
                ?.prereqs.filter((prerequisite) => prerequisite.strength === 'hard')
                .map((prerequisite) => prerequisite.id) ?? [],
            ]),
          ),
          completedReviewConceptIds,
          coveredDimensionKeys: new Set(
            activity.exerciseIds.flatMap((exerciseId) => {
              const exercise = content.exercisesById.get(exerciseId);
              return exercise?.concept && exercise.dimension
                ? [`${exercise.concept}/${exercise.dimension}`]
                : [];
            }),
          ),
        }
      : undefined;
    const p15 = auditP15Trace(
      beforeCards,
      afterCards,
      p15ActivityLogs,
      implicitRepetitionTrace,
      encompassing,
      now,
      timeZone,
      activity.kind === 'learn' ? 'learn' : 'review',
      reviewLogOrder,
      prerequisiteResetContext,
      new Set((await audit.withdrawnGrants(userId)).map((grant) => grant.conceptId)),
      runtime.p28Audit.speeds(),
    );
    runtime.report.checkedCounts.P15 += p15.checked;
    runtime.violationEvidenceContext = {
      ...runtime.violationEvidenceContext,
      prerequisiteResetEvidence: p15.prerequisiteResetEvidence.map((reset) => ({
        ...reset,
        sourceCardId: activityCardKeys.get(reset.sourceCardId) ?? reset.sourceCardId,
        candidateCardIds: reset.candidateCardIds.map(
          (cardId) => activityCardKeys.get(cardId) ?? cardId,
        ),
        eligibleCardIds: reset.eligibleCardIds.map(
          (cardId) => activityCardKeys.get(cardId) ?? cardId,
        ),
        selectedCardId: reset.selectedCardId
          ? (activityCardKeys.get(reset.selectedCardId) ?? reset.selectedCardId)
          : null,
      })),
    };
    for (const detail of p15.violations) {
      const cardId = detail.split(':', 1)[0] ?? 'implicit-credit';
      const target = beforeCards.find(
        (card) =>
          detail.startsWith(`${p15CardIdentity(card)}:`) ||
          detail.includes(`-> ${p15CardIdentity(card)}`) ||
          detail.includes(`-> ${card.id}`),
      );
      const conceptId = target?.conceptId;
      const entityId = target ? p15CardIdentity(target) : cardId;
      addViolation(runtime, day, 'P15', entityId, [], {
        courseId,
        ...(conceptId ? { conceptId } : {}),
        evidenceConceptIds: [
          ...sourceConcepts,
          ...implicitRepetitionTrace.map(({ sourceConceptId }) => sourceConceptId),
          ...(conceptId ? [conceptId] : []),
        ],
        details: `${activity.kind} credit sources ${sourceConcepts.join(', ') || 'none'}: ${detail}`,
      });
    }
  }
  const nextLocalDay = startOfNextCalendarDay(now, timeZone);
  let positiveImplicitCredits = 0;
  let negativeImplicitCredits = 0;
  for (const card of afterCards) {
    const previous = beforeById.get(card.id);
    if (!previous) continue;
    if (
      (previous.lastReviewAt?.getTime() ?? null) !== (card.lastReviewAt?.getTime() ?? null) ||
      previous.dueAt.getTime() === card.dueAt.getTime() ||
      card.dueAt.getTime() === now.getTime()
    ) {
      continue;
    }
    if (card.dueAt > previous.dueAt) positiveImplicitCredits += 1;
    if (card.dueAt < previous.dueAt && card.dueAt >= nextLocalDay) {
      negativeImplicitCredits += 1;
    }
  }

  let explicitReviews = 0;
  if (isReviewActivity(activity)) {
    explicitReviews = newLogs.length;

    if (!encompassing) throw new Error('Missing encompassing index for review audit');
    for (const log of newLogs.filter(({ rating }) => rating === String(Rating.Again))) {
      for (const [descendantId, weight] of encompassing.descendants(log.conceptId)) {
        if (weight <= 0) continue;
        for (const previous of beforeCards) {
          if (
            previous.conceptId !== descendantId ||
            !previous.fsrs ||
            (previous.fsrs as { state: number }).state !== State.Review
          ) {
            continue;
          }
          const card = afterById.get(previous.id);
          if (!card) continue;
          const assessment = auditP11DescendantCard(
            runtime.report,
            descendantId,
            previous,
            card,
            newLogs,
            encompassing,
          );
          if (assessment.kind !== 'checked' || !assessment.violates) continue;
          addViolation(runtime, day, 'P11', descendantId, [], {
            courseId,
            conceptId: descendantId,
            details: `Again on ${log.conceptId} with weight ${weight} changed dueAt from ${previous.dueAt.toISOString()} to ${card.dueAt.toISOString()}${assessment.fiReChanged ? ' after FIRe changed the card' : ''}`,
          });
        }
      }
    }
  }
  return {
    ...result,
    explicitReviews,
    positiveImplicitCredits,
    negativeImplicitCredits,
  };
}
