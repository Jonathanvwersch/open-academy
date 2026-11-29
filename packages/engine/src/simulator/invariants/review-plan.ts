import type { ContentIndex } from '../../course/types.js';
import { topicIsComplete } from '../../graph/course-status.js';
import {
  courseFoundationIds,
  createPrerequisiteChecker,
  masteryKey,
} from '../../graph/prerequisites.js';
import { isLessonRetryReady } from '../../lessons/lesson-retry.js';
import { lessonRetryOverdue } from '../../planner/course-context.js';
import type { ReviewSelectionExplanation, SchedulerState } from '../../planner/types.js';
import type { SimulationProfile } from '../profiles.js';
import { isScriptedScenarioProfile } from '../profiles.js';
import type { DailySimulationStats } from '../report-types.js';
import { isReviewActivity, type SimActivity } from '../runtime-types.js';
import { localDayOrdinal } from './review-coverage.js';

export function p13HasEmptyPlanViolation(
  activityCount: number,
  unlockedLessonMinutes: readonly number[],
  budgetMinutes: number,
): boolean {
  return (
    activityCount === 0 &&
    unlockedLessonMinutes.some((plannedMinutes) => plannedMinutes <= budgetMinutes)
  );
}

// Matches the overdue review-cap bypass in selectRankedReviews in weekday-reviews.ts.
export function reviewFeasible(
  minutes: number,
  remainingBudget: number,
  remainingCap: number,
  overdueDays: number,
): boolean {
  return (
    Number.isFinite(minutes) &&
    minutes > 0 &&
    minutes <= remainingBudget &&
    (overdueDays >= 2 || minutes <= remainingCap)
  );
}

export function p5HasNoWorkWindow(
  dailyStats: readonly Pick<DailySimulationStats, 'day' | 'lessons' | 'reviewAttempts'>[],
  endDay: number,
  remedialReviewDays: ReadonlySet<number>,
): boolean {
  const statsByDay = new Map(dailyStats.map((item) => [item.day, item]));
  for (let day = endDay - 6; day <= endDay; day += 1) {
    const stats = statsByDay.get(day);
    if (!stats || stats.lessons > 0 || stats.reviewAttempts > 0 || remedialReviewDays.has(day)) {
      return false;
    }
  }
  return true;
}

export function p10MissingOverdueRetryConcepts(
  state: SchedulerState,
  eligibleConceptIds: ReadonlySet<string>,
  plannedConceptIds: ReadonlySet<string>,
  now: Date,
  fitsSchedulerCapacity?: ReadonlyMap<string, boolean>,
): string[] {
  return (state.lessonRuns ?? [])
    .filter(
      ({ conceptId }) =>
        eligibleConceptIds.has(conceptId) &&
        !plannedConceptIds.has(conceptId) &&
        lessonRetryOverdue(state, conceptId, now) &&
        (!fitsSchedulerCapacity || fitsSchedulerCapacity.get(conceptId) === true),
    )
    .map(({ conceptId }) => conceptId);
}

export function p10RetryFitsCapacity(
  candidateMinutes: number | null,
  budgetMinutes: number,
  preservedInProgressMinutes: number,
  reservedDueReviewMinutes: number,
  alreadySelectedSchedulerPriorityMinutes: number,
): boolean {
  return (
    candidateMinutes !== null &&
    Number.isFinite(candidateMinutes) &&
    candidateMinutes > 0 &&
    candidateMinutes <=
      budgetMinutes -
        preservedInProgressMinutes -
        reservedDueReviewMinutes -
        alreadySelectedSchedulerPriorityMinutes
  );
}

export function p10PreservedActivityMinutes(
  activities: readonly Pick<SimActivity, 'id' | 'status' | 'plannedMinutes'>[],
  carriedOverActivityIds: ReadonlySet<string>,
): number {
  return activities
    .filter(
      (activity) =>
        carriedOverActivityIds.has(activity.id) &&
        (activity.status === 'in_progress' || activity.status === 'completed'),
    )
    .reduce((total, activity) => total + activity.plannedMinutes, 0);
}

