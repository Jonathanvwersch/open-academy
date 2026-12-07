import type {
  CourseDetailPayload,
  StudyMapPayload,
} from '@open-academy/engine/internal/api/course';
import type { ContentIndex } from '@open-academy/engine/internal/course/types';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { createDb } from '../../src/db/client.js';
import {
  courseEnrollments,
  diagnosticRuns,
  lessonRuns,
  mastery,
  placementGrants,
  users,
} from '../../src/db/schema.js';
import { loadContentFixture } from '../content-test-utils.js';

const db = createDb(env.TEST_DATABASE_URL);
const userId = '00000000-0000-4000-8000-000000000097';
let app: ReturnType<typeof createApp>;
let content: ContentIndex;

beforeAll(async () => {
  const loaded = await loadContentFixture();
  const template = loaded.concepts[0];
  const course = loaded.courses[0];
  if (!template || !course) throw new Error('Expected curriculum fixtures');
  const concepts = ['foundation', 'shared', 'first', 'second', 'untouched'].map((id) => ({
    ...template,
    id,
    title: id,
    status: 'authored' as const,
    prereqs: (id === 'first' ? ['foundation'] : id === 'second' ? ['first'] : []).map((id) => ({
      id,
      strength: 'hard' as const,
    })),
  }));
  const courses = [
    {
      ...course,
      id: 'one',
      title: 'One',
      units: [{ title: 'One', concepts: ['shared', 'first', 'untouched'] }],
    },
    {
      ...course,
      id: 'two',
      title: 'Two',
      units: [{ title: 'Two', concepts: ['shared', 'second'] }],
    },
    {
      ...course,
      id: 'tie',
      title: 'Tie',
      units: [
        { title: 'Tie', concepts: ['shared', 'first', 'untouched'] },
        { title: 'Repeated', concepts: ['shared', 'first'] },
      ],
    },
    { ...course, id: 'small', title: 'Small', units: [{ title: 'Small', concepts: ['shared'] }] },
    {
      ...course,
      id: 'all',
      title: 'All',
      units: [{ title: 'All', concepts: ['shared', 'first', 'second', 'untouched'] }],
    },
  ];
  content = {
    ...loaded,
    concepts,
    conceptsById: new Map(concepts.map((entry) => [entry.id, entry])),
    courses,
    coursesById: new Map(courses.map((entry) => [entry.id, entry])),
    curriculum: loaded.curriculum
      ? {
          ...loaded.curriculum,
          courses: ['one', 'two', 'tie', 'small', 'all'],
          default_course: 'one',
        }
      : undefined,
  };
  app = createApp({ db, content, tutorProvider: null });
});
beforeEach(async () => {
  await db.delete(users);
  await db.insert(users).values({
    id: userId,
    displayName: 'Map learner',
    timezone: 'UTC',
    studySetInitializedAt: new Date(),
  });
});
afterAll(async () => {
  await db.delete(users);
  await db.$client.end();
});

