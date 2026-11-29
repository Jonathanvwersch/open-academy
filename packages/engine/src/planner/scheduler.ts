import { Rating, State } from 'ts-fsrs';
import type { ContentIndex } from '../course/types.js';
import { buildEncompassingIndex } from '../graph/encompassing.js';
import { compareOutlinePosition, masteryKey, projectReady } from '../graph/prerequisites.js';
import { isLessonRetryReady } from '../lessons/lesson-retry.js';
import { isDueToday, retrievability, startOfNextCalendarDay } from '../memory/fsrs.js';
import { implicitRepetition } from '../memory/implicit-repetition.js';
import { masteryRank } from '../memory/types.js';
import { localDateKey } from '../progress/xp.js';
import { generateCandidates } from './candidate-selection.js';
import { scoreTerms, staticReason, usesSelectedExercise } from './candidate-support.js';
import { MULTISTEP_REPEAT_DAYS, SCHEDULER_CONFIG } from './config.js';
import type { SchedulerCourseContext } from './course-context.js';
import {
  fallbackCourseContext,
  groupSchedulerCoursesBySubject,
  lessonRetryEligible,
  lessonRetryOverdue,
  noTerms,
  recentLearnMinutesForSubjects,
  schedulerCourseContexts,
} from './course-context.js';
import { reviewCardPriority } from './review-candidates.js';
import { mixReviewActivities } from './review-compression.js';
import type { SessionKind } from './session-budget.js';
import type {
  ActivityReason,
  Candidate,
  PlannedActivity,
  ReviewSelectionExplanation,
  ReviewSelectionResult,
  ReviewSelectionTrace,
  SchedulerState,
  SessionPlan,
} from './types.js';

export {
  currentLearnerUnit,
  effectiveFocusSubjectId,
  isLearnableConcept,
  lessonRetryOverdue,
  schedulerRecentLearnMinutesBySubject,
} from './course-context.js';
export { adjustedMinutesForLearnerPace } from './minute-budget.js';
export {
  buildRemedialReviewActivityForConcept,
  buildReviewActivityForConcept,
} from './review-candidates.js';
export { interleaveReviewExercises, mixReviewActivities } from './review-compression.js';
export type { SessionKind, SessionPreferences } from './session-budget.js';
export { sessionBudget } from './session-budget.js';
export type {
  ActivityKind,
  ActivityReason,
  Candidate,
  PlannedActivity,
  PriorityTerms,
  ReviewSelectionExplanation,
  ReviewSelectionResult,
  SchedulerState,
  SessionPlan,
} from './types.js';
export { MULTISTEP_REPEAT_DAYS, SCHEDULER_CONFIG };

export function multistepIdOf(reason: unknown): string | undefined {
  if (typeof reason !== 'object' || reason === null) return undefined;
  const id = (reason as { multistepId?: unknown }).multistepId;
  return typeof id === 'string' ? id : undefined;
}

export function planSession(
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
  budgetMinutes: number,
  _kind: SessionKind = 'weekday',
  excludedLearnConceptIds: ReadonlySet<string> = new Set(),
  excludedReviewConceptIds: ReadonlySet<string> = new Set(),
  options: { focusConceptId?: string } = {},
): SessionPlan {
  return packWeekday(
    state,
    content,
    now,
    budgetMinutes,
    excludedLearnConceptIds,
    excludedReviewConceptIds,
    undefined,
    options,
  );
}

function plannedQuiz(state: SchedulerState, budgetMinutes: number): PlannedActivity | undefined {
  if (!state.pendingQuiz || state.pendingQuiz.plannedMinutes > budgetMinutes) return undefined;
  return {
    kind: 'mixed_quiz',
    exerciseIds: [],
    plannedMinutes: state.pendingQuiz.plannedMinutes,
    reason: staticReason('Timed mixed quiz'),
  };
}

export function explainReviewSelection(
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
  budgetMinutes: number,
  excludedReviewConceptIds: ReadonlySet<string> = new Set(),
  options: {
    focusConceptId?: string;
    excludedLearnConceptIds?: ReadonlySet<string>;
  } = {},
): ReviewSelectionExplanation[] {
  const trace: ReviewSelectionTrace = {
    results: new Map(),
    coveringConceptIds: new Map(),
    exerciseIds: new Map(),
    selectedExerciseIds: new Map(),
    candidateMinutes: new Map(),
    selectionOrder: [],
    metrics: new Map(),
  };
  packWeekday(
    state,
    content,
    now,
    budgetMinutes,
    options.excludedLearnConceptIds ?? new Set(),
    excludedReviewConceptIds,
    trace,
    options,
  );
  const conceptIds = [
    ...new Set([
      ...state.cards
        .filter((card) => isDueToday(card.dueAt, now, state.timezone ?? 'UTC'))
        .map((card) => card.conceptId),
      ...trace.results.keys(),
    ]),
  ].sort();
  const reviewOrder = new Map(trace.selectionOrder.map((conceptId, index) => [conceptId, index]));
  return conceptIds.map((conceptId) => ({
    conceptId,
    result: trace.results.get(conceptId) ?? 'rejected:other',
    ...(trace.coveringConceptIds.has(conceptId)
      ? { coveringConceptId: trace.coveringConceptIds.get(conceptId) }
      : {}),
    exerciseIds: trace.exerciseIds.get(conceptId) ?? [],
    ...(trace.results.get(conceptId)?.startsWith('selected')
      ? { selectionOrder: reviewOrder.get(conceptId) }
      : {}),
    ...(trace.candidateMinutes.has(conceptId)
      ? { candidateMinutes: trace.candidateMinutes.get(conceptId) }
      : {}),
    exerciseDimensions: [
      ...new Set(
        (trace.exerciseIds.get(conceptId) ?? []).flatMap((exerciseId) => {
          const dimension = content.exercisesById.get(exerciseId)?.dimension;
          return dimension ? [dimension] : [];
        }),
      ),
    ],
    ...(trace.metrics.get(conceptId) ??
      trace.finalMetrics ?? {
        reviewMinutes: 0,
        reviewCap: Math.floor(budgetMinutes * SCHEDULER_CONFIG.weekday.reviewBudgetRatio),
        usedMinutes: 0,
        budget: Math.max(0, budgetMinutes),
        plannedActivityCount: 0,
      }),
  }));
}

export function replan(
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
  remainingBudgetMinutes: number,
  existingActivities: PlannedActivity[],
  kind: SessionKind = 'weekday',
): SessionPlan {
  const inputs = replanInputs(state, content, existingActivities);
  const multistepAlreadyStarted = existingActivities.some(
    (activity) => activity.kind === 'multistep' && activity.status !== 'planned',
  );
  const plan = planSession(
    multistepAlreadyStarted ? { ...inputs.state, multistepsAllowed: false } : inputs.state,
    content,
    now,
    remainingBudgetMinutes,
    kind,
    inputs.excludedLearnConceptIds,
    inputs.coveredReviewConceptIds,
  );
  return {
    activities: [...inputs.inProgress, ...plan.activities],
    reasons: [...inputs.inProgress.map((activity) => activity.reason), ...plan.reasons],
  };
}

export function explainReviewSelectionForReplan(
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
  remainingBudgetMinutes: number,
  existingActivities: PlannedActivity[],
) {
  const inputs = replanInputs(state, content, existingActivities);
  return {
    budget: remainingBudgetMinutes,
    excludedLearnConceptIds: [...inputs.excludedLearnConceptIds],
    coveredReviewConceptIds: [...inputs.coveredReviewConceptIds],
    usedExerciseIds: [...(inputs.state.usedExerciseIds ?? [])],
    results: explainReviewSelection(
      inputs.state,
      content,
      now,
      remainingBudgetMinutes,
      inputs.coveredReviewConceptIds,
      { excludedLearnConceptIds: inputs.excludedLearnConceptIds },
    ),
  };
}

