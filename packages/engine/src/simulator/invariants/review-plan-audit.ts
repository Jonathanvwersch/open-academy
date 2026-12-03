import type { ContentIndex } from '../../course/types.js';
import { isDueToday } from '../../memory/fsrs.js';
import { SCHEDULER_CONFIG } from '../../planner/config.js';
import { explainReviewSelection } from '../../planner/scheduler.js';
import type { ReviewSelectionExplanation, SchedulerState } from '../../planner/types.js';
import type { ProfileRuntime, SimActivity } from '../runtime-types.js';
import { isReviewActivity } from '../runtime-types.js';
import { addViolation, markChecked } from './audit-support.js';
import {
  activityDueCoverage,
  dueMultistepTopicsAtSelection,
  dueTopicsCoveredByForAudit,
} from './review-coverage.js';
import {
  p16HasOverduePrecedenceViolation,
  p17ReviewFitsRemaining,
  p19HasEarlyReviewViolation,
  requireP17ReviewMinutes,
  reviewOverdueDaysForAudit,
  selectedReviewConceptsForAudit,
} from './review-plan.js';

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
  // The planner chooses a multistep as a unit. Its other required parts may be early.
  for (const activity of selectedPlanActivities.filter(({ kind }) => kind === 'multistep')) {
    const duePartTopics = dueMultistepTopicsAtSelection(activity, state, content, now);
    if (!duePartTopics) continue;
    markChecked(runtime, 'P19');
    if (duePartTopics.size < SCHEDULER_CONFIG.multistep.minimumDueTopics) {
      addViolation(runtime, day, 'P19', activity.multistepId ?? activity.id, [], {
        courseId,
        evidenceConceptIds: [...duePartTopics],
        details: `multistep tested only ${duePartTopics.size} due topics`,
      });
    }
  }
  const reviewConceptIds = selectedPlanActivities
    .filter(({ kind }) => kind === 'review')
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