export function p10SchedulerPriorityLessonMinutes(
  state: SchedulerState,
  retryConceptId: string,
  now: Date,
  activities: readonly SimActivity[],
  carriedOverActivityIds: ReadonlySet<string>,
): {
  overdueRetryMinutes: number;
  resumedLessonMinutes: number;
  focusLessonMinutes: number;
  totalMinutes: number;
} {
  const runsByConcept = new Map((state.lessonRuns ?? []).map((run) => [run.conceptId, run]));
  const candidates = activities.filter(
    (activity) =>
      activity.kind === 'learn' &&
      activity.conceptId &&
      activity.conceptId !== retryConceptId &&
      !carriedOverActivityIds.has(activity.id),
  );
  const overdueRetryActivities = candidates.filter((activity) => {
    const conceptId = activity.conceptId;
    return (
      conceptId !== null &&
      conceptId !== undefined &&
      runsByConcept.get(conceptId)?.status === 'needs_retry' &&
      lessonRetryOverdue(state, conceptId, now)
    );
  });
  const resumedLessonActivities = candidates.filter((activity) => {
    const status = activity.conceptId ? runsByConcept.get(activity.conceptId)?.status : undefined;
    return status === 'in_progress' || status === 'quiz';
  });
  const prioritizedActivityIds = new Set([
    ...overdueRetryActivities.map(({ id }) => id),
    ...resumedLessonActivities.map(({ id }) => id),
  ]);
  const focusedLessonActivities = candidates.filter(
    (activity) =>
      activity.conceptId === state.inProgressConceptId && !prioritizedActivityIds.has(activity.id),
  );
  const minutes = (selected: readonly SimActivity[]) =>
    selected.reduce((total, activity) => total + activity.plannedMinutes, 0);
  const overdueRetryMinutes = minutes(overdueRetryActivities);
  const resumedLessonMinutes = minutes(resumedLessonActivities);
  const focusLessonMinutes = minutes(focusedLessonActivities);
  return {
    overdueRetryMinutes,
    resumedLessonMinutes,
    focusLessonMinutes,
    totalMinutes: overdueRetryMinutes + resumedLessonMinutes + focusLessonMinutes,
  };
}

export function p10EligibleConceptIds(
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
): Set<string> {
  const courseIds =
    state.studyCourseIds.length > 0
      ? state.studyCourseIds
      : state.activeCourseId
        ? [state.activeCourseId]
        : [];
  const outlineConceptIds = new Set(
    courseIds.flatMap((courseId) => {
      const course = content.coursesById.get(courseId);
      return [
        ...(course?.units.flatMap((unit) => unit.concepts) ?? []),
        ...courseFoundationIds(content, courseId),
      ];
    }),
  );
  const masteryByKey = new Map(
    state.mastery.map(
      (record) => [masteryKey(record.conceptId, record.dimension), record] as const,
    ),
  );
  const lessonRuns = state.lessonRuns ?? [];
  const runsByConcept = new Map(lessonRuns.map((run) => [run.conceptId, run]));
  const masteryByConcept = new Map<string, SchedulerState['mastery']>();
  for (const record of state.mastery) {
    const records = masteryByConcept.get(record.conceptId) ?? [];
    records.push(record);
    masteryByConcept.set(record.conceptId, records);
  }
  const prerequisiteChecker = createPrerequisiteChecker(masteryByKey, lessonRuns, content);
  return new Set(
    [...outlineConceptIds].filter((conceptId) => {
      const concept = content.conceptsById.get(conceptId);
      const run = runsByConcept.get(conceptId);
      const hasOpenFlags = (state.remediationFlags ?? []).some(
        (flag) =>
          flag.conceptId === conceptId && (flag.status === undefined || flag.status === 'open'),
      );
      const dimensionStates =
        concept?.dimensions.map(
          (dimension) =>
            masteryByConcept.get(conceptId)?.find((record) => record.dimension === dimension)
              ?.state ?? 'not_assessed',
        ) ?? [];
      return (
        concept !== undefined &&
        content.lessonsByConcept.has(conceptId) &&
        concept.status !== 'stub' &&
        !topicIsComplete(run?.status, dimensionStates) &&
        prerequisiteChecker.chainReady(conceptId) &&
        (run?.status !== 'needs_retry' || isLessonRetryReady(run.retryAfter, hasOpenFlags, now))
      );
    }),
  );
}

