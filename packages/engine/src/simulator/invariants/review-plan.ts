import type { ContentIndex } from '../../course/types.js';
import { topicIsComplete } from '../../graph/course-status.js';
import { buildEncompassingIndex, type EncompassingIndex } from '../../graph/encompassing.js';
import {
  courseFoundationIds,
  createPrerequisiteChecker,
  masteryKey,
} from '../../graph/prerequisites.js';
import { isLessonRetryReady } from '../../lessons/lesson-retry.js';
import { isDueToday } from '../../memory/fsrs.js';
import {
  explainReviewSelection,
  lessonRetryOverdue,
  type ReviewSelectionExplanation,
  type SchedulerState,
} from '../../planner/scheduler.js';
import { localDateKey } from '../../progress/xp.js';
import type { SimulationProfile } from '../profiles.js';
import type { DailySimulationStats } from '../report-types.js';
import { isReviewActivity, type ProfileRuntime, type SimActivity } from '../runtime-types.js';
import { addViolation, markChecked } from './audit-support.js';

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

// Matches the overdue review-cap bypass in scheduler.ts:1076.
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

interface AuditDueCoverageContext {
  weights: EncompassingIndex;
  timezone: string;
  nextLocalDay: Date;
  dueCardsByConcept: Map<string, SchedulerState['cards']>;
}

const auditDueCoverageContexts = new WeakMap<
  SchedulerState,
  { content: ContentIndex; nowMs: number; context: AuditDueCoverageContext }
>();

export function dueTopicsCoveredByForAudit(
  taskConceptId: string,
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
): Set<string> {
  let cached = auditDueCoverageContexts.get(state);
  if (!cached || cached.content !== content || cached.nowMs !== now.getTime()) {
    const timezone = state.timezone ?? 'UTC';
    const dueCardsByConcept = new Map<string, SchedulerState['cards']>();
    for (const card of state.cards) {
      if (!isDueToday(card.dueAt, now, timezone)) continue;
      const dueCards = dueCardsByConcept.get(card.conceptId) ?? [];
      dueCards.push(card);
      dueCardsByConcept.set(card.conceptId, dueCards);
    }
    cached = {
      content,
      nowMs: now.getTime(),
      context: {
        weights: buildEncompassingIndex(content),
        timezone,
        nextLocalDay: startOfNextCalendarDay(now, timezone),
        dueCardsByConcept,
      },
    };
    auditDueCoverageContexts.set(state, cached);
  }

  const covered = new Set<string>();
  for (const [dueConceptId, dueCards] of cached.context.dueCardsByConcept) {
    if (dueConceptId === taskConceptId) continue;
    const weight = cached.context.weights.weight(taskConceptId, dueConceptId);
    if (weight <= 0) continue;
    if (
      dueCards.every((card) => {
        if (!card.fsrs) return false;
        const update = implicitRepetition(
          { fsrs: card.fsrs, dueAt: new Date(card.dueAt) },
          {
            weight,
            rating: Rating.Good,
            now,
            timeZone: cached.context.timezone,
            enableFuzz: false,
            speed: state.topicSpeeds?.[dueConceptId],
          },
        );
        return update !== undefined && update.dueAt >= cached.context.nextLocalDay;
      })
    ) {
      covered.add(dueConceptId);
    }
  }
  return covered;
}

export function activityDueCoverage(
  activity: SimActivity,
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
): Set<string> {
  const covered = new Set<string>();
  if (activity.status === 'completed' || activity.status === 'skipped') return covered;
  const dueConceptIds = new Set(
    state.cards
      .filter((card) => isDueToday(card.dueAt, now, state.timezone ?? 'UTC'))
      .map((card) => card.conceptId),
  );
  const taskConceptIds = new Set([
    ...(activity.conceptId ? [activity.conceptId] : []),
    ...(activity.exerciseIds ?? []).flatMap((exerciseId) => {
      const conceptId = content.exercisesById.get(exerciseId)?.concept;
      return conceptId ? [conceptId] : [];
    }),
  ]);
  for (const conceptId of taskConceptIds) {
    for (const dueConceptId of dueTopicsCoveredByForAudit(conceptId, state, content, now)) {
      covered.add(dueConceptId);
    }
    if (isReviewActivity(activity) && dueConceptIds.has(conceptId)) covered.add(conceptId);
  }
  if (isReviewActivity(activity)) {
    for (const topic of activity.reviewTopics ?? []) {
      if (dueConceptIds.has(topic.conceptId)) covered.add(topic.conceptId);
    }
  }
  for (const topic of activity.reviewTopics ?? []) {
    if (dueConceptIds.has(topic.conceptId)) covered.add(topic.conceptId);
  }
  return covered;
}

