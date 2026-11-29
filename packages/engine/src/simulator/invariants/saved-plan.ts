import type { LearnPayload } from '../../api/course.js';
import type { ContentIndex } from '../../course/types.js';
import { filterSchedulerStateForContent } from '../../graph/content-filters.js';
import { masteryKey } from '../../graph/prerequisites.js';
import { isDueToday } from '../../memory/fsrs.js';
import { SCHEDULER_CONFIG } from '../../planner/config.js';
import { adjustedMinutesForLearnerPace } from '../../planner/minute-budget.js';
import { explainReviewSelection } from '../../planner/scheduler.js';
import type { ReviewSelectionExplanation, SchedulerState } from '../../planner/types.js';
import { emptyViolationEvidence, schedulerCardEvidence } from '../evidence.js';
import type {
  SimulationLessonRunEvidence,
  SimulationPlanEvidence,
  SimulationRetryDecisionEvidence,
} from '../report-types.js';
import { isReviewActivity, type ProfileRuntime, type SimActivity } from '../runtime-types.js';
import { addViolation, markChecked } from './audit-support.js';
import { checkProjectReadiness } from './course-page.js';
import { retryDecisionEvidence } from './retry-plan.js';
import {
  activityDueCardCoverage,
  activityDueCoverage,
  dueCardKey,
  localDayOrdinal,
} from './review-coverage.js';
import {
  p10EligibleConceptIds,
  p10MissingOverdueRetryConcepts,
  p13HasEmptyPlanViolation,
  p14ExplanationForCard,
  p14UncoveredDueCards,
  p18HasMissedPickup,
  p18PlanCoversTopic,
  planUsageMinutes,
} from './review-plan.js';
import { auditReviewPlanInvariants } from './review-plan-audit.js';

function setP10EvidenceContext(
  runtime: ProfileRuntime,
  day: number,
  courseId: string,
  retryDecisions: SimulationRetryDecisionEvidence[],
  currentLessonRuns: SimulationLessonRunEvidence[],
) {
  const firstDay = Math.max(1, day - 6);
  const dailyByDay = new Map(runtime.report.dailyStats.map((daily) => [daily.day, daily]));
  runtime.violationEvidenceContext = {
    ...runtime.violationEvidenceContext,
    retryDecisions,
    planHistory: Array.from({ length: day - firstDay + 1 }, (_, index) => {
      const historyDay = firstDay + index;
      const daily = dailyByDay.get(historyDay);
      return {
        day: historyDay,
        courseId: daily?.courseId ?? (historyDay === day ? courseId : null),
        plans: runtime.planEvidenceByDay.get(historyDay) ?? daily?.plans ?? [],
        lessonRunStatuses:
          daily?.lessonRunStatuses ?? (historyDay === day ? currentLessonRuns : []),
      };
    }),
  };
}

