import { fileURLToPath } from 'node:url';
import { expect, it, vi } from 'vitest';
import type { CourseCatalogPayload, CourseDetailPayload, CoursePayload } from '../api/course.js';
import { createEngine } from '../engine/create-engine.js';
import { initialMastery } from '../memory/types.js';
import { memoryStore } from '../store/memory-store.js';
import { loadContentFromDirectory } from './load.js';

async function completedCourseLearner() {
  const content = await loadContentFromDirectory(
    fileURLToPath(new URL('../../../../tests/fixtures/content', import.meta.url)),
  );
  const course = content.coursesById.get('fixture-course');
  if (!course) throw new Error('Missing fixture course');
  const learnerId = 'course-reopening-learner';
  const now = new Date('2026-01-17T12:00:00.000Z');
  const store = memoryStore({
    settings: new Map([
      [
        learnerId,
        {
          activeCourseId: course.id,
          studySetInitializedAt: now,
          startDate: '2026-01-17',
          timeZone: 'UTC',
          prefs: {},
        },
      ],
    ]),
  });
  await store.writeEnrollments(learnerId, {
    kind: 'insert_missing',
    rows: [
      {
        courseId: course.id,
        status: 'completed',
        startMethod: 'beginning',
        startedAt: now,
        completedAt: now,
      },
    ],
  });
  for (const conceptId of course.units.flatMap(({ concepts }) => concepts)) {
    const concept = content.conceptsById.get(conceptId);
    if (!concept || concept.status === 'stub' || conceptId === 'linear-models') continue;
    for (const dimension of concept.dimensions) {
      await store.saveMastery(learnerId, {
        ...initialMastery(conceptId, dimension),
        state: 'retained',
      });
    }
  }
  const learner = createEngine({ content: async () => content, store, fsrsFuzz: false }).learner({
    id: learnerId,
    timeZone: 'UTC',
    now: () => now,
    random: () => 0.5,
  });
  return { course, learner, learnerId, store };
}

it.each(['catalog', 'detail'] as const)(
  'reports the reopened enrollment as active in the first %s response',
  async (responseType) => {
    const { course, learner } = await completedCourseLearner();
    const result =
      responseType === 'catalog'
        ? await learner.courseCatalog()
        : await learner.course({ courseId: course.id });

    expect(result.status).toBe(200);
    if (responseType === 'catalog') {
      const catalog = result.body as CourseCatalogPayload;
      const courseSummary = catalog.subjects
        .flatMap(({ courses }) => courses)
        .find(({ id }) => id === course.id);
      expect(courseSummary?.status).toBe('active');
    } else {
      const detail = result.body as CourseDetailPayload;
      expect(detail.status).toBe('active');
      expect(detail.queue).toMatchObject({ kind: 'studying' });
    }
  },
);

it('reopens a completed enrollment when reading the course payload', async () => {
  const { course, learner, learnerId, store } = await completedCourseLearner();

  const result = await learner.course({ course: course.id });

  expect(result.status).toBe(200);
  const payload = result.body as CoursePayload;
  expect(payload.courses.find(({ id }) => id === course.id)?.active).toBe(true);
  expect(await store.listEnrollments(learnerId)).toMatchObject([
    { courseId: course.id, status: 'active', completedAt: null },
  ]);
});

it('reopens the course before building the first learn-home plan', async () => {
  const { course, learner, learnerId, store } = await completedCourseLearner();

  const result = await learner.learn();

  expect(result.status).toBe(200);
  expect(result.body).toMatchObject({
    tasks: expect.arrayContaining([
      expect.objectContaining({ activityKind: 'learn', conceptId: 'linear-models' }),
    ]),
  });
  expect(await store.listEnrollments(learnerId)).toMatchObject([
    { courseId: course.id, status: 'active', completedAt: null },
  ]);
});

it('matches catalog counts to course detail without reading detail-only records', async () => {
  const { course, learner, store } = await completedCourseLearner();
  const reads = [
    vi.spyOn(store, 'listReviewCards'),
    vi.spyOn(store, 'listProjectProgress'),
    vi.spyOn(store, 'listPaperProgress'),
    vi.spyOn(store, 'listRemediationFlags'),
  ];
  const catalog = (await learner.courseCatalog()).body as CourseCatalogPayload;
  for (const read of reads) expect(read).not.toHaveBeenCalled();
  const detail = (await learner.course({ courseId: course.id })).body as CourseDetailPayload;
  for (const { id, topicsDone, topicsTotal } of detail.courses) {
    expect(catalog.subjects.flatMap((subject) => subject.courses)).toContainEqual(
      expect.objectContaining({ id, topicsDone, topicsTotal }),
    );
  }
});

it('dates catalog courses by their most recent direct study', async () => {
  const { learner, learnerId, store } = await completedCourseLearner();
  const assessed = new Date('2026-01-16T12:00:00Z');
  await store.saveMastery(learnerId, {
    ...initialMastery('linear-models', 'conceptual'),
    lastAssessedAt: assessed.toISOString(),
  });
  await store.saveMastery(learnerId, {
    ...initialMastery('vectors', 'conceptual'),
    inferred: true,
    lastAssessedAt: '2026-01-17T12:00:00Z',
  });
  const catalog = (await learner.courseCatalog()).body as CourseCatalogPayload;
  const courses = catalog.subjects.flatMap((subject) => subject.courses);
  expect(courses.find(({ id }) => id === 'fixture-course')?.lastStudiedAt).toBe(assessed.getTime());
  // Linear models belongs to both fixture courses.
  expect(courses.find(({ id }) => id === 'fixture-switching-course')?.lastStudiedAt).toBe(
    assessed.getTime(),
  );
  expect(courses.find(({ id }) => id === 'fixture-third-course')?.lastStudiedAt).toBeNull();
});