test('deduplicates study topics, connects groups and shares course progress inputs', async () => {
  await db
    .insert(courseEnrollments)
    .values(
      ['two', 'one'].map((courseId) => ({ userId, courseId, startMethod: 'beginning' as const })),
    );
  await db.insert(lessonRuns).values([
    { userId, conceptId: 'first', status: 'quiz' },
    { userId, conceptId: 'shared', status: 'needs_retry' },
  ]);
  await db.insert(mastery).values(
    ['foundation', 'shared'].flatMap((conceptId) =>
      (content.conceptsById.get(conceptId)?.dimensions ?? []).map((dimension) => ({
        userId,
        conceptId,
        dimension,
        state: 'retained' as const,
        evidence: {},
      })),
    ),
  );
  const [placementRun] = await db
    .insert(diagnosticRuns)
    .values({
      userId,
      kind: 'placement',
      status: 'completed',
      state: { known: ['foundation', 'shared'] },
    })
    .returning();
  if (!placementRun) throw new Error('Could not create placement run');
  await db.insert(placementGrants).values(
    ['foundation', 'shared'].map((conceptId) => ({
      userId,
      runId: placementRun.id,
      conceptId,
      origin: 'inferred' as const,
      state: 'confirmed' as const,
      reason: 'legacy_confirmed',
    })),
  );
  const response = await app.request('/api/study-map');
  expect(response.status).toBe(200);
  const payload: StudyMapPayload = await response.json();
  expect(payload.groups.map((group) => group.id)).toEqual(['foundations', 'one', 'two']);
  expect(payload.nodes.filter((node) => node.id === 'shared')).toHaveLength(1);
  expect(payload.nodes.find((node) => node.id === 'shared')).toMatchObject({
    groupId: 'two',
    status: 'in_progress',
    placedOut: false,
  });
  expect(payload.nodes.find((node) => node.id === 'foundation')).toMatchObject({
    groupId: 'foundations',
    status: 'complete',
    placedOut: true,
  });
  expect(payload.groups.map((group) => [group.id, group.sharedTopicGroupIds])).toEqual([
    ['foundations', []],
    ['one', ['two']],
    ['two', []],
  ]);
  expect(payload.nodes.find((node) => node.id === 'second')).toMatchObject({
    status: 'locked',
    missingPrereqTitles: ['first'],
  });
  expect(payload.edges).toEqual(
    expect.arrayContaining([
      { from: 'first', to: 'second' },
      { from: 'foundation', to: 'first' },
    ]),
  );
  for (const courseId of ['one', 'two']) {
    const courseResponse = await app.request(`/api/courses/${courseId}`);
    expect(courseResponse.status).toBe(200);
    const course: CourseDetailPayload = await courseResponse.json();
    for (const topic of course.units.flatMap((unit) => unit.topics)) {
      expect(payload.nodes.find((node) => node.id === topic.conceptId)).toMatchObject({
        status: topic.status,
        placedOut: topic.placedOut,
        lessonAvailable: topic.hasLesson,
      });
    }
  }
  expect(new Set(payload.nodes.map((node) => node.status)).size).toBeGreaterThan(2);
});

test('equal distinct topic counts use study-set order even when units repeat concepts', async () => {
  await db
    .insert(courseEnrollments)
    .values(
      ['tie', 'one'].map((courseId) => ({ userId, courseId, startMethod: 'beginning' as const })),
    );
  const payload: StudyMapPayload = await (await app.request('/api/study-map')).json();
  expect(payload.nodes.find((node) => node.id === 'shared')?.groupId).toBe('one');
  expect(payload.groups.find((group) => group.id === 'tie')?.sharedTopicGroupIds).toEqual(['one']);
  expect(payload.nodes.filter((node) => node.groupId === 'tie')).toEqual([]);
});

test('a small course made entirely of shared topics owns its nodes and references are ordered and deduplicated', async () => {
  await db.insert(courseEnrollments).values(
    ['all', 'small', 'two', 'one'].map((courseId) => ({
      userId,
      courseId,
      startMethod: 'beginning' as const,
    })),
  );
  const payload: StudyMapPayload = await (await app.request('/api/study-map')).json();
  expect(payload.nodes.filter((node) => node.groupId === 'small').map((node) => node.id)).toEqual([
    'shared',
  ]);
  expect(payload.groups.find((group) => group.id === 'all')?.sharedTopicGroupIds).toEqual([
    'one',
    'two',
    'small',
  ]);
  expect(payload.groups.find((group) => group.id === 'foundations')?.sharedTopicGroupIds).toEqual(
    [],
  );
  expect(payload.nodes.filter((node) => node.groupId === 'all')).toEqual([]);
});

test('empty, paused and completed study sets have no map nodes', async () => {
  expect(await (await app.request('/api/study-map')).json()).toEqual({
    groups: [],
    nodes: [],
    edges: [],
  });
  await db.insert(courseEnrollments).values([
    { userId, courseId: 'one', startMethod: 'beginning', status: 'paused' },
    { userId, courseId: 'two', startMethod: 'beginning', status: 'completed' },
  ]);
  expect(await (await app.request('/api/study-map')).json()).toEqual({
    groups: [],
    nodes: [],
    edges: [],
  });
});
