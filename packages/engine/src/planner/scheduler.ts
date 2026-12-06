import type { ContentIndex } from '../course/types.js';
import { isDueToday } from '../memory/fsrs.js';
import { SCHEDULER_CONFIG } from './config.js';
import { packWeekday } from './pack-weekday.js';
import type { SessionKind } from './session-budget.js';
import type {
  PlannedActivity,
  ReviewSelectionExplanation,
  ReviewSelectionTrace,
  SchedulerState,
  SessionPlan,
} from './types.js';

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
    result:
      trace.results.get(conceptId) ??
      (state.reviewsPaused ? 'not_candidate:reviewsPaused' : 'rejected:other'),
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