export function auditSavedSessionPlan(
  runtime: ProfileRuntime,
  day: number,
  courseId: string,
  planLabel: string,
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
  budgetMinutes: number,
  learn: LearnPayload,
  activities: SimActivity[],
  reviewExplanations?: ReviewSelectionExplanation[],
  requestedFocusConceptId?: string,
) {
  runtime.activeBehaviors.B3PartialExplain = false;
  const quiz = activities.find(
    (activity) =>
      activity.kind === 'mixed_quiz' &&
      activity.status !== 'completed' &&
      activity.status !== 'skipped',
  );
  state = filterSchedulerStateForContent(content, {
    ...state,
    pendingQuiz: quiz && { plannedMinutes: quiz.plannedMinutes },
  });
  const explanations =
    reviewExplanations ??
    explainReviewSelection(state, content, now, budgetMinutes, new Set(), {
      focusConceptId: requestedFocusConceptId,
    });
  const planActivities = activities.map((activity, index) => ({
    activityId:
      runtime.activityKeyById.get(activity.id) ??
      `day:${day}|plan:${planLabel}|activity:${index}|${activity.kind}|${activity.conceptId ?? ''}`,
    kind: activity.kind,
    ...(activity.conceptId ? { conceptId: activity.conceptId } : {}),
    ...(activity.projectId ? { projectId: activity.projectId } : {}),
    exerciseIds: activity.exerciseIds ?? [],
    plannedMinutes: activity.plannedMinutes,
    ...(activity.status ? { status: activity.status } : {}),
  }));
  const { usedMinutes, usedReviewMinutes } = planUsageMinutes(activities, planLabel === 'replan');
  const reviewCapMinutes =
    explanations[0]?.reviewCap ??
    Math.floor(budgetMinutes * SCHEDULER_CONFIG.weekday.reviewBudgetRatio);
  const focusConceptId = requestedFocusConceptId;
  const retryDecisions =
    planLabel === 'home plan'
      ? retryDecisionEvidence(
          state,
          content,
          now,
          budgetMinutes,
          p10EligibleConceptIds(state, content, now),
          activities,
          explanations,
        )
      : [];
  const planEvidence: SimulationPlanEvidence = {
    label: planLabel,
    method: 'POST',
    path: planLabel === 'replan' ? '/sessions/:id/replan' : '/sessions',
    requestBody:
      planLabel === 'replan'
        ? {}
        : {
            ...(runtime.activeBehaviors.B1BudgetMinutes !== null
              ? { budgetMinutes: runtime.activeBehaviors.B1BudgetMinutes }
              : {}),
            ...(focusConceptId ? { focusConceptId } : {}),
          },
    budgetMinutes,
    activities: planActivities,
    schedulerExplanations: explanations,
    retryDecisions,
    behaviors: {
      ...runtime.activeBehaviors,
      B2FocusConceptId: focusConceptId ?? null,
    },
    reviewCapMinutes,
    usedMinutes,
    remainingMinutes: Math.max(0, budgetMinutes - usedMinutes),
    remainingReviewCapMinutes: Math.max(0, reviewCapMinutes - usedReviewMinutes),
  };
  const lessonRuns = (state.lessonRuns ?? []).map((run) => ({
    conceptId: run.conceptId,
    status: run.status,
    ...(run.retryAfter !== undefined
      ? {
          retryAfter:
            run.retryAfter instanceof Date ? run.retryAfter.toISOString() : run.retryAfter,
        }
      : {}),
  }));
  runtime.violationEvidenceContext = {
    ...emptyViolationEvidence(),
    beforeCards: schedulerCardEvidence(state, now),
    mastery: state.mastery.map((record) => ({
      conceptId: record.conceptId,
      dimension: record.dimension,
      state: record.state,
      inferred: record.inferred,
    })),
    schedulerExplanations: explanations,
    budgetMinutes,
    reviewCapMinutes,
    usedMinutes,
    remainingMinutes: planEvidence.remainingMinutes,
    remainingReviewCapMinutes: planEvidence.remainingReviewCapMinutes,
    behaviors: {
      ...runtime.activeBehaviors,
      B2FocusConceptId: focusConceptId ?? null,
    },
    retryDecisions,
    planActivities,
    lessonRuns,
  };
  const dayPlans = runtime.planEvidenceByDay.get(day) ?? [];
  runtime.planEvidenceByDay.set(day, [...dayPlans, planEvidence]);
  for (const { projectId, status } of activities) {
    if (
      !projectId ||
      (status !== 'planned' && (status !== 'in_progress' || planLabel === 'replan'))
    )
      continue;
    checkProjectReadiness(
      runtime,
      day,
      projectId,
      courseId,
      {
        masteryByKey: new Map(
          state.mastery.map((record) => [masteryKey(record.conceptId, record.dimension), record]),
        ),
        lessonRuns: (state.lessonRuns ?? []).map(({ conceptId, status }) => ({
          conceptId,
          status,
        })),
      },
      content,
    );
  }
  if (planLabel === 'home plan') {
    const eligibleConceptIds = p10EligibleConceptIds(state, content, now);
    const plannedConceptIds = new Set(
      activities.flatMap((activity) =>
        activity.kind === 'learn' && activity.conceptId ? [activity.conceptId] : [],
      ),
    );
    const fitsSchedulerCapacity = new Map(
      retryDecisions.map((decision) => [decision.conceptId, decision.fitsSchedulerCapacity]),
    );
    for (const conceptId of p10MissingOverdueRetryConcepts(
      state,
      eligibleConceptIds,
      plannedConceptIds,
      now,
      fitsSchedulerCapacity,
    )) {
      if (runtime.overdueRetryReported.has(conceptId)) continue;
      runtime.overdueRetryReported.add(conceptId);
      const retryDecision = retryDecisions.find((decision) => decision.conceptId === conceptId);
      if (retryDecision) {
        setP10EvidenceContext(runtime, day, courseId, [retryDecision], lessonRuns);
      }
      addViolation(runtime, day, 'P10', conceptId, [], {
        courseId,
        conceptId,
        details:
          'an eligible retry was at least two days past retryAfter and had scheduler priority (scheduler.ts:250-254, 974-985, 1530-1540), but the home plan omitted it',
      });
    }
  }
  markChecked(runtime, 'P13');
  const lessonMinutes = learn.choices.flatMap((choice) => {
    const concept = content.conceptsById.get(choice.conceptId);
    if (!concept || !content.lessonsByConcept.has(choice.conceptId)) return [];
    return [adjustedMinutesForLearnerPace(concept.est_minutes, state.actualEstimateRatio)];
  });
  const unfinishedActivityCount = activities.filter(
    (activity) => activity.status !== 'completed' && activity.status !== 'skipped',
  ).length;
  if (p13HasEmptyPlanViolation(unfinishedActivityCount, lessonMinutes, budgetMinutes)) {
    const lesson = learn.choices.find((choice) => {
      const concept = content.conceptsById.get(choice.conceptId);
      return (
        concept !== undefined &&
        content.lessonsByConcept.has(choice.conceptId) &&
        adjustedMinutesForLearnerPace(concept.est_minutes, state.actualEstimateRatio) <=
          budgetMinutes
      );
    });
    addViolation(runtime, day, 'P13', lesson?.conceptId ?? planLabel, [], {
      courseId,
      ...(lesson ? { conceptId: lesson.conceptId } : {}),
      details: `${planLabel} had no activities although an unlocked lesson fit the ${budgetMinutes}-minute budget`,
    });
  }

  const dueCards = state.cards.filter((card) =>
    isDueToday(card.dueAt, now, state.timezone ?? 'UTC'),
  );
  const coveredOrSelectedConceptIds = new Set(
    explanations
      .filter(
        ({ result }) =>
          result === 'covered' || result === 'selected' || result === 'selected:overdue',
      )
      .map(({ conceptId }) => conceptId),
  );
  const checkedDueCards = dueCards.filter(
    (card) =>
      coveredOrSelectedConceptIds.has(card.conceptId) &&
      p14ExplanationForCard(card, explanations) !== undefined,
  );
  for (const _card of checkedDueCards) markChecked(runtime, 'P14');
  const activityCoverage = activities.map((activity) => ({
    conceptIds: [
      ...new Set([
        ...(activity.conceptId ? [activity.conceptId] : []),
        ...(activity.exerciseIds ?? []).flatMap((exerciseId) => {
          const conceptId = content.exercisesById.get(exerciseId)?.concept;
          return conceptId ? [conceptId] : [];
        }),
      ]),
    ],
    cardIds: activityDueCardCoverage(activity, state, content, now),
    selectedCardIds: new Set(
      isReviewActivity(activity)
        ? (activity.exerciseIds ?? []).flatMap((exerciseId) => {
            const exercise = content.exercisesById.get(exerciseId);
            if (!exercise) return [];
            return state.cards
              .filter(
                (card) =>
                  card.conceptId === exercise.concept && card.dimension === exercise.dimension,
              )
              .map(dueCardKey);
          })
        : [],
    ),
    unfinished: activity.status !== 'completed' && activity.status !== 'skipped',
  }));
  for (const cardId of p14UncoveredDueCards(
    dueCards.map((card) => ({
      cardId: dueCardKey(card),
      conceptId: card.conceptId,
      dimension: card.dimension,
    })),
    activityCoverage,
    explanations,
  )) {
    const card = dueCards.find((item) => dueCardKey(item) === cardId);
    addViolation(runtime, day, 'P14', cardId, [], {
      courseId,
      ...(card ? { conceptId: card.conceptId } : {}),
      details: `${planLabel} did not save an unfinished activity covering the due-today card`,
    });
  }
  for (const pending of runtime.pendingP18.filter((event) => event.day === day)) {
    const overdueDays = Math.max(
      0,
      ...state.cards
        .filter((card) => card.conceptId === pending.conceptId)
        .map(
          (card) =>
            localDayOrdinal(now, state.timezone ?? 'UTC') -
            localDayOrdinal(new Date(card.dueAt), state.timezone ?? 'UTC'),
        ),
    );
    const remainsDue = state.cards.some(
      (card) =>
        card.conceptId === pending.conceptId &&
        isDueToday(card.dueAt, now, state.timezone ?? 'UTC'),
    );
    const coveringActivities = activities.filter(
      (activity) =>
        activity.status !== 'completed' &&
        activity.status !== 'skipped' &&
        activityDueCoverage(activity, state, content, now).has(pending.conceptId),
    );
    const selectedReviewMinutes = activities
      .filter(
        (activity) =>
          isReviewActivity(activity) &&
          activity.status !== 'completed' &&
          activity.status !== 'skipped' &&
          !(planLabel === 'replan' && activity.status === 'in_progress'),
      )
      .reduce((total, activity) => total + activity.plannedMinutes, 0);
    const reviewCap = explanations[0]?.reviewCap ?? Math.floor(budgetMinutes * 0.3);
    const usedNonReviewMinutes = Math.max(0, usedMinutes - selectedReviewMinutes);
    const planCoversTopic = p18PlanCoversTopic(
      coveringActivities,
      selectedReviewMinutes,
      Math.max(0, budgetMinutes - usedNonReviewMinutes),
      reviewCap,
      overdueDays,
    );
    const explanation = explanations.find((item) => item.conceptId === pending.conceptId);
    if (
      typeof explanation?.candidateMinutes !== 'number' ||
      !Number.isFinite(explanation.candidateMinutes) ||
      explanation.candidateMinutes <= 0
    ) {
      continue;
    }
    markChecked(runtime, 'P18');
    if (
      p18HasMissedPickup(
        remainsDue,
        false,
        planCoversTopic,
        explanation.candidateMinutes,
        planEvidence.remainingMinutes,
        planEvidence.remainingReviewCapMinutes,
        overdueDays,
      )
    ) {
      addViolation(runtime, day, 'P18', pending.conceptId, [], {
        courseId,
        conceptId: pending.conceptId,
        evidenceConceptIds: [pending.sourceConceptId],
        details: `${planLabel} omitted due topic after low-credit review of ${pending.sourceConceptId}`,
      });
    }
  }
  runtime.pendingP18 = runtime.pendingP18.filter((event) => event.day > day);
  if (planLabel !== 'replan' || reviewExplanations) {
    auditReviewPlanInvariants(
      runtime,
      day,
      courseId,
      state,
      content,
      now,
      budgetMinutes,
      activities,
      explanations,
      planLabel === 'replan',
    );
  }
}
