import { newReviewCard, scheduleReview } from '@open-academy/engine/internal/memory/fsrs';
import type { SchedulerState } from '@open-academy/engine/internal/planner/types';
import { compressionPlanEvidence } from '@open-academy/engine/internal/simulator/invariants/compression-plan';
import { dueMultistepTopicsAtSelection } from '@open-academy/engine/internal/simulator/invariants/review-coverage';
import { Rating, State } from 'ts-fsrs';
import { expect, test } from 'vitest';
import { loadContentFixture } from '../content-test-utils.js';

function reviewCard(dueAt: string) {
  const reviewedAt = new Date('2025-12-01T12:00:00.000Z');
  const due = new Date(dueAt);
  return {
    ...scheduleReview(newReviewCard(reviewedAt), reviewedAt, Rating.Good, 'UTC', false).card,
    state: State.Review,
    stability: 30,
    due,
  };
}

test('P12 keeps the fixed parts of a multistep when another task also covers one', async () => {
  const now = new Date('2026-01-01T15:00:00.000Z');
  const card = reviewCard(now.toISOString());
  const state: SchedulerState = {
    activeCourseId: 'maths-for-ml',
    studyCourseIds: ['maths-for-ml'],
    recentLearnMinutesByConcept: {},
    mastery: [],
    cards: [{ conceptId: 'matrices', dimension: 'math', dueAt: now.toISOString(), fsrs: card }],
    reviewedTodayConceptIds: [],
    recentAttempts: [],
    exerciseLastSeen: new Map(),
    remediationFlags: [],
    projectProgress: [],
    completedPaperIds: [],
    startDate: '2026-01-01',
  };
  const activities = [
    {
      id: 'prerequisite',
      kind: 'multistep',
      conceptId: 'matrices',
      exerciseIds: ['mat-product-entry'],
      status: 'planned',
    },
    {
      id: 'covering-review',
      kind: 'review',
      conceptId: 'rank-span',
      exerciseIds: ['rspp-rank-fixed'],
      status: 'planned',
    },
  ] as const;
  const execution = activities.map((activity) => ({
    ...activity,
    exerciseIds: [...activity.exerciseIds],
  }));
  const content = await loadContentFixture();
  const result = compressionPlanEvidence(state, content, now, execution, 'home');
  expect([...result.redundantReviews]).toEqual([]);
  expect(result.coveredSkips).toBe(0);
});

test('P19 counts distinct due topics in the dimensions a multistep tests', async () => {
  const now = new Date('2026-01-01T15:00:00.000Z');
  const content = await loadContentFixture();
  const ids = ['mat-product-entry', 'mat-product-entry', 'rspp-rank-fixed'];
  const activity = { exerciseIds: ids, progress: {} };
  const card = (
    conceptId: string,
    dimension: 'math' | 'conceptual',
    dueAt = now.toISOString(),
  ) => ({ conceptId, dimension, dueAt, fsrs: reviewCard(dueAt) });
  const cards = [
    card('matrices', 'math'),
    card('rank-span', 'conceptual'),
    card('rank-span', 'math', '2026-01-03T15:00:00.000Z'),
  ];
  expect(dueMultistepTopicsAtSelection(activity, { cards }, content, now)).toEqual(
    new Set(['matrices']),
  );
  const resumed = { ...activity, progress: { completedExerciseIds: ['mat-product-entry'] } };
  expect(dueMultistepTopicsAtSelection(resumed, { cards }, content, now)).toBeUndefined();
  cards.push(card('rank-span', 'math'));
  expect(dueMultistepTopicsAtSelection(activity, { cards }, content, now)).toEqual(
    new Set(['matrices', 'rank-span']),
  );
});