function replanInputs(
  state: SchedulerState,
  content: ContentIndex,
  existingActivities: PlannedActivity[],
) {
  const inProgress = existingActivities.filter(
    (activity) =>
      activity.status === 'in_progress' &&
      (!activity.conceptId || content.conceptsById.get(activity.conceptId)?.status !== 'stub'),
  );
  const completed = existingActivities.filter((activity) => activity.status === 'completed');
  const coveredReviewConceptIds = new Set(
    existingActivities
      .filter(
        (activity) =>
          activity.kind === 'review' &&
          ['in_progress', 'completed', 'skipped'].includes(activity.status ?? ''),
      )
      .flatMap((activity) =>
        activity.exerciseIds.flatMap((exerciseId) => {
          const conceptId = content.exercisesById.get(exerciseId)?.concept;
          return conceptId ? [conceptId] : [];
        }),
      ),
  );
  const usedExerciseIds = [
    ...(state.usedExerciseIds ?? []),
    ...inProgress.flatMap((activity) => activity.exerciseIds),
    ...completed.flatMap((activity) => activity.exerciseIds),
  ];
  const excludedLearnConceptIds = new Set(
    existingActivities.flatMap((activity) =>
      activity.kind === 'learn' &&
      (activity.status === 'in_progress' || activity.status === 'completed') &&
      activity.conceptId
        ? [activity.conceptId]
        : [],
    ),
  );
  return {
    state: {
      ...state,
      usedExerciseIds,
      pendingQuiz: [...inProgress, ...completed].some((activity) => activity.kind === 'mixed_quiz')
        ? undefined
        : (state.pendingQuiz ??
          existingActivities.find(
            (activity) => activity.kind === 'mixed_quiz' && activity.status === 'planned',
          )),
    },
    inProgress,
    excludedLearnConceptIds,
    coveredReviewConceptIds,
  };
}

