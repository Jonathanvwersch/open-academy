import type { ContentIndex } from '../../course/types.js';
import { isDueToday } from '../../memory/fsrs.js';
import { lessonRetryOverdue } from '../../planner/course-context.js';
import { adjustedMinutesForLearnerPace } from '../../planner/minute-budget.js';
import type { ReviewSelectionExplanation, SchedulerState } from '../../planner/types.js';
import type { SimulationRetryDecisionEvidence } from '../report-types.js';
import { isReviewActivity, type SimActivity } from '../runtime-types.js';
import {
  p10PreservedActivityMinutes,
  p10RetryFitsCapacity,
  p10SchedulerPriorityLessonMinutes,
} from './review-plan.js';

export function retryDecisionEvidence(
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
  budgetMinutes: number,
  eligibleConceptIds: ReadonlySet<string>,
  activities: SimActivity[],
  explanations: ReviewSelectionExplanation[],
  carriedOverActivityIds: ReadonlySet<string> = new Set(),
): SimulationRetryDecisionEvidence[] {
  const dueConceptIds = new Set(
    state.cards
      .filter((card) => isDueToday(card.dueAt, now, state.timezone ?? 'UTC'))
      .map((card) => card.conceptId),
  );
  const haltedLessonIds = new Set(
    state.lessonRuns
      ?.filter(({ status }) => status === 'needs_retry')
      .map(({ conceptId }) => conceptId),
  );
  for (const flag of state.remediationFlags) {
    if (flag.status !== 'resolved' && flag.targetPrereqId && haltedLessonIds.has(flag.conceptId)) {
      dueConceptIds.add(flag.targetPrereqId);
    }
  }
  const preservedInProgressMinutes = p10PreservedActivityMinutes(
    activities,
    carriedOverActivityIds,
  );
  const preservedReviewConceptIds = new Set(
    activities
      .filter(
        (activity) =>
          isReviewActivity(activity) &&
          carriedOverActivityIds.has(activity.id) &&
          (activity.status === 'in_progress' || activity.status === 'completed'),
      )
      .flatMap((activity) =>
        activity.exerciseIds.flatMap((exerciseId) => {
          const conceptId = content.exercisesById.get(exerciseId)?.concept;
          return conceptId ? [conceptId] : [];
        }),
      ),
  );
  const reservedDueReviews = explanations
    .filter(
      (explanation) =>
        dueConceptIds.has(explanation.conceptId) &&
        !preservedReviewConceptIds.has(explanation.conceptId) &&
        (explanation.result === 'selected' || explanation.result === 'selected:overdue'),
    )
    .map((explanation) => {
      return {
        conceptId: explanation.conceptId,
        plannedMinutes: explanation.candidateMinutes ?? 0,
        explanationResult: explanation.result,
        ...(explanation.candidateMinutes !== undefined
          ? { candidateMinutes: explanation.candidateMinutes }
          : {}),
        reviewCap: explanation.reviewCap,
        reviewMinutes: explanation.reviewMinutes,
        overdueBypass: explanation.result === 'selected:overdue',
      };
    });
  const reservedDueReviewMinutes = reservedDueReviews.reduce(
    (total, review) => total + review.plannedMinutes,
    0,
  );
  const remainingCapacityMinutes =
    budgetMinutes - preservedInProgressMinutes - reservedDueReviewMinutes;
  const lessonRunsByConcept = new Map(
    (state.lessonRuns ?? []).map((run) => [run.conceptId, run] as const),
  );

  return (state.lessonRuns ?? []).flatMap((run) => {
    if (run.status !== 'needs_retry' || !run.retryAfter) return [];
    const retryAfter = run.retryAfter instanceof Date ? run.retryAfter : new Date(run.retryAfter);
    if (retryAfter.getTime() > now.getTime()) return [];
    const concept = content.conceptsById.get(run.conceptId);
    const candidateMinutes = concept
      ? adjustedMinutesForLearnerPace(concept.est_minutes, state.actualEstimateRatio)
      : null;
    const priorityMinutes = p10SchedulerPriorityLessonMinutes(
      state,
      run.conceptId,
      now,
      activities,
      carriedOverActivityIds,
    );
    const remainingAfterSchedulerPriorityMinutes =
      remainingCapacityMinutes - priorityMinutes.totalMinutes;

    return [
      {
        conceptId: run.conceptId,
        retryAfter: retryAfter.toISOString(),
        retryAfterPassed: true,
        overduePriority: lessonRetryOverdue(state, run.conceptId, now),
        eligible: eligibleConceptIds.has(run.conceptId),
        candidateMinutes,
        preservedInProgressMinutes,
        reservedDueReviewMinutes,
        remainingCapacityMinutes,
        fitsRemainingCapacity:
          candidateMinutes === null
            ? null
            : p10RetryFitsCapacity(
                candidateMinutes,
                budgetMinutes,
                preservedInProgressMinutes,
                reservedDueReviewMinutes,
                0,
              ),
        priorityRetryMinutes: priorityMinutes.overdueRetryMinutes,
        priorityResumedLessonMinutes: priorityMinutes.resumedLessonMinutes,
        priorityFocusLessonMinutes: priorityMinutes.focusLessonMinutes,
        remainingAfterSchedulerPriorityMinutes,
        fitsSchedulerCapacity: p10RetryFitsCapacity(
          candidateMinutes,
          budgetMinutes,
          preservedInProgressMinutes,
          reservedDueReviewMinutes,
          priorityMinutes.totalMinutes,
        ),
        reservedDueReviews,
        selectedInstead: activities
          .filter((activity) => activity.kind !== 'learn' || activity.conceptId !== run.conceptId)
          .map((activity) => {
            const selectedRun = activity.conceptId
              ? lessonRunsByConcept.get(activity.conceptId)
              : undefined;
            return {
              kind: activity.kind,
              conceptId: activity.conceptId ?? null,
              plannedMinutes: activity.plannedMinutes,
              ...(activity.status ? { status: activity.status } : {}),
              ...(selectedRun
                ? {
                    retryStatus: selectedRun.status,
                    ...(selectedRun.retryAfter
                      ? {
                          retryAfter:
                            selectedRun.retryAfter instanceof Date
                              ? selectedRun.retryAfter.toISOString()
                              : selectedRun.retryAfter,
                        }
                      : {}),
                  }
                : {}),
              overduePriority:
                selectedRun?.status === 'needs_retry' &&
                lessonRetryOverdue(state, selectedRun.conceptId, now),
            };
          }),
      },
    ];
  });
}
