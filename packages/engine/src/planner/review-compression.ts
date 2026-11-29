import type { ContentIndex } from '../course/types.js';
import { SCHEDULER_CONFIG } from './config.js';
import type { Candidate } from './types.js';

export function mixReviewActivities(selected: Candidate[], content: ContentIndex): Candidate[] {
  const selectedLearnConcepts = new Set(
    selected.flatMap((candidate) =>
      candidate.activity.kind === 'learn' && candidate.activity.conceptId
        ? [candidate.activity.conceptId]
        : [],
    ),
  );
  const mergeableReviews = selected.flatMap((candidate, index) =>
    candidate.activity.kind === 'review' &&
    candidate.activity.conceptId &&
    !selectedLearnConcepts.has(candidate.activity.conceptId)
      ? [{ candidate, index }]
      : [],
  );
  if (mergeableReviews.length < 2) return selected;

  const reviewsByCourse = new Map<string, typeof mergeableReviews>();
  for (const review of [...mergeableReviews].sort(
    (left, right) => right.candidate.score - left.candidate.score || left.index - right.index,
  )) {
    const courseId = review.candidate.courseId ?? review.candidate.activity.reason.courseId ?? '';
    const courseReviews = reviewsByCourse.get(courseId) ?? [];
    courseReviews.push(review);
    reviewsByCourse.set(courseId, courseReviews);
  }

  const roundRobinReviews = [];
  while (true) {
    let addedReview = false;
    for (const courseReviews of reviewsByCourse.values()) {
      const review = courseReviews.shift();
      if (review) {
        roundRobinReviews.push(review);
        addedReview = true;
      }
    }
    if (!addedReview) break;
  }

  const groupCount = Math.ceil(
    roundRobinReviews.length / SCHEDULER_CONFIG.weekday.mixedReviewTopics,
  );
  const groupSize = Math.floor(roundRobinReviews.length / groupCount);
  const largerGroups = roundRobinReviews.length % groupCount;
  const mergedByReview = new Map<Candidate, Candidate>();
  let offset = 0;
  for (let groupIndex = 0; groupIndex < groupCount; groupIndex += 1) {
    const size = groupSize + (groupIndex < largerGroups ? 1 : 0);
    const group = roundRobinReviews.slice(offset, offset + size);
    offset += size;
    const firstReview = group[0]?.candidate;
    if (!firstReview) continue;
    const reviews = group.map(({ candidate }) => candidate);
    const remediationReason = reviews.find(({ activity }) =>
      activity.reason.summary.includes(' before retrying '),
    )?.activity.reason.summary;
    const titles = reviews.map(
      ({ activity }) =>
        content.conceptsById.get(activity.conceptId ?? '')?.title ?? activity.conceptId ?? '',
    );
    const firstReason = firstReview.activity.reason;
    const merged: Candidate = {
      activity: {
        kind: 'review',
        conceptId: null,
        exerciseIds: interleaveReviewExercises(
          reviews.map(({ activity }) => ({
            topicId: activity.conceptId ?? '',
            exerciseIds: activity.exerciseIds,
          })),
        ),
        plannedMinutes: reviews.reduce(
          (minutes, review) => minutes + review.activity.plannedMinutes,
          0,
        ),
        reason: {
          topicIds: reviews.flatMap(({ activity }) =>
            activity.conceptId ? [activity.conceptId] : [],
          ),
          terms: {
            ...firstReason.terms,
            review: Math.max(...reviews.map((review) => review.activity.reason.terms.review)),
          },
          summary: remediationReason ?? `Mixed review: ${titles.join(', ')}.`,
        },
      },
      score: Math.max(...reviews.map((review) => review.score)),
      adjustedMinutes: reviews.reduce((minutes, review) => minutes + review.adjustedMinutes, 0),
      newConcept: false,
    };
    for (const review of reviews) mergedByReview.set(review, merged);
  }

  const result: Candidate[] = [];
  const emitted = new Set<Candidate>();
  for (const candidate of selected) {
    const merged = mergedByReview.get(candidate);
    if (!merged) {
      result.push(candidate);
    } else if (!emitted.has(merged)) {
      result.push(merged);
      emitted.add(merged);
    }
  }
  return result;
}

export function interleaveReviewExercises(
  reviews: Array<{ topicId: string; exerciseIds: string[] }>,
): string[] {
  const exerciseIds: string[] = [];
  const remaining = reviews.map((review) => ({
    ...review,
    nextIndex: 0,
  }));
  let previousTopicId: string | undefined;
  while (remaining.some((review) => review.nextIndex < review.exerciseIds.length)) {
    const available = remaining
      .filter(
        (review) =>
          review.nextIndex < review.exerciseIds.length && review.topicId !== previousTopicId,
      )
      .sort(
        (left, right) =>
          right.exerciseIds.length - right.nextIndex - (left.exerciseIds.length - left.nextIndex) ||
          reviews.findIndex((review) => review.topicId === left.topicId) -
            reviews.findIndex((review) => review.topicId === right.topicId),
      );
    const selected =
      available[0] ??
      remaining
        .filter((review) => review.nextIndex < review.exerciseIds.length)
        .sort(
          (left, right) =>
            reviews.findIndex((review) => review.topicId === left.topicId) -
            reviews.findIndex((review) => review.topicId === right.topicId),
        )[0];
    if (!selected) break;
    const exerciseId = selected.exerciseIds[selected.nextIndex];
    if (exerciseId) exerciseIds.push(exerciseId);
    selected.nextIndex += 1;
    previousTopicId = selected.topicId;
  }
  return exerciseIds;
}
