import { fileURLToPath } from 'node:url';
import { beforeAll, expect, it, vi } from 'vitest';
import { MAXIMUM_INTERVAL_DAYS, newReviewCard } from '../memory/fsrs.js';
import { initialMastery } from '../memory/types.js';
import type { CourseStore } from '../store/course-store.js';
import type { StoredReviewCard } from '../store/learner-store.js';
import type { LessonRun } from '../store/lesson-store.js';
import { buildCoursePayload } from './course-payload-build.js';
import { CourseReader } from './course-reader.js';
import { loadContentFromDirectory } from './load.js';
import type { Dimension } from './schemas.js';
import type { ContentIndex } from './types.js';

const DAY_MS = 86_400_000;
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
  stability = 1,
): StoredReviewCard {
  return {
    id: `vectors-${dimension}`,
    conceptId: 'vectors',
    dimension,
    fsrs: { ...newReviewCard(lastReviewAt ?? dueAt), stability },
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

it('uses baseline mastery for low stability and shows the earliest due date', () => {
  const lastReviewAt = new Date('2026-01-01T12:00:00.000Z');
  const dueAt = new Date('2026-01-11T12:00:00.000Z');
  const [dimension] = vectorDimensions();
  if (!dimension) throw new Error('Missing vectors dimension');

  expect(vectorTopic([reviewCard(dimension, lastReviewAt, dueAt)])).toMatchObject({
    mastery: 'Baseline mastery',
    nextReviewAt: dueAt.toISOString(),
  });
});

it('uses full mastery when every active card reaches the maximum stability', () => {
  const lastReviewAt = new Date('2026-01-01T12:00:00.000Z');
  const dueAt = new Date(lastReviewAt.getTime() + MAXIMUM_INTERVAL_DAYS * DAY_MS);
  const cards = vectorDimensions()
    .slice(0, 2)
    .map((dimension, index) =>
      reviewCard(dimension, index === 0 ? null : lastReviewAt, dueAt, null, MAXIMUM_INTERVAL_DAYS),
    );

  expect(vectorTopic(cards).mastery).toBe('Full mastery');
});

it('uses baseline mastery when stability is just below the maximum', () => {
  const lastReviewAt = new Date('2026-01-01T12:00:00.000Z');
  const dueAt = new Date(lastReviewAt.getTime() + MAXIMUM_INTERVAL_DAYS * DAY_MS);
  const [dimension] = vectorDimensions();
  if (!dimension) throw new Error('Missing vectors dimension');

  expect(vectorTopic([reviewCard(dimension, lastReviewAt, dueAt, null, 59.9)]).mastery).toBe(
    'Baseline mastery',
  );
});

it('keeps baseline mastery when one of two cards has short stability', () => {
  const lastReviewAt = new Date('2026-01-01T12:00:00.000Z');
  const dimensions = vectorDimensions();
  const [firstDimension, secondDimension] = dimensions;
  if (!firstDimension || !secondDimension) throw new Error('Missing vectors dimensions');
  const shortDueAt = new Date(lastReviewAt.getTime() + 10 * DAY_MS);
  const longDueAt = new Date(lastReviewAt.getTime() + MAXIMUM_INTERVAL_DAYS * DAY_MS);
  const topic = vectorTopic([
    reviewCard(firstDimension, lastReviewAt, longDueAt, null, MAXIMUM_INTERVAL_DAYS),
    reviewCard(secondDimension, lastReviewAt, shortDueAt, null, 59.9),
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
      reviewCard(activeDimension, lastReviewAt, activeDueAt, null, MAXIMUM_INTERVAL_DAYS),
      reviewCard(suspendedDimension, lastReviewAt, suspendedDueAt, new Date(), 1),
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

it('completes a course when all authored topics are complete despite a stub topic', async () => {
  const course = content.coursesById.get('fixture-course');
  if (!course) throw new Error('Missing fixture course');
  expect(content.conceptsById.get('matrix-products')?.status).toBe('stub');
  const authoredTopicIds = course.units
    .flatMap((unit) => unit.concepts)
    .filter((conceptId) => content.conceptsById.get(conceptId)?.status !== 'stub');
  const runs = authoredTopicIds.map(
    (conceptId) => ({ conceptId, status: 'completed' }) as LessonRun,
  );
  const payload = buildCoursePayload(content, course.id, [], runs, undefined, undefined, new Set());
  const progress = payload.courses.find(({ id }) => id === course.id);
  const writeEnrollments = vi.fn(async () => {});
  const store = {
    listEnrollments: vi.fn(async () => []),
    writeEnrollments,
  } as unknown as CourseStore;
  const now = new Date('2026-01-01T12:00:00.000Z');
  const reader = new CourseReader(store, {
    userId: 'learner',
    content,
    timeZone: 'UTC',
    now: () => now,
  });

  expect(progress).toMatchObject({
    topicsDone: authoredTopicIds.length,
    topicsTotal: authoredTopicIds.length,
  });
  expect(payload.units.flatMap((unit) => unit.topics.map((topic) => topic.conceptId))).toContain(
    'matrix-products',
  );
  await reader.completePayloadCourses(payload, now);

  expect(writeEnrollments).toHaveBeenCalledWith(
    'learner',
    expect.objectContaining({
      kind: 'complete',
      courseIds: expect.arrayContaining([course.id]),
      now,
    }),
  );
});

it('reactivates a completed course that has an incomplete authored topic', async () => {
  const course = content.coursesById.get('fixture-course');
  if (!course) throw new Error('Missing fixture course');
  const writeEnrollments = vi.fn(async () => {});
  const store = {
    listEnrollments: vi.fn(async () => [{ courseId: course.id, status: 'completed' }]),
    writeEnrollments,
  } as unknown as CourseStore;
  const now = new Date('2026-01-01T12:00:00.000Z');
  const reader = new CourseReader(store, {
    userId: 'learner',
    content,
    timeZone: 'UTC',
    now: () => now,
  });
  const payload = buildCoursePayload(content, course.id, [], [], undefined, undefined, new Set());

  await reader.completePayloadCourses(payload, now);

  expect(writeEnrollments).toHaveBeenCalledWith('learner', {
    kind: 'set_status',
    courseIds: [course.id],
    status: 'active',
    completedAt: null,
    ifStatus: 'completed',
  });
});
