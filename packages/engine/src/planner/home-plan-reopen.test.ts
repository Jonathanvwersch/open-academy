import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { loadContentFromDirectory } from '../course/load.js';
import { createEngine } from '../engine/create-engine.js';
import { initialMastery } from '../memory/types.js';
import { memoryStore } from '../store/memory-store.js';

it('reopens a completed course before planning its incomplete authored topic', async () => {
  const content = await loadContentFromDirectory(
    fileURLToPath(new URL('../../../../tests/fixtures/content', import.meta.url)),
  );
  const course = content.coursesById.get('fixture-course');
  if (!course) throw new Error('Missing fixture course');
  const learnerId = 'reopened-course-learner';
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

  const result = await learner.today();

  expect(result.status).toBe(200);
  expect(result.body).toMatchObject({
    plan: {
      activities: expect.arrayContaining([
        expect.objectContaining({ kind: 'learn', conceptId: 'linear-models' }),
      ]),
    },
  });
  expect(await store.listEnrollments(learnerId)).toMatchObject([
    { courseId: course.id, status: 'active', completedAt: null },
  ]);
});