function shiftLocalDateKey(localDate: string, days: number) {
  const date = new Date(`${localDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

interface DueTopicCoverageContext {
  weights: ReturnType<typeof buildEncompassingIndex>;
  timezone: string;
  nextLocalDay: Date;
  dueCardsByConcept: Map<string, SchedulerState['cards']>;
  topicSpeeds: SchedulerState['topicSpeeds'];
}

function dueTopicCoverageContext(
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
): DueTopicCoverageContext {
  const timezone = state.timezone ?? 'UTC';
  const dueCardsByConcept = new Map<string, SchedulerState['cards']>();
  for (const card of state.cards) {
    if (!isDueToday(card.dueAt, now, timezone)) continue;
    const dueCards = dueCardsByConcept.get(card.conceptId) ?? [];
    dueCards.push(card);
    dueCardsByConcept.set(card.conceptId, dueCards);
  }
  return {
    weights: buildEncompassingIndex(content),
    timezone,
    nextLocalDay: startOfNextCalendarDay(now, timezone),
    dueCardsByConcept,
    topicSpeeds: state.topicSpeeds,
  };
}

function dueTopicsCoveredByWithContext(
  taskConceptId: string,
  now: Date,
  context: DueTopicCoverageContext,
): Set<string> {
  const covered = new Set<string>();
  for (const [dueConceptId, dueCards] of context.dueCardsByConcept) {
    if (dueConceptId === taskConceptId) continue;
    const weight = context.weights.weight(taskConceptId, dueConceptId);
    if (weight <= 0) continue;
    if (
      dueCards.every((card) => {
        if (!card.fsrs) return false;
        const result = implicitRepetition(
          { fsrs: card.fsrs, dueAt: new Date(card.dueAt) },
          {
            weight,
            rating: Rating.Good,
            now,
            timeZone: context.timezone,
            enableFuzz: process.env.NODE_ENV !== 'test',
            speed: context.topicSpeeds?.[dueConceptId],
          },
        );
        return result !== undefined && result.dueAt >= context.nextLocalDay;
      })
    ) {
      covered.add(dueConceptId);
    }
  }
  return covered;
}

export function dueTopicsCoveredBy(
  taskConceptId: string,
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
): Set<string> {
  return dueTopicsCoveredByWithContext(
    taskConceptId,
    now,
    dueTopicCoverageContext(state, content, now),
  );
}

export function learnLookAheadScore(
  conceptId: string,
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
): number {
  const weights = buildEncompassingIndex(content);
  const enableFuzz = process.env.NODE_ENV !== 'test';
  return state.cards.reduce((total, card) => {
    if (!card.fsrs || card.fsrs.state === State.New || card.conceptId === conceptId) return total;
    const weight = weights.weight(conceptId, card.conceptId);
    const speed = state.topicSpeeds?.[card.conceptId] ?? 1;
    if (
      speed !== 1 &&
      !implicitRepetition(
        { fsrs: card.fsrs, dueAt: new Date(card.dueAt) },
        { weight, rating: Rating.Good, now, timeZone: state.timezone ?? 'UTC', enableFuzz, speed },
      )
    ) {
      return total;
    }
    return total + weight * (1 - retrievability(card.fsrs, now, enableFuzz));
  }, 0);
}

function createManualFocusCandidate(
  state: SchedulerState,
  content: ContentIndex,
  conceptId: string,
): Candidate | undefined {
  const concept = content.conceptsById.get(conceptId);
  const lesson = content.lessonsByConcept.get(conceptId);
  const exercise = lesson?.final
    ? content.exercisesById.get(lesson.final)
    : content.exercisesByConcept
        .get(conceptId)
        ?.find((item) => item.role === 'core' || item.role === 'check');
  if (!concept || !exercise) return undefined;
  const priorEvidence = state.mastery.some(
    (record) =>
      record.conceptId === concept.id &&
      (record.inferred || masteryRank(record.state) >= masteryRank('assisted')),
  );
  const kind = lesson ? 'learn' : priorEvidence ? 'practice' : 'learn';
  const reason: ActivityReason = {
    terms: noTerms(),
    summary: 'Manual study override selected from the knowledge map.',
  };
  const plannedMinutes = exercise.est_minutes;
  return {
    activity: {
      kind,
      conceptId: concept.id,
      exerciseIds: [exercise.id],
      plannedMinutes,
      reason,
    },
    score: scoreTerms(reason.terms, plannedMinutes),
    adjustedMinutes: plannedMinutes,
    newConcept: kind === 'learn',
  };
}

function packWeekday(
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
  sessionBudgetMinutes: number,
  excludedLearnConceptIds: ReadonlySet<string> = new Set(),
  excludedReviewConceptIds: ReadonlySet<string> = new Set(),
  reviewSelectionTrace?: ReviewSelectionTrace,
  options: { focusConceptId?: string } = {},
): SessionPlan {
  const focusConceptId = options.focusConceptId;
  const generatedCandidates = generateCandidates(state, content, now, reviewSelectionTrace);
  const focusAllowedLessonConcepts = new Set(
    (state.lessonRuns ?? [])
      .filter(
        (run) =>
          run.status === 'in_progress' ||
          run.status === 'quiz' ||
          (run.status === 'needs_retry' &&
            isLessonRetryReady(
              run.retryAfter ? new Date(run.retryAfter) : undefined,
              (state.remediationFlags ?? []).some(
                (flag) =>
                  flag.conceptId === run.conceptId &&
                  (flag.status === undefined || flag.status === 'open'),
              ),
              now,
            )),
      )
      .map((run) => run.conceptId),
  );
  const candidates = generatedCandidates.filter(
    (candidate) =>
      (candidate.activity.kind !== 'learn' ||
        (!excludedLearnConceptIds.has(candidate.activity.conceptId ?? '') &&
          (!focusConceptId ||
            candidate.activity.conceptId === focusConceptId ||
            focusAllowedLessonConcepts.has(candidate.activity.conceptId ?? '')))) &&
      (candidate.activity.kind !== 'review' ||
        !excludedReviewConceptIds.has(candidate.activity.conceptId ?? '')),
  );
  for (const candidate of generatedCandidates) {
    const conceptId = candidate.activity.conceptId;
    if (
      candidate.activity.kind === 'review' &&
      conceptId &&
      excludedReviewConceptIds.has(conceptId)
    ) {
      reviewSelectionTrace?.results.set(conceptId, 'not_candidate:excludedByReplan');
    }
  }
  const focusCandidate =
    focusConceptId === undefined
      ? undefined
      : (candidates.find(
          (candidate) =>
            candidate.activity.kind === 'learn' && candidate.activity.conceptId === focusConceptId,
        ) ?? createManualFocusCandidate(state, content, focusConceptId));
  const quiz = plannedQuiz(state, sessionBudgetMinutes - (focusCandidate?.adjustedMinutes ?? 0));
  const budget = Math.max(0, sessionBudgetMinutes - (quiz?.plannedMinutes ?? 0));
  const selected: Candidate[] = [];
  let usedMinutes = 0;
  let reviewMinutes = 0;
  const reviewCap = Math.floor(budget * SCHEDULER_CONFIG.weekday.reviewBudgetRatio);
  let newConceptCount = 0;
  const selectedConcepts = new Set<string>();
  const selectedLearnConcepts = new Set<string>();
  let learnBudget = budget;
  const reservedSlots = quiz ? 1 : 0;
  const plannedActivityCount = (items: Candidate[]) =>
    reservedSlots + mixReviewActivities(items, content).length;
  const addRejectionReason = (candidate: Candidate) => {
    const reviewAlongsideLesson =
      candidate.activity.kind === 'review' &&
      Boolean(candidate.activity.conceptId) &&
      selected.some(
        (selectedCandidate) =>
          selectedCandidate.activity.kind === 'learn' &&
          selectedCandidate.activity.conceptId === candidate.activity.conceptId,
      );
    if (plannedActivityCount([...selected, candidate]) > SCHEDULER_CONFIG.weekday.maxActivities)
      return 'maxActivities' as const;
    if (usedMinutes + candidate.adjustedMinutes > budget) return 'budget' as const;
    if (usesSelectedExercise(candidate, selected)) return 'usesSelectedExercise' as const;
    if (
      candidate.activity.conceptId &&
      selectedConcepts.has(candidate.activity.conceptId) &&
      !reviewAlongsideLesson
    )
      return 'selectedConceptConflict' as const;
    return undefined;
  };
  const metrics = () => ({
    reviewMinutes,
    reviewCap,
    usedMinutes,
    budget,
    plannedActivityCount: plannedActivityCount(selected),
  });
  const recordReviewResult = (
    conceptId: string,
    result: ReviewSelectionResult,
    candidate?: Candidate,
    coveringConceptId?: string,
  ) => {
    if (!reviewSelectionTrace) return;
    reviewSelectionTrace.results.set(conceptId, result);
    const isSelected = result === 'selected' || result === 'selected:overdue';
    if (isSelected) {
      reviewSelectionTrace.selectionOrder.push(conceptId);
    }
    if (coveringConceptId) {
      reviewSelectionTrace.coveringConceptIds.set(conceptId, coveringConceptId);
    }
    if (candidate) {
      const exerciseIds = isSelected
        ? [
            ...new Set([
              ...(reviewSelectionTrace.selectedExerciseIds.get(conceptId) ?? []),
              ...candidate.activity.exerciseIds,
            ]),
          ]
        : candidate.activity.exerciseIds;
      if (isSelected) reviewSelectionTrace.selectedExerciseIds.set(conceptId, exerciseIds);
      reviewSelectionTrace.exerciseIds.set(conceptId, exerciseIds);
      reviewSelectionTrace.candidateMinutes.set(conceptId, candidate.adjustedMinutes);
    }
    reviewSelectionTrace.metrics.set(conceptId, metrics());
  };
  const add = (candidate: Candidate) => {
    if (addRejectionReason(candidate)) return false;
    selected.push(candidate);
    usedMinutes += candidate.adjustedMinutes;
    if (candidate.activity.conceptId) selectedConcepts.add(candidate.activity.conceptId);
    if (candidate.activity.kind === 'learn' && candidate.activity.conceptId) {
      selectedLearnConcepts.add(candidate.activity.conceptId);
    }
    return true;
  };
  const canAdd = (candidate: Candidate) => addRejectionReason(candidate) === undefined;
  const timezone = state.timezone ?? 'UTC';
  const localToday = localDateKey(now, timezone);
  const coverageContext = dueTopicCoverageContext(state, content, now);
  const dueConceptIds = new Set(coverageContext.dueCardsByConcept.keys());
  const dueTopicsLeftAfterLowCreditReviews = new Map<string, Set<string>>();
  for (const { conceptId, rating } of state.completedReviewRatingsToday ?? []) {
    if (rating >= Rating.Good) continue;
    const dueTopics = dueTopicsLeftAfterLowCreditReviews.get(conceptId) ?? new Set<string>();
    for (const dueConceptId of dueTopicsCoveredByWithContext(conceptId, now, coverageContext)) {
      dueTopics.add(dueConceptId);
    }
    dueTopicsLeftAfterLowCreditReviews.set(conceptId, dueTopics);
  }
  const dueTopicsByTaskConcept = new Map<string, Set<string>>();
  const hasKeptLessonRun = (conceptId: string) =>
    state.lessonRuns?.some(
      (run) =>
        run.conceptId === conceptId &&
        (run.status === 'in_progress' || run.status === 'quiz' || run.status === 'needs_retry'),
    ) ?? false;
  const learnTaskCanCoverDueReviews = (conceptId: string) =>
    !state.inProgressConceptId ||
    state.inProgressConceptId === conceptId ||
    hasKeptLessonRun(conceptId);
  const coveredByTaskConcept = (conceptId: string) => {
    let covered = dueTopicsByTaskConcept.get(conceptId);
    if (!covered) {
      covered = dueTopicsCoveredByWithContext(conceptId, now, coverageContext);
      for (const dueConceptId of dueTopicsLeftAfterLowCreditReviews.get(conceptId) ?? []) {
        covered.delete(dueConceptId);
      }
      dueTopicsByTaskConcept.set(conceptId, covered);
    }
    return covered;
  };
  const learnLookAheadScores = new Map<string, number>();
  const lookAheadScore = (conceptId: string) => {
    let score = learnLookAheadScores.get(conceptId);
    if (score === undefined) {
      score = learnLookAheadScore(conceptId, state, content, now);
      learnLookAheadScores.set(conceptId, score);
    }
    return score;
  };
  const lessonConceptsStartedToday = new Set(
    (state.lessonRuns ?? []).flatMap((run) => {
      if (!run.startedAt) return [];
      const startedAt = typeof run.startedAt === 'string' ? new Date(run.startedAt) : run.startedAt;
      return localDateKey(startedAt, timezone) === localToday ? [run.conceptId] : [];
    }),
  );
  const interferesWithLearn = (candidate: Candidate) => {
    const conceptId = candidate.activity.conceptId;
    if (candidate.activity.kind !== 'learn' || !conceptId) return false;
    for (const confusableId of content.confusablesById.get(conceptId) ?? []) {
      if (selectedLearnConcepts.has(confusableId) || lessonConceptsStartedToday.has(confusableId)) {
        return true;
      }
    }
    return false;
  };
  const canSelectLearn = (candidate: Candidate) =>
    canAdd(candidate) &&
    usedMinutes + candidate.adjustedMinutes <= learnBudget &&
    !interferesWithLearn(candidate);
  const resumedLessonConcepts = new Set(
    (state.lessonRuns ?? [])
      .filter((run) => run.status === 'in_progress' || run.status === 'quiz')
      .map((run) => run.conceptId),
  );
  const retryEligibleLessonConcepts = new Set(
    (state.lessonRuns ?? [])
      .filter((run) => lessonRetryEligible(state, run.conceptId, now))
      .map((run) => run.conceptId),
  );
  const overdueRetryLessonConcepts = new Set(
    [...retryEligibleLessonConcepts].filter((conceptId) =>
      lessonRetryOverdue(state, conceptId, now),
    ),
  );
  const haltedLessonConcepts = new Set(
    state.lessonRuns
      ?.filter(({ status }) => status === 'needs_retry')
      .map(({ conceptId }) => conceptId),
  );
  const haltedPrereqIds = new Set(
    state.remediationFlags.flatMap(({ conceptId, targetPrereqId, status }) =>
      status !== 'resolved' && targetPrereqId && haltedLessonConcepts.has(conceptId)
        ? [targetPrereqId]
        : [],
    ),
  );
  const priorityRemediation = new Set<Candidate>();
  let checkedPriorityRemediation = false;
  const unfinishedLessonConcepts = new Set([
    ...resumedLessonConcepts,
    ...retryEligibleLessonConcepts,
  ]);
  if (focusCandidate) {
    selected.push(focusCandidate);
    usedMinutes += focusCandidate.adjustedMinutes;
    if (focusCandidate.activity.conceptId) {
      selectedConcepts.add(focusCandidate.activity.conceptId);
      if (focusCandidate.activity.kind === 'learn') {
        selectedLearnConcepts.add(focusCandidate.activity.conceptId);
      }
    }
    if (focusCandidate.newConcept) newConceptCount += 1;
  }
  const courseContexts = schedulerCourseContexts(state, content);
  const courseOrder = new Map(courseContexts.map((course, index) => [course.course.id, index]));
  const compareLearnCandidates = (left: Candidate, right: Candidate) => {
    const leftInProgress = left.activity.conceptId === state.inProgressConceptId;
    const rightInProgress = right.activity.conceptId === state.inProgressConceptId;
    if (leftInProgress !== rightInProgress) return leftInProgress ? -1 : 1;
    const leftResumed = resumedLessonConcepts.has(left.activity.conceptId ?? '');
    const rightResumed = resumedLessonConcepts.has(right.activity.conceptId ?? '');
    if (leftResumed !== rightResumed) return leftResumed ? -1 : 1;
    const outlineOrder = compareOutlinePosition(
      left.activity.conceptId ?? '',
      right.activity.conceptId ?? '',
      content,
      left.courseId ?? state.activeCourseId,
    );
    const existingOrder =
      (courseOrder.get(left.courseId ?? '') ?? Infinity) -
        (courseOrder.get(right.courseId ?? '') ?? Infinity) ||
      outlineOrder ||
      right.score - left.score;
    if (existingOrder !== 0) return existingOrder;
    const leftConceptId = left.activity.conceptId ?? '';
    const rightConceptId = right.activity.conceptId ?? '';
    const leftFresh =
      left.newConcept &&
      !resumedLessonConcepts.has(leftConceptId) &&
      !retryEligibleLessonConcepts.has(leftConceptId);
    const rightFresh =
      right.newConcept &&
      !resumedLessonConcepts.has(rightConceptId) &&
      !retryEligibleLessonConcepts.has(rightConceptId);
    if (leftFresh && rightFresh) {
      return lookAheadScore(rightConceptId) - lookAheadScore(leftConceptId);
    }
    return 0;
  };
  for (const candidate of candidates
    .filter(
      (entry) =>
        entry.activity.kind === 'learn' &&
        entry.activity.conceptId &&
        (resumedLessonConcepts.has(entry.activity.conceptId) ||
          overdueRetryLessonConcepts.has(entry.activity.conceptId)),
    )
    .sort(compareLearnCandidates)) {
    if (newConceptCount >= SCHEDULER_CONFIG.weekday.maxNewConcepts) break;
    const conceptId = candidate.activity.conceptId;
    if (conceptId && overdueRetryLessonConcepts.has(conceptId) && !checkedPriorityRemediation) {
      checkedPriorityRemediation = true;
      for (const review of candidates
        .filter(
          ({ remediation, activity }) =>
            remediation && activity.conceptId && haltedPrereqIds.has(activity.conceptId),
        )
        .sort((left, right) => right.score - left.score)) {
        if (!add(review)) continue;
        priorityRemediation.add(review);
        reviewMinutes += review.adjustedMinutes;
        if (review.activity.conceptId)
          recordReviewResult(review.activity.conceptId, 'selected:overdue', review);
      }
    }
    const added =
      conceptId && overdueRetryLessonConcepts.has(conceptId)
        ? canSelectLearn(candidate) && add(candidate)
        : add(candidate);
    if (added) newConceptCount += 1;
  }
  let selectedMultisteps = 0;
  const dimensionKeysForExercises = (exerciseIds: readonly string[]) =>
    exerciseIds.flatMap((exerciseId) => {
      const exercise = content.exercisesById.get(exerciseId);
      return exercise ? [`${exercise.concept}/${exercise.dimension}`] : [];
    });
  const selectedReviewDimensions = new Set(
    selected
      .filter(({ activity }) => activity.kind === 'review')
      .flatMap(({ activity }) => dimensionKeysForExercises(activity.exerciseIds)),
  );
  const remediationReviewDimensions = new Set(
    candidates.flatMap(({ activity, remediation }) =>
      remediation && activity.kind === 'review'
        ? dimensionKeysForExercises(activity.exerciseIds)
        : [],
    ),
  );
  const multistepReviewDimensions = new Set<string>();
  for (const candidate of candidates.filter(({ activity }) => activity.kind === 'multistep')) {
    if (selectedMultisteps >= SCHEDULER_CONFIG.multistep.maxPerSession) break;
    const dimensionKeys = dimensionKeysForExercises(candidate.activity.exerciseIds);
    if (
      dimensionKeys.some(
        (key) => selectedReviewDimensions.has(key) || remediationReviewDimensions.has(key),
      )
    ) {
      continue;
    }
    if (reviewMinutes + candidate.adjustedMinutes > reviewCap) continue;
    if (add(candidate)) {
      selectedMultisteps += 1;
      reviewMinutes += candidate.adjustedMinutes;
      for (const key of dimensionKeys) {
        selectedReviewDimensions.add(key);
        multistepReviewDimensions.add(key);
      }
    }
  }

  const reviewCandidateDetails = candidates
    .map((candidate, index) => ({ candidate, index }))
    .filter(({ candidate }) => candidate.activity.kind === 'review')
    .flatMap((entry) => {
      const originalExerciseIds = entry.candidate.activity.exerciseIds;
      const exerciseIds = entry.candidate.remediation
        ? originalExerciseIds
        : originalExerciseIds.filter((exerciseId) => {
            const exercise = content.exercisesById.get(exerciseId);
            return (
              !exercise ||
              !multistepReviewDimensions.has(`${exercise.concept}/${exercise.dimension}`)
            );
          });
      if (exerciseIds.length === 0) return [];
      const keptRatio = exerciseIds.length / originalExerciseIds.length;
      const candidate =
        exerciseIds.length === originalExerciseIds.length
          ? entry.candidate
          : {
              ...entry.candidate,
              activity: {
                ...entry.candidate.activity,
                exerciseIds,
                plannedMinutes: Math.ceil(entry.candidate.activity.plannedMinutes * keptRatio),
              },
              adjustedMinutes: Math.ceil(entry.candidate.adjustedMinutes * keptRatio),
            };
      const dimensions = new Set(
        exerciseIds.flatMap((exerciseId) => {
          const dimension = content.exercisesById.get(exerciseId)?.dimension;
          return dimension ? [dimension] : [];
        }),
      );
      const includedCards = state.cards.filter(
        (card) =>
          card.conceptId === candidate.activity.conceptId &&
          dimensions.has(card.dimension) &&
          isDueToday(card.dueAt, now, timezone),
      );
      const earliestDueAt =
        includedCards.length > 0
          ? Math.min(...includedCards.map((card) => Date.parse(card.dueAt)))
          : undefined;
      const currentRetrievability =
        includedCards.length > 0
          ? Math.min(...includedCards.map((card) => card.retrievability ?? 0.9))
          : undefined;
      const candidateForRanking =
        candidate === entry.candidate
          ? candidate
          : (() => {
              const originalDimensions = new Set(
                originalExerciseIds.flatMap((exerciseId) => {
                  const dimension = content.exercisesById.get(exerciseId)?.dimension;
                  return dimension ? [dimension] : [];
                }),
              );
              const originalCards = state.cards.filter(
                (card) =>
                  card.conceptId === candidate.activity.conceptId &&
                  originalDimensions.has(card.dimension) &&
                  isDueToday(card.dueAt, now, timezone),
              );
              const terms = {
                ...candidate.activity.reason.terms,
                review:
                  candidate.activity.reason.terms.review -
                  reviewCardPriority(originalCards, now) +
                  reviewCardPriority(includedCards, now),
                cost: -candidate.adjustedMinutes / 10,
              };
              return {
                ...candidate,
                activity: {
                  ...candidate.activity,
                  reason: { ...candidate.activity.reason, terms },
                },
                score: scoreTerms(terms, candidate.adjustedMinutes),
              };
            })();
      return [
        {
          ...entry,
          candidate: candidateForRanking,
          earliestDueAt,
          currentRetrievability,
          overdue:
            candidateForRanking.remediation === true ||
            (earliestDueAt !== undefined &&
              localDateKey(new Date(earliestDueAt), timezone) <= shiftLocalDateKey(localToday, -2)),
        },
      ];
    });
  const byUrgency = (
    left: (typeof reviewCandidateDetails)[number],
    right: (typeof reviewCandidateDetails)[number],
  ) =>
    right.candidate.activity.reason.terms.review - left.candidate.activity.reason.terms.review ||
    right.candidate.score - left.candidate.score ||
    left.index - right.index;
  const learnCandidates = candidates
    .filter((candidate) => candidate.activity.kind === 'learn')
    .filter((candidate) => candidate.activity.conceptId !== focusConceptId)
    .filter((candidate) => !unfinishedLessonConcepts.has(candidate.activity.conceptId ?? ''));
  const selectedLearnCoversDueConcept = (dueConceptId: string) =>
    selected.some(
      (candidate) =>
        candidate.activity.kind === 'learn' &&
        candidate.activity.conceptId &&
        learnTaskCanCoverDueReviews(candidate.activity.conceptId) &&
        coveredByTaskConcept(candidate.activity.conceptId).has(dueConceptId),
    );
  let reservedReviewMinutes = reviewMinutes;
  let reservedMinutes = 0;
  let fallbackReservation: Candidate | undefined;
  let fallbackReservationMinutes = 0;
  for (const detail of [...reviewCandidateDetails].sort(
    (left, right) =>
      right.candidate.activity.reason.terms.review - left.candidate.activity.reason.terms.review ||
      right.candidate.score - left.candidate.score ||
      left.index - right.index,
  )) {
    const candidate = detail.candidate;
    if (priorityRemediation.has(candidate)) continue;
    if (!candidate.remediation && !dueConceptIds.has(candidate.activity.conceptId ?? '')) {
      continue;
    }
    if (
      candidate.activity.conceptId &&
      selectedLearnCoversDueConcept(candidate.activity.conceptId)
    ) {
      continue;
    }
    const fitsReviewCap =
      candidate.remediation ||
      detail.overdue ||
      reservedReviewMinutes + candidate.adjustedMinutes <= reviewCap;
    if (fitsReviewCap && usedMinutes + reservedMinutes + candidate.adjustedMinutes <= budget) {
      reservedReviewMinutes += candidate.adjustedMinutes;
      reservedMinutes += candidate.adjustedMinutes;
    }
  }
  if (reservedReviewMinutes === 0) {
    fallbackReservation = [...reviewCandidateDetails]
      .filter(
        ({ candidate }) =>
          !candidate.remediation &&
          candidate.activity.conceptId &&
          dueConceptIds.has(candidate.activity.conceptId) &&
          !selectedLearnCoversDueConcept(candidate.activity.conceptId),
      )
      .sort(byUrgency)
      .find(
        ({ candidate }) => usedMinutes + reservedMinutes + candidate.adjustedMinutes <= budget,
      )?.candidate;
    if (fallbackReservation) {
      fallbackReservationMinutes = fallbackReservation.adjustedMinutes;
      reservedReviewMinutes += fallbackReservationMinutes;
      reservedMinutes += fallbackReservationMinutes;
    }
  }
  learnBudget = Math.max(0, budget - reservedMinutes);
  const reviewCoverageForConcept = (conceptId: string | null | undefined) => {
    if (!conceptId) return new Set<string>();
    const covered = new Set(coveredByTaskConcept(conceptId));
    if (dueConceptIds.has(conceptId)) covered.add(conceptId);
    return covered;
  };
  const canSelectWithFallbackReservation = (candidate: Candidate) => {
    const conceptId = candidate.activity.conceptId;
    const fallbackConceptId = fallbackReservation?.activity.conceptId;
    if (
      candidate.activity.kind !== 'learn' ||
      !conceptId ||
      !fallbackConceptId ||
      fallbackReservationMinutes <= 0
    ) {
      return false;
    }
    const fallbackCoverage = reviewCoverageForConcept(fallbackConceptId);
    const lessonCoverage = coveredByTaskConcept(conceptId);
    return (
      learnTaskCanCoverDueReviews(conceptId) &&
      [...fallbackCoverage].every((dueConceptId) => lessonCoverage.has(dueConceptId)) &&
      usedMinutes + candidate.adjustedMinutes <= learnBudget + fallbackReservationMinutes &&
      canAdd(candidate) &&
      !interferesWithLearn(candidate)
    );
  };
  const canSelectFreshLearn = (candidate: Candidate) =>
    !dueConceptIds.has(candidate.activity.conceptId ?? '') &&
    (canSelectLearn(candidate) || canSelectWithFallbackReservation(candidate));
  const releaseFallbackReservation = () => {
    reservedMinutes -= fallbackReservationMinutes;
    learnBudget += fallbackReservationMinutes;
    reservedReviewMinutes = 0;
    fallbackReservation = undefined;
    fallbackReservationMinutes = 0;
  };
  const candidatesByCourse = new Map<string, Candidate[]>();
  for (const candidate of learnCandidates) {
    if (!candidate.courseId) continue;
    const group = candidatesByCourse.get(candidate.courseId) ?? [];
    group.push(candidate);
    candidatesByCourse.set(candidate.courseId, group);
  }
  for (const group of candidatesByCourse.values()) group.sort(compareLearnCandidates);
  const isSupplementalCandidate = (candidate: Candidate) =>
    content.conceptsById.get(candidate.activity.conceptId ?? '')?.supplemental === true;
  const eligibleCandidatesForCourse = (course: SchedulerCourseContext, supplemental: boolean) =>
    (candidatesByCourse.get(course.course.id) ?? []).filter(
      (candidate) =>
        isSupplementalCandidate(candidate) === supplemental && canSelectFreshLearn(candidate),
    );
  const coursesBySubject = groupSchedulerCoursesBySubject(courseContexts, content);
  const subjectOrder = new Map(
    (content.curriculum?.subjects ?? []).map((subject, position) => [subject.id, position]),
  );
  const selectedLearnMinutesBySubject = new Map<string, number>();
  const subjectRecentMinutes = recentLearnMinutesForSubjects(state, coursesBySubject);
  for (const supplemental of [false, true]) {
    while (newConceptCount < SCHEDULER_CONFIG.weekday.maxNewConcepts) {
      const frontCourseBySubject = new Map<string, SchedulerCourseContext>();
      for (const [subjectId, courses] of coursesBySubject) {
        const frontCourse = courses.find(
          (course) => eligibleCandidatesForCourse(course, supplemental).length > 0,
        );
        if (frontCourse) frontCourseBySubject.set(subjectId, frontCourse);
      }
      const nextSubject = [...frontCourseBySubject.keys()]
        .filter((subjectId) => {
          const course = frontCourseBySubject.get(subjectId);
          return course && eligibleCandidatesForCourse(course, supplemental).length > 0;
        })
        .sort(
          (left, right) =>
            (subjectRecentMinutes.get(left) ?? 0) +
              (selectedLearnMinutesBySubject.get(left) ?? 0) -
              ((subjectRecentMinutes.get(right) ?? 0) +
                (selectedLearnMinutesBySubject.get(right) ?? 0)) ||
            (subjectOrder.get(left) ?? Infinity) - (subjectOrder.get(right) ?? Infinity),
        )[0];
      if (!nextSubject) break;
      const nextCourse = frontCourseBySubject.get(nextSubject);
      if (!nextCourse) break;
      const nextCandidates = candidatesByCourse.get(nextCourse.course.id) ?? [];
      const eligibleCandidates = eligibleCandidatesForCourse(nextCourse, supplemental);
      const selectedUnits = new Set(
        selected.flatMap((selectedCandidate) => {
          const conceptId = selectedCandidate.activity.conceptId;
          if (
            selectedCandidate.activity.kind !== 'learn' ||
            selectedCandidate.courseId !== nextCourse.course.id ||
            !conceptId
          ) {
            return [];
          }
          const unit = nextCourse.unitPositions.get(conceptId);
          return unit === undefined ? [] : [unit];
        }),
      );
      const candidate =
        eligibleCandidates.find((entry) => {
          const conceptId = entry.activity.conceptId;
          const unit = conceptId ? nextCourse.unitPositions.get(conceptId) : undefined;
          return unit !== undefined && !selectedUnits.has(unit);
        }) ?? eligibleCandidates[0];
      if (!candidate) break;
      if (!canSelectLearn(candidate)) {
        if (!canSelectWithFallbackReservation(candidate)) break;
        releaseFallbackReservation();
      }
      if (!canSelectLearn(candidate) || !add(candidate)) break;
      newConceptCount += 1;
      selectedLearnMinutesBySubject.set(
        nextSubject,
        (selectedLearnMinutesBySubject.get(nextSubject) ?? 0) + candidate.activity.plannedMinutes,
      );
      nextCandidates.splice(nextCandidates.indexOf(candidate), 1);
    }
  }

  for (const candidate of candidates
    .filter(
      (entry) =>
        entry.activity.kind === 'learn' &&
        entry.activity.conceptId &&
        retryEligibleLessonConcepts.has(entry.activity.conceptId) &&
        !overdueRetryLessonConcepts.has(entry.activity.conceptId),
    )
    .sort(compareLearnCandidates)) {
    if (newConceptCount >= SCHEDULER_CONFIG.weekday.maxNewConcepts) break;
    if (canSelectLearn(candidate) && add(candidate)) newConceptCount += 1;
  }

  const coveredBy = new Map<string, string>();
  for (const candidate of selected) {
    const taskConceptId = candidate.activity.conceptId;
    if (
      candidate.activity.kind !== 'learn' ||
      !taskConceptId ||
      !learnTaskCanCoverDueReviews(taskConceptId)
    ) {
      continue;
    }
    for (const dueConceptId of coveredByTaskConcept(taskConceptId)) {
      if (!coveredBy.has(dueConceptId)) coveredBy.set(dueConceptId, taskConceptId);
    }
  }

  const allReviewDetails = [...reviewCandidateDetails];
  const knownReviewConcepts = new Set(
    allReviewDetails.map(({ candidate }) => candidate.activity.conceptId),
  );
  for (const candidate of candidates) {
    const conceptId = candidate.activity.conceptId;
    if (
      candidate.activity.kind !== 'review' ||
      candidate.remediation ||
      !conceptId ||
      dueConceptIds.has(conceptId) ||
      knownReviewConcepts.has(conceptId)
    ) {
      continue;
    }
    const covered = coveredByTaskConcept(conceptId);
    if ([...covered].filter((dueId) => !coveredBy.has(dueId)).length < 2) continue;
    allReviewDetails.push({
      candidate,
      index: allReviewDetails.length + reviewCandidateDetails.length,
      earliestDueAt: undefined,
      currentRetrievability: undefined,
      overdue: false,
    });
    knownReviewConcepts.add(conceptId);
  }

  for (const dueConceptId of dueConceptIds) {
    const coveringConceptId = coveredBy.get(dueConceptId);
    const dueCandidate = reviewCandidateDetails.find(
      ({ candidate }) => candidate.activity.conceptId === dueConceptId,
    )?.candidate;
    if (coveringConceptId && dueCandidate && !dueCandidate.remediation) {
      recordReviewResult(dueConceptId, 'covered', dueCandidate, coveringConceptId);
    }
  }

  const uncoveredDueConcepts = new Set([...dueConceptIds].filter((id) => !coveredBy.has(id)));
  const reviewCoverage = (candidate: Candidate) =>
    reviewCoverageForConcept(candidate.activity.conceptId);
  const rankReviewDetails = (
    details: typeof reviewCandidateDetails,
    uncovered: ReadonlySet<string>,
  ) =>
    details
      .map((entry) => ({
        ...entry,
        newlyCovered: [...reviewCoverage(entry.candidate)].filter((id) => uncovered.has(id)).length,
      }))
      .sort((left, right) => {
        const remediationOrder =
          Number(right.candidate.remediation === true) -
          Number(left.candidate.remediation === true);
        if (remediationOrder !== 0) return remediationOrder;
        if (left.overdue !== right.overdue) return left.overdue ? -1 : 1;
        if (left.overdue && right.overdue) {
          return (
            (left.earliestDueAt ?? Infinity) - (right.earliestDueAt ?? Infinity) ||
            (left.currentRetrievability ?? Infinity) - (right.currentRetrievability ?? Infinity) ||
            left.index - right.index
          );
        }
        if (right.newlyCovered !== left.newlyCovered) return right.newlyCovered - left.newlyCovered;
        return byUrgency(left, right);
      });
  const candidatesToSelect = [...allReviewDetails];
  while (candidatesToSelect.length > 0) {
    const ranked = rankReviewDetails(candidatesToSelect, uncoveredDueConcepts);
    const next = ranked[0];
    if (!next) break;
    const candidate = next.candidate;
    const conceptId = candidate.activity.conceptId;
    const candidateIndex = candidatesToSelect.findIndex((entry) => entry.candidate === candidate);
    if (candidateIndex >= 0) candidatesToSelect.splice(candidateIndex, 1);
    if (!conceptId) continue;
    const covering = coveredBy.get(conceptId);
    if (covering && !candidate.remediation) {
      recordReviewResult(conceptId, 'covered', candidate, covering);
      continue;
    }
    if (candidate.remediation) {
      if (!priorityRemediation.has(candidate)) {
        const rejectionReason = addRejectionReason(candidate);
        if (rejectionReason) {
          recordReviewResult(conceptId, `rejected:${rejectionReason}`, candidate);
          continue;
        }
        if (!add(candidate)) continue;
        reviewMinutes += candidate.adjustedMinutes;
        recordReviewResult(conceptId, next.overdue ? 'selected:overdue' : 'selected', candidate);
      }
      for (const dueId of reviewCoverage(candidate)) {
        uncoveredDueConcepts.delete(dueId);
        coveredBy.set(dueId, conceptId);
      }
      continue;
    }
    if (!dueConceptIds.has(conceptId) && next.newlyCovered < 2) {
      recordReviewResult(conceptId, 'rejected:other', candidate);
      continue;
    }
    if (next.newlyCovered < 1) {
      recordReviewResult(conceptId, 'rejected:other', candidate);
      continue;
    }
    if (reviewMinutes + candidate.adjustedMinutes > reviewCap && !next.overdue) {
      recordReviewResult(conceptId, 'rejected:reviewMinuteCap', candidate);
      continue;
    }
    const rejectionReason = addRejectionReason(candidate);
    if (rejectionReason) {
      recordReviewResult(conceptId, `rejected:${rejectionReason}`, candidate);
      continue;
    }
    if (add(candidate)) {
      reviewMinutes += candidate.adjustedMinutes;
      recordReviewResult(conceptId, next.overdue ? 'selected:overdue' : 'selected', candidate);
      for (const dueId of reviewCoverage(candidate)) {
        uncoveredDueConcepts.delete(dueId);
        coveredBy.set(dueId, conceptId);
      }
    }
  }

  if (!selected.some((candidate) => candidate.activity.kind === 'review')) {
    const fallbackReview = [...reviewCandidateDetails]
      .filter(
        ({ candidate }) =>
          candidate.activity.conceptId &&
          dueConceptIds.has(candidate.activity.conceptId) &&
          uncoveredDueConcepts.has(candidate.activity.conceptId),
      )
      .sort(byUrgency)
      .find(
        ({ candidate, overdue }) =>
          canAdd(candidate) &&
          (selectedMultisteps === 0 ||
            candidate.remediation ||
            overdue ||
            reviewMinutes + candidate.adjustedMinutes <= reviewCap),
      )?.candidate;
    if (fallbackReview && add(fallbackReview)) {
      reviewMinutes += fallbackReview.adjustedMinutes;
      for (const dueId of reviewCoverage(fallbackReview)) {
        uncoveredDueConcepts.delete(dueId);
        if (fallbackReview.activity.conceptId) {
          coveredBy.set(dueId, fallbackReview.activity.conceptId);
        }
      }
      if (fallbackReview.activity.conceptId) {
        recordReviewResult(fallbackReview.activity.conceptId, 'selected', fallbackReview);
      }
    }
  }

  const otherCandidates = candidates
    .filter((candidate) => !['review', 'learn'].includes(candidate.activity.kind))
    .filter((candidate) => candidate.activity.kind !== 'multistep')
    .sort((left, right) => right.score - left.score);
  for (const candidate of otherCandidates) add(candidate);

  const taskCoversDueTopic = (candidate: Candidate, dueConceptId: string) => {
    const taskConceptId = candidate.activity.conceptId;
    if (!taskConceptId) return false;
    if (candidate.activity.kind === 'learn') {
      return (
        learnTaskCanCoverDueReviews(taskConceptId) &&
        coveredByTaskConcept(taskConceptId).has(dueConceptId)
      );
    }
    return candidate.activity.kind === 'review' && reviewCoverage(candidate).has(dueConceptId);
  };
  const pruneCoveredReviews = () => {
    for (const candidate of [...selected]) {
      if (
        candidate.activity.kind !== 'review' ||
        candidate.remediation ||
        !candidate.activity.conceptId
      ) {
        continue;
      }
      const dueTopics = reviewCoverage(candidate);
      if (dueTopics.size === 0) continue;
      const otherTasks = selected.filter((other) => other !== candidate);
      const coveringConceptByDueTopic = new Map<string, string>();
      for (const dueConceptId of dueTopics) {
        const coveringTask = otherTasks.find((other) => taskCoversDueTopic(other, dueConceptId));
        if (coveringTask?.activity.conceptId) {
          coveringConceptByDueTopic.set(dueConceptId, coveringTask.activity.conceptId);
        }
      }
      if (coveringConceptByDueTopic.size !== dueTopics.size) continue;
      const candidateIndex = selected.indexOf(candidate);
      if (candidateIndex < 0) continue;
      selected.splice(candidateIndex, 1);
      usedMinutes -= candidate.adjustedMinutes;
      reviewMinutes -= candidate.adjustedMinutes;
      const coveringConceptId =
        coveringConceptByDueTopic.get(candidate.activity.conceptId) ??
        coveringConceptByDueTopic.values().next().value;
      recordReviewResult(candidate.activity.conceptId, 'covered', candidate, coveringConceptId);
      return true;
    }
    return false;
  };
  const refreshUncoveredDueConcepts = () => {
    for (const dueConceptId of dueConceptIds) {
      if (selected.some((candidate) => taskCoversDueTopic(candidate, dueConceptId))) {
        uncoveredDueConcepts.delete(dueConceptId);
      } else {
        uncoveredDueConcepts.add(dueConceptId);
      }
    }
  };
  const dueReviewCandidates = reviewCandidateDetails.filter(
    ({ candidate }) =>
      candidate.activity.conceptId && dueConceptIds.has(candidate.activity.conceptId),
  );
  const recordCoveredDueTopic = (dueConceptId: string, coveringCandidate: Candidate) => {
    const coveringConceptId = coveringCandidate.activity.conceptId;
    if (!coveringConceptId || coveringConceptId === dueConceptId) return;
    const dueCandidate = dueReviewCandidates.find(
      ({ candidate }) => candidate.activity.conceptId === dueConceptId,
    )?.candidate;
    if (!dueCandidate) return;
    const latestResult = reviewSelectionTrace?.results.get(dueConceptId);
    if (latestResult === 'selected' || latestResult === 'selected:overdue') return;
    recordReviewResult(dueConceptId, 'covered', dueCandidate, coveringConceptId);
  };
  const recordCoveredDueTopicsFromSelected = () => {
    for (const dueConceptId of dueConceptIds) {
      const coveringCandidate = selected.find(
        (candidate) =>
          candidate.activity.conceptId !== dueConceptId &&
          taskCoversDueTopic(candidate, dueConceptId),
      );
      if (coveringCandidate) recordCoveredDueTopic(dueConceptId, coveringCandidate);
    }
  };
  while (pruneCoveredReviews()) {
    refreshUncoveredDueConcepts();
    recordCoveredDueTopicsFromSelected();
    const attempted = new Set<Candidate>();
    while (true) {
      const candidatesToRefill = dueReviewCandidates.filter(({ candidate }) => {
        const conceptId = candidate.activity.conceptId;
        return (
          conceptId &&
          !attempted.has(candidate) &&
          !selected.includes(candidate) &&
          uncoveredDueConcepts.has(conceptId) &&
          !selected.some((other) => taskCoversDueTopic(other, conceptId))
        );
      });
      const next = rankReviewDetails(candidatesToRefill, uncoveredDueConcepts)[0];
      if (!next) break;
      const candidate = next.candidate;
      const conceptId = candidate.activity.conceptId;
      if (!conceptId) break;
      attempted.add(candidate);
      if (
        !candidate.remediation &&
        reviewMinutes + candidate.adjustedMinutes > reviewCap &&
        !next.overdue
      ) {
        recordReviewResult(conceptId, 'rejected:reviewMinuteCap', candidate);
        continue;
      }
      const rejectionReason = addRejectionReason(candidate);
      if (rejectionReason) {
        recordReviewResult(conceptId, `rejected:${rejectionReason}`, candidate);
        continue;
      }
      if (!add(candidate)) continue;
      reviewMinutes += candidate.adjustedMinutes;
      recordReviewResult(conceptId, next.overdue ? 'selected:overdue' : 'selected', candidate);
      for (const dueId of reviewCoverage(candidate)) {
        uncoveredDueConcepts.delete(dueId);
        coveredBy.set(dueId, conceptId);
        recordCoveredDueTopic(dueId, candidate);
      }
    }
  }

  for (const candidate of selected.filter(({ activity }) => activity.kind === 'multistep')) {
    const exerciseIdsByConcept = new Map<string, string[]>();
    for (const exerciseId of candidate.activity.exerciseIds) {
      const conceptId = content.exercisesById.get(exerciseId)?.concept;
      if (!conceptId) continue;
      const exerciseIds = exerciseIdsByConcept.get(conceptId) ?? [];
      exerciseIds.push(exerciseId);
      exerciseIdsByConcept.set(conceptId, exerciseIds);
    }
    for (const [conceptId, exerciseIds] of exerciseIdsByConcept) {
      recordReviewResult(conceptId, 'selected', {
        ...candidate,
        activity: { ...candidate.activity, exerciseIds },
      });
    }
  }

  selected.sort((left, right) => {
    const priority = (candidate: Candidate) => {
      const conceptId = candidate.activity.conceptId ?? '';
      if (
        focusConceptId &&
        conceptId === focusConceptId &&
        (candidate.activity.kind === 'learn' || candidate.activity.kind === 'practice')
      ) {
        return -1;
      }
      if (candidate.activity.kind === 'learn' && resumedLessonConcepts.has(conceptId)) return 0;
      if (priorityRemediation.has(candidate)) return 1;
      if (candidate.activity.kind === 'learn' && overdueRetryLessonConcepts.has(conceptId))
        return 2;
      if (candidate.activity.kind === 'review') return 3;
      if (candidate.activity.kind === 'learn' && retryEligibleLessonConcepts.has(conceptId)) {
        return 5;
      }
      return candidate.activity.kind === 'learn' ? 4 : 6;
    };
    return priority(left) - priority(right);
  });
  const mixedReviewCandidates = mixReviewActivities(selected, content);
  const optionalActivities = optionalProjectAndPaperActivities(
    state,
    content,
    Math.max(0, budget - usedMinutes),
    reservedSlots + mixedReviewCandidates.length,
    selected.find((candidate) => candidate.activity.kind === 'learn')?.courseId,
  );
  const activities = [
    ...mixedReviewCandidates.map((candidate) => candidate.activity),
    ...optionalActivities,
  ];
  if (reviewSelectionTrace) {
    reviewSelectionTrace.finalMetrics = {
      ...metrics(),
      plannedActivityCount: reservedSlots + activities.length,
    };
  }
  const plan = quiz ? [quiz, ...activities] : activities;
  return { activities: plan, reasons: plan.map((activity) => activity.reason) };
}

function optionalProjectAndPaperActivities(
  state: SchedulerState,
  content: ContentIndex,
  budget: number,
  activityCount: number,
  courseId?: string,
): PlannedActivity[] {
  if (
    budget <= 0 ||
    activityCount >= SCHEDULER_CONFIG.weekday.maxActivities ||
    state.studyCourseIds.length === 0
  )
    return [];
  const courseContext = fallbackCourseContext(state, content, courseId);
  if (!courseContext) return [];
  const currentUnit = courseContext.course.units[courseContext.currentUnit - 1];
  const hasUnreadPaper = (currentUnit?.papers ?? []).some(
    (paperId) => !state.completedPaperIds.includes(paperId),
  );
  const paperMinutes = hasUnreadPaper ? Math.min(90, budget) : 0;
  const activities: PlannedActivity[] = [];
  let remainingMinutes = budget;
  if (paperMinutes >= 30) {
    activities.push({
      kind: 'paper',
      exerciseIds: [],
      plannedMinutes: paperMinutes,
      reason: staticReason(`Optional paper for ${courseContext.unitTitle}.`),
    });
    remainingMinutes -= paperMinutes;
  }
  const masteryByKey = new Map(
    state.mastery.map((record) => [masteryKey(record.conceptId, record.dimension), record]),
  );
  const lessonRuns = state.lessonRuns ?? [];
  const availableProjects = content.projects.filter((project) =>
    projectReady(project, masteryByKey, lessonRuns, content),
  );
  const courseProjectIds = courseContext.course.units
    .slice(0, courseContext.currentUnit)
    .flatMap((unit) => (unit.project ? [unit.project] : []));
  const activeProjectIds = new Set(courseProjectIds);
  const preferredProjectId =
    state.currentProjectId && activeProjectIds.has(state.currentProjectId)
      ? state.currentProjectId
      : currentUnit?.project;
  const currentProject =
    availableProjects.find((project) => project.id === preferredProjectId)?.id ??
    [...courseProjectIds]
      .reverse()
      .find(
        (projectId) =>
          availableProjects.some((project) => project.id === projectId) &&
          !state.projectProgress.some(
            (item) => item.projectId === projectId && item.status === 'completed',
          ),
      );
  const projectDone =
    currentProject &&
    state.projectProgress.some(
      (item) => item.projectId === currentProject && item.status === 'completed',
    );
  if (
    currentProject &&
    !projectDone &&
    remainingMinutes > 0 &&
    activityCount + activities.length < SCHEDULER_CONFIG.weekday.maxActivities
  ) {
    activities.push({
      kind: 'lab',
      projectId: currentProject,
      exerciseIds: [],
      plannedMinutes: remainingMinutes,
      reason: staticReason(`Lab activity references project ${currentProject}.`),
    });
  }
  return activities;
}