export function dueCardKey(card: { conceptId: string; dimension: string }) {
  return `${card.conceptId}/${card.dimension}`;
}

export function activityDueCardCoverage(
  activity: SimActivity,
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
): Set<string> {
  const covered = new Set<string>();
  if (activity.status === 'completed' || activity.status === 'skipped') return covered;
  const dueCards = state.cards.filter((card) =>
    isDueToday(card.dueAt, now, state.timezone ?? 'UTC'),
  );
  const taskConceptIds = new Set([
    ...(activity.conceptId ? [activity.conceptId] : []),
    ...(activity.exerciseIds ?? []).flatMap((exerciseId) => {
      const conceptId = content.exercisesById.get(exerciseId)?.concept;
      return conceptId ? [conceptId] : [];
    }),
  ]);
  const implicitlyCovered = new Set(
    [...taskConceptIds].flatMap((conceptId) => [
      ...dueTopicsCoveredByForAudit(conceptId, state, content, now),
    ]),
  );
  const explicitlyReviewedDimensions = new Set(
    (activity.exerciseIds ?? []).flatMap((exerciseId) => {
      const exercise = content.exercisesById.get(exerciseId);
      return exercise ? [`${exercise.concept}/${exercise.dimension}`] : [];
    }),
  );
  for (const card of dueCards) {
    if (
      implicitlyCovered.has(card.conceptId) ||
      (isReviewActivity(activity) &&
        explicitlyReviewedDimensions.has(`${card.conceptId}/${card.dimension}`))
    ) {
      covered.add(dueCardKey(card));
    }
  }
  return covered;
}

export function localDayOrdinal(date: Date, timeZone: string): number {
  return Date.parse(`${localDateKey(date, timeZone)}T00:00:00.000Z`) / 86_400_000;
}

