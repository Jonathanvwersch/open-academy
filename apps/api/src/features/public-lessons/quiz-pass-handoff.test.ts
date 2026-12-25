import { expect, test } from 'vitest';
import { graduationNextStep, presentLessonQuizPass } from './quiz-pass-handoff.js';

const ok = (body: unknown) => ({ status: 200 as const, body });

function courseLearner(detail: unknown) {
  return {
    course: async () => ok(detail),
  };
}

test('a passed quiz with remaining lessons points to the next uncompleted lesson', async () => {
  const result = await presentLessonQuizPass(
    courseLearner({
      course: { id: 'fixture-course', title: 'Fixture course' },
      units: [
        {
          topics: [
            { conceptId: 'vectors', title: 'Vectors', hasLesson: true, status: 'complete' },
            {
              conceptId: 'derivatives',
              title: 'Derivatives',
              hasLesson: true,
              status: 'not_started',
            },
          ],
        },
      ],
    }),
    ok({
      run: { status: 'completed', quiz: { last: { passed: true } } },
      course: { id: 'fixture-course', title: 'Fixture course' },
      activityCompleted: true,
      next: 'get_next_activity',
    }),
  );
  expect(result.body).toMatchObject({
    nextLesson: { conceptId: 'derivatives', title: 'Derivatives', courseId: 'fixture-course' },
    next: 'get_next_activity',
    nextStep: 'You passed this quiz. Next is Derivatives. Call get_next_activity to continue.',
  });
  expect((result.body as { nextStep: string }).nextStep).not.toMatch(/[:—–]/);
});

test('passing a later lesson still points to an earlier uncompleted lesson', async () => {
  const result = await presentLessonQuizPass(
    courseLearner({
      course: { id: 'fixture-course', title: 'Fixture course' },
      units: [
        {
          topics: [
            { conceptId: 'vectors', title: 'Vectors', hasLesson: true, status: 'not_started' },
            {
              conceptId: 'derivatives',
              title: 'Derivatives',
              hasLesson: true,
              status: 'complete',
            },
          ],
        },
      ],
    }),
    ok({
      run: { status: 'completed', quiz: { last: { passed: true } } },
      course: { id: 'fixture-course', title: 'Fixture course' },
      activityCompleted: true,
      next: 'get_next_activity',
    }),
  );
  expect(result.body).toMatchObject({
    nextLesson: { conceptId: 'vectors', title: 'Vectors', courseId: 'fixture-course' },
    nextStep: 'You passed this quiz. Next is Vectors. Call get_next_activity to continue.',
  });
});

test('a passed quiz with every lesson complete keeps graduation guidance', async () => {
  const result = await presentLessonQuizPass(
    courseLearner({
      course: { id: 'fixture-course', title: 'Fixture course' },
      units: [
        {
          topics: [
            { conceptId: 'vectors', title: 'Vectors', hasLesson: true, status: 'complete' },
            {
              conceptId: 'derivatives',
              title: 'Derivatives',
              hasLesson: true,
              status: 'complete',
            },
          ],
        },
      ],
    }),
    ok({
      run: { status: 'completed', quiz: { last: { passed: true } } },
      course: { id: 'fixture-course', title: 'Fixture course' },
      activityCompleted: true,
      next: 'get_next_activity',
    }),
  );
  expect(result.body).toMatchObject({
    activityCompleted: true,
    next: 'get_next_activity',
    nextStep: graduationNextStep('Fixture course'),
  });
  expect((result.body as { nextLesson?: unknown }).nextLesson).toBeUndefined();
  expect(graduationNextStep('Fixture course')).toBe(
    'You finished Fixture course. Call get_course_progress to choose what to study next.',
  );
});

test.each([false, undefined])(
  'a saved pass needs confirmed activity completion before advancing (%s)',
  async (activityCompleted) => {
    const result = await presentLessonQuizPass(
      courseLearner({ course: { id: 'fixture-course' }, units: [] }),
      ok({
        activityCompleted,
        run: { status: 'completed', quiz: { last: { passed: true } } },
        course: { id: 'fixture-course' },
      }),
    );
    expect(result.body).toMatchObject({
      next: 'get_next_activity',
      nextStep: expect.stringMatching(/Resume the original activity.*sessionId/),
    });
    expect(result.body).not.toHaveProperty('nextLesson');
  },
);

test('a failed quiz does not add next-lesson guidance', async () => {
  const original = ok({
    run: { status: 'quiz', quiz: { last: { passed: false } } },
    course: { id: 'fixture-course', title: 'Fixture course' },
    next: 'get_next_activity',
  });
  const result = await presentLessonQuizPass(courseLearner({}), original);
  expect(result).toBe(original);
});