export function p6HasFeasibleOverdueReview(
  overdueDays: number,
  reviewMinutes: number,
  remainingBudget: number,
  remainingCap: number,
): boolean {
  return (
    overdueDays > 7 && reviewFeasible(reviewMinutes, remainingBudget, remainingCap, overdueDays)
  );
}

export function planUsageMinutes(
  activities: readonly Pick<SimActivity, 'kind' | 'plannedMinutes' | 'status'>[],
  replan: boolean,
): { usedMinutes: number; usedReviewMinutes: number } {
  const chargeable = activities.filter(
    (activity) =>
      activity.status !== 'completed' &&
      activity.status !== 'skipped' &&
      !(replan && activity.status === 'in_progress'),
  );
  return {
    usedMinutes: chargeable.reduce((total, activity) => total + activity.plannedMinutes, 0),
    usedReviewMinutes: chargeable
      .filter(isReviewActivity)
      .reduce((total, activity) => total + activity.plannedMinutes, 0),
  };
}

export function p18PlanCoversTopic(
  coveringActivities: readonly Pick<SimActivity, 'kind' | 'status'>[],
  selectedReviewMinutes: number,
  remainingBudget: number,
  remainingReviewCap: number,
  overdueDays: number,
): boolean {
  return coveringActivities.some(
    (activity) =>
      !isReviewActivity(activity) ||
      activity.status === 'in_progress' ||
      reviewFeasible(selectedReviewMinutes, remainingBudget, remainingReviewCap, overdueDays),
  );
}

export function newActivitiesForReplan<T extends Pick<SimActivity, 'id' | 'status'>>(
  activities: readonly T[],
  originalActivityIds: ReadonlySet<string>,
): T[] {
  return activities.filter(
    (activity) =>
      activity.status === 'planned' ||
      (activity.status === 'in_progress' && !originalActivityIds.has(activity.id)),
  );
}

export function scenarioCourseFilterSkipReason(
  profile: SimulationProfile,
  courseIds: readonly string[] | undefined,
  fixtureCourseId: string | undefined,
): string | undefined {
  if (
    !isScriptedScenarioProfile(profile) ||
    !courseIds ||
    !fixtureCourseId ||
    courseIds.includes(fixtureCourseId)
  ) {
    return undefined;
  }
  return `fixture course ${fixtureCourseId} is not included in --courses`;
}

export function validateSimulationCourseIds(
  courseIds: readonly string[] | undefined,
  contentCourseIds: ReadonlySet<string>,
  scenarioCourseIds: readonly string[] = [],
): void {
  const validCourseIds = new Set([...contentCourseIds, ...scenarioCourseIds]);
  for (const courseId of courseIds ?? []) {
    if (!validCourseIds.has(courseId)) {
      throw new Error(`Unknown course ID in --courses: ${courseId}`);
    }
  }
}

export function p14ExplanationForCard(
  card: { conceptId: string; dimension: string },
  explanations: readonly ReviewSelectionExplanation[],
): ReviewSelectionExplanation | undefined {
  return explanations.find(
    ({ conceptId, result, exerciseDimensions }) =>
      conceptId === card.conceptId &&
      exerciseDimensions.includes(card.dimension) &&
      (result === 'covered' || result === 'selected' || result === 'selected:overdue'),
  );
}

