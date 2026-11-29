import type { ContentIndex } from '../course/types.js';
import { usesSelectedExercise } from './candidate-support.js';
import { SCHEDULER_CONFIG } from './config.js';
import { mixReviewActivities } from './review-compression.js';
import type {
  Candidate,
  PlannedActivity,
  ReviewSelectionResult,
  ReviewSelectionTrace,
} from './types.js';

export function createWeekdayPacking(
  content: ContentIndex,
  sessionBudgetMinutes: number,
  quiz: PlannedActivity | undefined,
  reviewSelectionTrace?: ReviewSelectionTrace,
) {
  const budget = Math.max(0, sessionBudgetMinutes - (quiz?.plannedMinutes ?? 0));
  const selected: Candidate[] = [];
  const minutes = { usedMinutes: 0, reviewMinutes: 0 };
  const reviewCap = Math.floor(budget * SCHEDULER_CONFIG.weekday.reviewBudgetRatio);
  const selectedConcepts = new Set<string>();
  const selectedLearnConcepts = new Set<string>();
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
    if (minutes.usedMinutes + candidate.adjustedMinutes > budget) return 'budget' as const;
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
    reviewMinutes: minutes.reviewMinutes,
    reviewCap,
    usedMinutes: minutes.usedMinutes,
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
    minutes.usedMinutes += candidate.adjustedMinutes;
    if (candidate.activity.conceptId) selectedConcepts.add(candidate.activity.conceptId);
    if (candidate.activity.kind === 'learn' && candidate.activity.conceptId) {
      selectedLearnConcepts.add(candidate.activity.conceptId);
    }
    return true;
  };
  const canAdd = (candidate: Candidate) => addRejectionReason(candidate) === undefined;
  return {
    selected,
    minutes,
    budget,
    reviewCap,
    reservedSlots,
    selectedConcepts,
    selectedLearnConcepts,
    metrics,
    recordReviewResult,
    add,
    canAdd,
    addRejectionReason,
  };
}

export type WeekdayPacking = ReturnType<typeof createWeekdayPacking>;
