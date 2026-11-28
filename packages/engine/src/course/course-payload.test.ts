import { fileURLToPath } from 'node:url';
import { beforeAll, expect, it } from 'vitest';
import { MAXIMUM_INTERVAL_DAYS, newReviewCard } from '../memory/fsrs.js';
import { initialMastery } from '../memory/types.js';
import type { StoredReviewCard } from '../store/learner-store.js';
import type { LessonRun } from '../store/lesson-store.js';
import { buildCoursePayload } from './course-payload.js';
import { loadContentFromDirectory } from './load.js';
import type { Dimension } from './schemas.js';
import type { ContentIndex } from './types.js';

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
let content: ContentIndex;

beforeAll(async () => {
  content = await loadContentFromDirectory(
    fileURLToPath(new URL('../../../../tests/fixtures/content', import.meta.url)),
  );
});

function vectorDimensions(): Dimension[] {
  const concept = content.conceptsById.get('vectors');
  if (!concept) throw new Error('Missing vectors fixture');
  return concept.dimensions;
}

function vectorMastery(state: 'assisted' | 'retained') {
  return vectorDimensions().map((dimension) => ({
    ...initialMastery('vectors', dimension),
    state,
  }));
}

function reviewCard(
  dimension: Dimension,
  lastReviewAt: Date | null,
  dueAt: Date,
  suspendedAt: Date | null = null,
): StoredReviewCard {
  return {
    id: `vectors-${dimension}`,
    conceptId: 'vectors',
    dimension,
    fsrs: newReviewCard(lastReviewAt ?? dueAt),
    dueAt,
    lastReviewAt,
    reps: 1,
    lapses: 0,
    suspendedAt,
  };
}

function vectorTopic(
  cards: readonly StoredReviewCard[],
  mastery = vectorMastery('assisted'),
  runs: LessonRun[] = [],
  placedOutConcepts: ReadonlySet<string> = new Set(),
) {
  const payload = buildCoursePayload(
    content,
    'fixture-course',
    mastery,
    runs,
    undefined,
    undefined,
    placedOutConcepts,
    undefined,
    undefined,
    undefined,
    cards,
  );
  const topic = payload.units
    .flatMap((unit) => unit.topics)
    .find(({ conceptId }) => conceptId === 'vectors');
  if (!topic) throw new Error('Missing vectors topic');
  return topic;
}

it('uses baseline mastery and the earliest due date for a short review gap', () => {
  const lastReviewAt = new Date('2026-01-01T12:00:00.000Z');
  const dueAt = new Date('2026-01-11T12:00:00.000Z');
  const [dimension] = vectorDimensions();
  if (!dimension) throw new Error('Missing vectors dimension');

  expect(vectorTopic([reviewCard(dimension, lastReviewAt, dueAt)])).toMatchObject({
    mastery: 'Baseline mastery',
    nextReviewAt: dueAt.toISOString(),
  });
});

it('uses full mastery when every review gap reaches the maximum interval', () => {
  const lastReviewAt = new Date('2026-01-01T12:00:00.000Z');
  const dueAt = new Date(lastReviewAt.getTime() + MAXIMUM_INTERVAL_DAYS * DAY_MS);
  const cards = vectorDimensions()
    .slice(0, 2)
    .map((dimension) => reviewCard(dimension, lastReviewAt, dueAt));

  expect(vectorTopic(cards).mastery).toBe('Full mastery');
});

it('allows one hour of slack below the maximum interval', () => {
  const lastReviewAt = new Date('2026-01-01T12:00:00.000Z');
  const dueAt = new Date(lastReviewAt.getTime() + MAXIMUM_INTERVAL_DAYS * DAY_MS - HOUR_MS);
  const [dimension] = vectorDimensions();
  if (!dimension) throw new Error('Missing vectors dimension');

  expect(vectorTopic([reviewCard(dimension, lastReviewAt, dueAt)]).mastery).toBe('Full mastery');
});

it('keeps baseline mastery when one of two review gaps is short', () => {
  const lastReviewAt = new Date('2026-01-01T12:00:00.000Z');
  const dimensions = vectorDimensions();
  const [firstDimension, secondDimension] = dimensions;
  if (!firstDimension || !secondDimension) throw new Error('Missing vectors dimensions');
  const shortDueAt = new Date(lastReviewAt.getTime() + 10 * DAY_MS);
  const longDueAt = new Date(lastReviewAt.getTime() + MAXIMUM_INTERVAL_DAYS * DAY_MS);
  const topic = vectorTopic([
    reviewCard(firstDimension, lastReviewAt, longDueAt),
    reviewCard(secondDimension, lastReviewAt, shortDueAt),
  ]);

  expect(topic).toMatchObject({
    mastery: 'Baseline mastery',
    nextReviewAt: shortDueAt.toISOString(),
  });
});

it('ignores suspended review cards when determining mastery and the next review', () => {
  const lastReviewAt = new Date('2026-01-01T12:00:00.000Z');
  const dimensions = vectorDimensions();
  const [activeDimension, suspendedDimension] = dimensions;
  if (!activeDimension || !suspendedDimension) throw new Error('Missing vectors dimensions');
  const activeDueAt = new Date(lastReviewAt.getTime() + MAXIMUM_INTERVAL_DAYS * DAY_MS);
  const suspendedDueAt = new Date(lastReviewAt.getTime() + 10 * DAY_MS);

  expect(
    vectorTopic([
      reviewCard(activeDimension, lastReviewAt, activeDueAt),
      reviewCard(suspendedDimension, lastReviewAt, suspendedDueAt, new Date()),
    ]),
  ).toMatchObject({
    mastery: 'Full mastery',
    nextReviewAt: activeDueAt.toISOString(),
  });
});

it('uses baseline mastery and no next review when a placed-out topic has no cards', () => {
  const topic = vectorTopic([], vectorMastery('assisted'), [], new Set(['vectors']));

  expect(topic).toMatchObject({
    status: 'complete',
    placedOut: true,
    mastery: 'Baseline mastery',
  });
  expect(topic).not.toHaveProperty('nextReviewAt');
});

it('shows retained as proficient for an incomplete topic', () => {
  const run = {
    conceptId: 'vectors',
    status: 'in_progress',
  } as LessonRun;

  expect(vectorTopic([], vectorMastery('retained'), [run])).toMatchObject({
    status: 'in_progress',
    mastery: 'Proficient',
  });
});

it('does not give full mastery to a card without a last review date', () => {
  const [dimension] = vectorDimensions();
  if (!dimension) throw new Error('Missing vectors dimension');
  const dueAt = new Date('2026-03-02T12:00:00.000Z');

  expect(vectorTopic([reviewCard(dimension, null, dueAt)]).mastery).toBe('Baseline mastery');
});
