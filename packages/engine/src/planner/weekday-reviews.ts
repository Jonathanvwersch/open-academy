import type { ContentIndex } from '../course/types.js';
import { isDueToday } from '../memory/fsrs.js';
import { localDateKey } from '../progress/xp.js';
import { scoreTerms } from './candidate-support.js';
import { reviewCardPriority } from './review-candidates.js';
import type { Candidate, ReviewSelectionTrace, SchedulerState } from './types.js';
import type { WeekdayCoverage } from './weekday-coverage.js';
import type { WeekdayPacking } from './weekday-packing.js';

function shiftLocalDateKey(localDate: string, days: number) {
  const date = new Date(`${localDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function trimReviewCandidates(
  candidates: Candidate[],
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
  localToday: string,
  multistepReviewDimensions: ReadonlySet<string>,
) {
  const timezone = state.timezone ?? 'UTC';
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
  return reviewCandidateDetails;
}

export type ReviewCandidateDetails = ReturnType<typeof trimReviewCandidates>;

export const byUrgency = (
  left: ReviewCandidateDetails[number],
  right: ReviewCandidateDetails[number],
) =>
  right.candidate.activity.reason.terms.review - left.candidate.activity.reason.terms.review ||
  right.candidate.score - left.candidate.score ||
  left.index - right.index;

const rankReviewDetails = (
  details: ReviewCandidateDetails,
  uncovered: ReadonlySet<string>,
  reviewCoverage: WeekdayCoverage['reviewCoverage'],
) =>
  details
    .map((entry) => ({
      ...entry,
      newlyCovered: [...reviewCoverage(entry.candidate)].filter((id) => uncovered.has(id)).length,
    }))
    .sort((left, right) => {
      const remediationOrder =
        Number(right.candidate.remediation === true) - Number(left.candidate.remediation === true);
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

export function selectRankedReviews(
  candidates: Candidate[],
  reviewCandidateDetails: ReviewCandidateDetails,
  priorityRemediation: ReadonlySet<Candidate>,
  { selected, minutes, reviewCap, add, addRejectionReason, recordReviewResult }: WeekdayPacking,
  {
    dueConceptIds,
    learnTaskCanCoverDueReviews,
    coveredByTaskConcept,
    reviewCoverage,
  }: WeekdayCoverage,
) {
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
  const candidatesToSelect = [...allReviewDetails];
  while (candidatesToSelect.length > 0) {
    const ranked = rankReviewDetails(candidatesToSelect, uncoveredDueConcepts, reviewCoverage);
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
        minutes.reviewMinutes += candidate.adjustedMinutes;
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
    if (minutes.reviewMinutes + candidate.adjustedMinutes > reviewCap && !next.overdue) {
      recordReviewResult(conceptId, 'rejected:reviewMinuteCap', candidate);
      continue;
    }
    const rejectionReason = addRejectionReason(candidate);
    if (rejectionReason) {
      recordReviewResult(conceptId, `rejected:${rejectionReason}`, candidate);
      continue;
    }
    if (add(candidate)) {
      minutes.reviewMinutes += candidate.adjustedMinutes;
      recordReviewResult(conceptId, next.overdue ? 'selected:overdue' : 'selected', candidate);
      for (const dueId of reviewCoverage(candidate)) {
        uncoveredDueConcepts.delete(dueId);
        coveredBy.set(dueId, conceptId);
      }
    }
  }
  return { coveredBy, uncoveredDueConcepts };
}

export function selectFallbackReviews(
  reviewCandidateDetails: ReviewCandidateDetails,
  selectedMultisteps: number,
  { coveredBy, uncoveredDueConcepts }: ReturnType<typeof selectRankedReviews>,
  { selected, minutes, reviewCap, add, canAdd, recordReviewResult }: WeekdayPacking,
  { dueConceptIds, reviewCoverage }: WeekdayCoverage,
) {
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
            minutes.reviewMinutes + candidate.adjustedMinutes <= reviewCap),
      )?.candidate;
    if (fallbackReview && add(fallbackReview)) {
      minutes.reviewMinutes += fallbackReview.adjustedMinutes;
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
}

export function pruneAndRefillReviews(
  reviewCandidateDetails: ReviewCandidateDetails,
  { coveredBy, uncoveredDueConcepts }: ReturnType<typeof selectRankedReviews>,
  { selected, minutes, reviewCap, add, addRejectionReason, recordReviewResult }: WeekdayPacking,
  {
    dueConceptIds,
    learnTaskCanCoverDueReviews,
    coveredByTaskConcept,
    reviewCoverage,
  }: WeekdayCoverage,
  reviewSelectionTrace?: ReviewSelectionTrace,
) {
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
      minutes.usedMinutes -= candidate.adjustedMinutes;
      minutes.reviewMinutes -= candidate.adjustedMinutes;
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
      const next = rankReviewDetails(candidatesToRefill, uncoveredDueConcepts, reviewCoverage)[0];
      if (!next) break;
      const candidate = next.candidate;
      const conceptId = candidate.activity.conceptId;
      if (!conceptId) break;
      attempted.add(candidate);
      if (
        !candidate.remediation &&
        minutes.reviewMinutes + candidate.adjustedMinutes > reviewCap &&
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
      minutes.reviewMinutes += candidate.adjustedMinutes;
      recordReviewResult(conceptId, next.overdue ? 'selected:overdue' : 'selected', candidate);
      for (const dueId of reviewCoverage(candidate)) {
        uncoveredDueConcepts.delete(dueId);
        coveredBy.set(dueId, conceptId);
        recordCoveredDueTopic(dueId, candidate);
      }
    }
  }
}