export function auditReviewPlanInvariants(
  runtime: ProfileRuntime,
  day: number,
  courseId: string,
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
  budgetMinutes: number,
  activities: SimActivity[],
  reviewExplanations?: ReviewSelectionExplanation[],
  replan = false,
) {
  const explanations =
    reviewExplanations ??
    explainReviewSelection(state, content, now, budgetMinutes, new Set(), {
      focusConceptId: state.inProgressConceptId,
    });
  const dueConceptIds = new Set(
    state.cards
      .filter((card) => isDueToday(card.dueAt, now, state.timezone ?? 'UTC'))
      .map((card) => card.conceptId),
  );
  const openRemediationConceptIds = new Set(
    state.remediationFlags.flatMap((flag) =>
      flag.status !== 'resolved' && flag.targetPrereqId ? [flag.targetPrereqId] : [],
    ),
  );
  const reviewConceptIdsForActivity = (activity: SimActivity) => {
    const reviewTopics = (activity.reviewTopics ?? []).map(({ conceptId }) => conceptId);
    if (reviewTopics.length > 0) return [...new Set(reviewTopics)];
    if (activity.conceptId) return [activity.conceptId];
    return [
      ...new Set(
        (activity.exerciseIds ?? []).flatMap((exerciseId) => {
          const conceptId = content.exercisesById.get(exerciseId)?.concept;
          return conceptId ? [conceptId] : [];
        }),
      ),
    ];
  };
  const unfinished = activities.filter(
    (activity) => activity.status !== 'completed' && activity.status !== 'skipped',
  );
  const selectedPlanActivities = unfinished.filter(
    (activity) => !replan || activity.status === 'planned',
  );
  const selectedConceptsForActivity = (activity: SimActivity) =>
    selectedReviewConceptsForAudit(reviewConceptIdsForActivity(activity), explanations);
  const coverageByActivity = selectedPlanActivities.map((activity) =>
    isReviewActivity(activity) && selectedConceptsForActivity(activity).length === 0
      ? new Set<string>()
      : activityDueCoverage(activity, state, content, now),
  );
  const allCovered = new Set(coverageByActivity.flatMap((coverage) => [...coverage]));
  const nonRemediationReviews = selectedPlanActivities.flatMap((activity) =>
    isReviewActivity(activity)
      ? selectedConceptsForActivity(activity)
          .filter((conceptId) => !openRemediationConceptIds.has(conceptId))
          .map((conceptId) => ({ activity, conceptId }))
      : [],
  );
  const overdueDays = (conceptId: string, exerciseDimensions?: readonly string[]) =>
    reviewOverdueDaysForAudit(
      state.cards,
      conceptId,
      now,
      state.timezone ?? 'UTC',
      exerciseDimensions,
    );
  const budgetActivities = unfinished.filter(
    (activity) => !replan || activity.status === 'planned',
  );
  const unfinishedMinutes = budgetActivities.reduce(
    (total, activity) => total + activity.plannedMinutes,
    0,
  );
  const selectedReviewMinutes = budgetActivities
    .filter(isReviewActivity)
    .reduce((total, activity) => total + activity.plannedMinutes, 0);
  const reviewCap = explanations[0]?.reviewCap ?? Math.floor(budgetMinutes * 0.3);
  const remainingBudgetMinutes = Math.max(0, budgetMinutes - unfinishedMinutes);
  const remainingReviewCapMinutes = Math.max(0, reviewCap - selectedReviewMinutes);

  for (const explanation of explanations) {
    if (
      !dueConceptIds.has(explanation.conceptId) ||
      (explanation.result !== 'rejected:reviewMinuteCap' &&
        explanation.result !== 'rejected:budget') ||
      allCovered.has(explanation.conceptId)
    ) {
      continue;
    }
    const reviewMinutes = requireP17ReviewMinutes(
      explanation.conceptId,
      explanation.candidateMinutes,
    );
    const droppedOverdueDays = overdueDays(explanation.conceptId, explanation.exerciseDimensions);
    markChecked(runtime, 'P17');
    if (
      p17ReviewFitsRemaining(
        reviewMinutes,
        remainingBudgetMinutes,
        remainingReviewCapMinutes,
        droppedOverdueDays,
      )
    ) {
      addViolation(runtime, day, 'P17', explanation.conceptId, [], {
        courseId,
        conceptId: explanation.conceptId,
        details: `uncovered due review of ${reviewMinutes} adjusted minutes fits the ${remainingBudgetMinutes}-minute remaining budget and ${remainingReviewCapMinutes}-minute review cap`,
      });
    }

    if (nonRemediationReviews.length === 0) continue;
    markChecked(runtime, 'P16');
    for (const selected of nonRemediationReviews) {
      const selectedCoverage = activityDueCoverage(selected.activity, state, content, now);
      const selectedExplanation = explanations.find(
        (item) => item.conceptId === selected.conceptId,
      );
      const selectedReviewMinutes = requireP17ReviewMinutes(
        selected.conceptId,
        selectedExplanation?.candidateMinutes,
      );
      const selectedOverdueDays = Math.max(
        0,
        ...[...selectedCoverage].map((conceptId) =>
          overdueDays(
            conceptId,
            conceptId === selected.conceptId ? selectedExplanation?.exerciseDimensions : undefined,
          ),
        ),
      );
      if (
        p16HasOverduePrecedenceViolation(
          droppedOverdueDays,
          selectedOverdueDays,
          reviewMinutes,
          remainingBudgetMinutes,
          remainingReviewCapMinutes,
          selectedReviewMinutes,
        )
      ) {
        addViolation(runtime, day, 'P16', explanation.conceptId, [], {
          courseId,
          conceptId: explanation.conceptId,
          evidenceConceptIds: [selected.conceptId, ...selectedCoverage],
          details: `${explanation.conceptId} was ${droppedOverdueDays} local days overdue while ${selected.conceptId} was selected at ${selectedOverdueDays} days overdue`,
        });
      }
    }
  }

  const coveredBefore = new Set<string>();
  for (const activity of selectedPlanActivities) {
    if (
      activity.kind === 'learn' &&
      (!state.inProgressConceptId ||
        state.inProgressConceptId === activity.conceptId ||
        state.lessonRuns?.some(
          ({ conceptId, status }) => conceptId === activity.conceptId && status !== 'completed',
        ))
    ) {
      for (const conceptId of activityDueCoverage(activity, state, content, now)) {
        coveredBefore.add(conceptId);
      }
    }
  }
  const reviewConceptIds = selectedPlanActivities
    .filter(isReviewActivity)
    .flatMap(reviewConceptIdsForActivity);
  for (const conceptId of selectedReviewConceptsForAudit(reviewConceptIds, explanations)) {
    markChecked(runtime, 'P19');
    const topicCoverage = new Set(dueTopicsCoveredByForAudit(conceptId, state, content, now));
    if (dueConceptIds.has(conceptId)) topicCoverage.add(conceptId);
    const newlyCovered = [...topicCoverage].filter(
      (dueConceptId) => !coveredBefore.has(dueConceptId),
    ).length;
    if (
      p19HasEarlyReviewViolation(
        dueConceptIds.has(conceptId),
        newlyCovered,
        openRemediationConceptIds.has(conceptId),
      )
    ) {
      addViolation(runtime, day, 'P19', conceptId, [], {
        courseId,
        conceptId,
        evidenceConceptIds: [...topicCoverage],
        details: `non-due review covered only ${newlyCovered} uncovered due topics`,
      });
    }
    for (const dueConceptId of topicCoverage) coveredBefore.add(dueConceptId);
  }
}
