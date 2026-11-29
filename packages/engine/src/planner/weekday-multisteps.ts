import type { ContentIndex } from '../course/types.js';
import { SCHEDULER_CONFIG } from './config.js';
import type { Candidate } from './types.js';
import type { WeekdayPacking } from './weekday-packing.js';

export function multistepIdOf(reason: unknown): string | undefined {
  if (typeof reason !== 'object' || reason === null) return undefined;
  const id = (reason as { multistepId?: unknown }).multistepId;
  return typeof id === 'string' ? id : undefined;
}

export function selectMultisteps(
  candidates: Candidate[],
  content: ContentIndex,
  { selected, minutes, reviewCap, add }: WeekdayPacking,
) {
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
    if (minutes.reviewMinutes + candidate.adjustedMinutes > reviewCap) continue;
    if (add(candidate)) {
      selectedMultisteps += 1;
      minutes.reviewMinutes += candidate.adjustedMinutes;
      for (const key of dimensionKeys) {
        selectedReviewDimensions.add(key);
        multistepReviewDimensions.add(key);
      }
    }
  }
  return { selectedMultisteps, multistepReviewDimensions };
}

export function recordMultistepReviews(
  content: ContentIndex,
  { selected, recordReviewResult }: WeekdayPacking,
) {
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
}