export function p14UncoveredDueCards(
  dueCards: readonly { cardId: string; conceptId: string; dimension: string }[],
  activityCoverage: readonly {
    conceptIds: readonly string[];
    cardIds: ReadonlySet<string>;
    selectedCardIds: ReadonlySet<string>;
    unfinished: boolean;
  }[],
  explanations: readonly ReviewSelectionExplanation[],
): string[] {
  return dueCards.flatMap(({ cardId, conceptId, dimension }) => {
    const explanation = p14ExplanationForCard({ conceptId, dimension }, explanations);
    if (!explanation) return [];
    const covered = activityCoverage.some(({ conceptIds, cardIds, selectedCardIds, unfinished }) =>
      explanation.result === 'covered'
        ? cardIds.has(cardId) &&
          unfinished &&
          explanation.coveringConceptId !== undefined &&
          conceptIds.includes(explanation.coveringConceptId)
        : selectedCardIds.has(cardId),
    );
    return covered ? [] : [cardId];
  });
}

export function reviewOverdueDaysForAudit(
  cards: readonly Pick<SchedulerState['cards'][number], 'conceptId' | 'dimension' | 'dueAt'>[],
  conceptId: string,
  now: Date,
  timeZone: string,
  exerciseDimensions?: readonly string[],
): number {
  const today = localDayOrdinal(now, timeZone);
  return Math.max(
    0,
    ...cards
      .filter(
        (card) =>
          card.conceptId === conceptId &&
          (!exerciseDimensions || exerciseDimensions.includes(card.dimension)),
      )
      .map((card) => today - localDayOrdinal(new Date(card.dueAt), timeZone)),
  );
}

export function p16HasOverduePrecedenceViolation(
  droppedReviewOverdueDays: number,
  selectedReviewOverdueDays: number,
  droppedReviewMinutes: number,
  remainingBudgetMinutes: number,
  remainingReviewCapMinutes: number,
  selectedReviewMinutes: number,
): boolean {
  return (
    droppedReviewOverdueDays >= selectedReviewOverdueDays + 2 &&
    reviewFeasible(
      droppedReviewMinutes,
      remainingBudgetMinutes + selectedReviewMinutes,
      remainingReviewCapMinutes + selectedReviewMinutes,
      droppedReviewOverdueDays,
    )
  );
}

export function p17ReviewFitsRemaining(
  reviewMinutes: number,
  remainingBudgetMinutes: number,
  remainingReviewCapMinutes: number,
  overdueDays: number,
): boolean {
  return reviewFeasible(
    reviewMinutes,
    remainingBudgetMinutes,
    remainingReviewCapMinutes,
    overdueDays,
  );
}

export function requireP17ReviewMinutes(conceptId: string, value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new Error(
      `P17 audit requires positive review minutes for ${conceptId}; received ${value}`,
    );
  }
  return value;
}

export function p18HasMissedPickup(
  remainsDue: boolean,
  hasReviewLog: boolean,
  planCoversTopic: boolean,
  reviewMinutes: number,
  remainingBudgetMinutes: number,
  remainingReviewCapMinutes: number,
  overdueDays: number,
): boolean {
  return (
    remainsDue &&
    !hasReviewLog &&
    !planCoversTopic &&
    reviewFeasible(reviewMinutes, remainingBudgetMinutes, remainingReviewCapMinutes, overdueDays)
  );
}

export function selectedReviewConceptsForAudit(
  conceptIds: readonly string[],
  explanations: readonly Pick<
    ReviewSelectionExplanation,
    'conceptId' | 'result' | 'selectionOrder'
  >[],
): string[] {
  const selectedConcepts = new Map(
    explanations
      .filter(({ result }) => result === 'selected' || result === 'selected:overdue')
      .map(({ conceptId, selectionOrder }) => [conceptId, selectionOrder ?? Infinity]),
  );
  return [...new Set(conceptIds)]
    .filter((conceptId) => selectedConcepts.has(conceptId))
    .sort(
      (left, right) =>
        (selectedConcepts.get(left) ?? Infinity) - (selectedConcepts.get(right) ?? Infinity),
    );
}

export function p19HasEarlyReviewViolation(
  ownConceptIsDue: boolean,
  newlyCoveredDueTopics: number,
  remediation: boolean,
): boolean {
  return !remediation && !ownConceptIsDue && newlyCoveredDueTopics < 2;
}
