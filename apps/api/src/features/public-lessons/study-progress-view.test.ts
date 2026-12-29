import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import type { EngineLearner } from '@open-academy/engine';
import { expect, test } from 'vitest';
import { loadContent } from '../../content/load.js';
import { createPublicLessonsMcp } from './mcp.js';
import { firstStep } from './starter-guidance.js';
import type { StudyAccess } from './study-activity.js';
import {
  courseProgressState,
  courseProgressStatus,
  presentStudyProgress,
} from './study-progress-view.js';

const fixture = loadContent('tests/fixtures/content');
const ok = (body: unknown) => ({ status: 200 as const, body });

test('unstarted enrollments are enrolled and started courses are active regardless of current', () => {
  expect(
    courseProgressStatus({ status: 'active', topicsDone: 0, topicsTotal: 12, current: true }),
  ).toBe('enrolled');
  expect(
    courseProgressStatus({ status: 'active', topicsDone: 0, topicsTotal: 12, current: false }),
  ).toBe('enrolled');
  expect(
    courseProgressStatus({ status: 'active', topicsDone: 4, topicsTotal: 10, current: true }),
  ).toBe('active');
  expect(
    courseProgressStatus({ status: 'active', topicsDone: 4, topicsTotal: 10, current: false }),
  ).toBe('active');
  expect(
    courseProgressStatus({ status: 'not_started', topicsDone: 0, topicsTotal: 8, current: false }),
  ).toBe('not_started');
});

test('enrollment flags distinguish enrolled, active, paused, completed, and unenrolled', () => {
  expect(
    courseProgressState({ status: 'active', topicsDone: 0, topicsTotal: 12, current: true }),
  ).toEqual({ status: 'enrolled', started: false, active: false });
  expect(
    courseProgressState({ status: 'active', topicsDone: 0, topicsTotal: 12, current: false }),
  ).toEqual({ status: 'enrolled', started: false, active: false });
  expect(
    courseProgressState({ status: 'active', topicsDone: 4, topicsTotal: 10, current: false }),
  ).toEqual({ status: 'active', started: true, active: true });
  expect(courseProgressState({ status: 'paused', topicsDone: 3, topicsTotal: 9 })).toEqual({
    status: 'paused',
    started: true,
    active: false,
  });
  expect(courseProgressState({ status: 'paused', topicsDone: 0, topicsTotal: 5 })).toEqual({
    status: 'paused',
    started: false,
    active: false,
  });
  expect(courseProgressState({ status: 'completed', topicsDone: 7, topicsTotal: 7 })).toEqual({
    status: 'completed',
    started: true,
    active: false,
  });
  expect(courseProgressState({ status: 'active', topicsDone: 5, topicsTotal: 5 })).toEqual({
    status: 'completed',
    started: true,
    active: false,
  });
  expect(courseProgressState({ status: 'not_started', topicsDone: 0, topicsTotal: 8 })).toEqual({
    status: 'not_started',
    started: false,
    active: false,
  });
});

test('plan and reviews share one due count and unstarted courses get a next step', async () => {
  const learner = {
    courseCatalog: async () =>
      ok({
        subjects: [
          {
            id: 'ai',
            title: 'AI Academy',
            courses: [
              course('ml-foundations', 'Machine Learning Foundations', 'active', 0, 12),
              course('deep-learning', 'Deep Learning', 'active', 4, 10),
              course('maths-for-ml', 'Mathematics for Machine Learning', 'not_started', 0, 8),
            ],
          },
        ],
      }),
    course: async ({ courseId }: { courseId?: string }) =>
      courseId === 'deep-learning'
        ? ok({
            status: 'active',
            suggestedNext: [],
            course: {
              id: courseId,
              title: 'Deep Learning',
              description: 'Train neural networks',
            },
            courses: [
              {
                id: 'ml-foundations',
                title: 'Machine Learning Foundations',
                description: 'Fit models',
                topicsDone: 0,
                topicsTotal: 12,
                active: false,
                started: true,
              },
              {
                id: courseId,
                title: 'Deep Learning',
                description: 'Train neural networks',
                topicsDone: 4,
                topicsTotal: 10,
                active: false,
                started: true,
              },
              {
                id: 'maths-for-ml',
                title: 'Mathematics for Machine Learning',
                description: 'Math foundations',
                topicsDone: 0,
                topicsTotal: 8,
                active: false,
                started: false,
              },
            ],
            units: [
              {
                topics: [
                  {
                    conceptId: 'backprop',
                    title: 'Backpropagation',
                    hasLesson: true,
                    status: 'not_started',
                  },
                ],
              },
            ],
            foundations: [],
          })
        : ok({
            status: 'active',
            suggestedNext: [],
            course: {
              id: courseId,
              title: 'Machine Learning Foundations',
              description: 'Fit models',
            },
            courses: [
              {
                id: courseId,
                title: 'Machine Learning Foundations',
                description: 'Fit models',
                topicsDone: 0,
                topicsTotal: 12,
                active: true,
                started: true,
              },
            ],
            units: [
              {
                topics: [
                  {
                    conceptId: 'vectors',
                    title: 'Dot product and cosine similarity',
                    hasLesson: true,
                    status: 'not_started',
                  },
                ],
              },
            ],
            foundations: [],
          }),
    today: async () =>
      ok({
        dueReviews: 10,
        courseTitle: 'Machine Learning Foundations',
        unitTitle: 'ML fundamentals',
        needsCourseChoice: false,
        activeSessionId: null,
        studyCourses: [
          {
            id: 'ml-foundations',
            title: 'Machine Learning Foundations',
            topicsDone: 0,
            topicsTotal: 12,
            unitTitle: 'ML fundamentals',
          },
        ],
      }),
    dueReviewCount: async () => ok({ dueNow: 16 }),
    reviews: async () => ok({ dueNow: 99, topics: [], upcoming: [] }),
    planWeek: async () => ok({}),
    studyMap: async () => ok({}),
    progressSummary: async () => ok({}),
    settings: async () => ok({}),
    readSkillMap: async (query?: { courseId?: string }) =>
      ok({
        kind: 'course',
        courseId: query?.courseId,
        topic: 'Machine Learning Foundations',
        map: '',
        skills: [],
        teachFirst: [],
        startingKnowledge: '',
        guidance: 'Show this map.',
      }),
  } as unknown as EngineLearner;
  const access = {
    learner: () => learner,
    activeQuiz: async () => undefined,
    readPaperPage: async () => {
      throw new Error('unused');
    },
  } satisfies StudyAccess;
  const server = createPublicLessonsMcp(() => fixture, {
    origin: 'https://academy.example',
    study: access,
  });
  const client = new Client({ name: 'progress-test', version: '1.0' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL('https://academy.example/api/mcp/study'), {
      fetch: (input, init) => server.fetch(new Request(input, init)),
    }),
  );
  try {
    const names = (await client.listTools()).tools.map((tool) => tool.name);
    expect(names).toEqual(
      expect.arrayContaining(['get_started', 'send_feedback', 'get_study_progress']),
    );
    const plan = await data(client, 'get_study_progress', { view: 'plan' });
    const reviews = await data(client, 'get_study_progress', { view: 'reviews' });
    expect(plan.dueReviews).toBe(16);
    expect(reviews.dueNow).toBe(16);
    expect(plan.nextStep).toContain('16');
    expect(reviews.nextStep).toContain('16');
    const catalog = await data(client, 'get_course_progress');
    const courses = catalog.subjects.flatMap(
      (subject: { courses: Array<Record<string, unknown>> }) => subject.courses,
    );
    expect(courses.find((item) => item.id === 'ml-foundations')).toMatchObject({
      status: 'enrolled',
      current: true,
      topicsDone: 0,
    });
    expect(courses.find((item) => item.id === 'deep-learning')).toMatchObject({
      status: 'active',
      current: false,
      topicsDone: 4,
    });
    expect(courses.find((item) => item.id === 'deep-learning')?.suggestedNext).toBeUndefined();
    expect(courses.find((item) => item.id === 'maths-for-ml')).toMatchObject({
      status: 'not_started',
    });
    expect(courses.find((item) => item.id === 'ml-foundations')?.suggestedNext).toEqual([
      expect.objectContaining({ id: 'ml-foundations' }),
    ]);
    expect(catalog.suggestedNext).toEqual([expect.objectContaining({ id: 'ml-foundations' })]);
    expect(catalog.nextStep).toContain('Machine Learning Foundations');
    expect(catalog.nextStep).toContain('not started');
    const detail = await data(client, 'get_course_progress', { courseId: 'ml-foundations' });
    expect(detail.status).toBe('enrolled');
    expect(detail.current).toBe(true);
    expect(detail.courses).toContainEqual(
      expect.objectContaining({
        id: 'ml-foundations',
        status: 'enrolled',
        current: true,
        active: false,
        started: false,
      }),
    );
    expect(detail.suggestedNext).toEqual([
      {
        id: 'vectors',
        title: 'Dot product and cosine similarity',
        reason: 'This is the next lesson',
      },
    ]);
    expect(detail.nextStep).toBe(
      'Start Machine Learning Foundations with Dot product and cosine similarity.',
    );
    const activeDetail = await data(client, 'get_course_progress', { courseId: 'deep-learning' });
    expect(activeDetail.status).toBe('active');
    expect(activeDetail.current).toBe(false);
    expect(activeDetail.courses).toEqual([
      expect.objectContaining({
        id: 'ml-foundations',
        status: 'enrolled',
        current: true,
        active: false,
        started: false,
      }),
      expect.objectContaining({
        id: 'deep-learning',
        status: 'active',
        current: false,
        active: true,
        started: true,
      }),
      expect.objectContaining({
        id: 'maths-for-ml',
        status: 'not_started',
        current: false,
        active: false,
        started: false,
      }),
    ]);
    expect(activeDetail.nextStep).toBe('Continue Deep Learning. Next is Backpropagation.');
    const paddedDeep = await data(client, 'get_course_progress', { courseId: ' DEEP-LEARNING ' });
    expect(paddedDeep.status).toBe('active');
    expect(paddedDeep.nextStep).toContain('Backpropagation');
    const paddedFoundations = await data(client, 'get_course_progress', {
      courseId: ' ML-Foundations ',
    });
    expect(paddedFoundations.status).toBe('enrolled');
    expect(paddedFoundations.courses).toContainEqual(
      expect.objectContaining({ id: 'ml-foundations', status: 'enrolled' }),
    );
    const skillMap = await data(client, 'read_skill_map', { courseId: ' ML-Foundations ' });
    expect(skillMap.courseId).toBe('ml-foundations');
    expect(
      `${catalog.nextStep} ${detail.nextStep} ${activeDetail.nextStep} ${plan.nextStep}`,
    ).not.toMatch(/[:—–]/);
  } finally {
    await client.close();
  }
});

test('plan and reviews include duePrivateLessons in shared count and nextStep', async () => {
  const duePrivate = [
    {
      id: 'draft-1',
      title: 'Scale maps',
      revision: 1,
      dueAt: '2026-06-01T12:00:00Z',
      overdue: true,
      next: 'open_draft' as const,
      arguments: { id: 'draft-1' },
    },
  ];
  let courseDue = 0;
  const learner = {
    today: async () =>
      ok({
        dueReviews: 0,
        courseTitle: '',
        unitTitle: '',
        needsCourseChoice: true,
        activeSessionId: null,
        studyCourses: [],
      }),
    dueReviewCount: async () => ok({ dueNow: courseDue }),
    reviews: async () => ok({ dueNow: 0, topics: [], upcoming: [] }),
  } as unknown as EngineLearner;
  const server = createPublicLessonsMcp(() => fixture, {
    origin: 'https://academy.example',
    study: {
      learner: () => learner,
      activeQuiz: async () => undefined,
      readPaperPage: async () => {
        throw new Error('unused');
      },
      duePrivateLessons: async () => duePrivate,
    },
  });
  const client = new Client({ name: 'private-review-test', version: '1.0' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL('https://academy.example/api/mcp/study'), {
      fetch: (input, init) => server.fetch(new Request(input, init)),
    }),
  );
  try {
    const plan = await data(client, 'get_study_progress', { view: 'plan' });
    const reviews = await data(client, 'get_study_progress', { view: 'reviews' });
    expect(plan.dueReviews).toBe(1);
    expect(reviews.dueNow).toBe(1);
    expect(plan.privateLessons).toEqual(duePrivate);
    expect(reviews.privateLessons).toEqual(duePrivate);
    expect(reviews.nextStep).not.toContain('Nothing is due for review');
    expect(reviews.nextStep).toContain('open_draft');
    expect(plan.nextStep).toContain('open_draft');
    expect(`${plan.nextStep} ${reviews.nextStep}`).not.toMatch(/[:—–]/);

    courseDue = 2;
    const combinedPlan = await data(client, 'get_study_progress', { view: 'plan' });
    const combinedReviews = await data(client, 'get_study_progress', { view: 'reviews' });
    expect(combinedPlan.dueReviews).toBe(3);
    expect(combinedReviews.dueNow).toBe(3);
    expect(combinedPlan.nextStep).toContain('3');
    expect(combinedPlan.nextStep).toContain('private-lesson review');
    expect(combinedPlan.nextStep).toContain('open_draft');
    expect(combinedReviews.nextStep).toContain('3');
    expect(combinedReviews.nextStep).toContain('private-lesson review');
    expect(combinedReviews.nextStep).toContain('open_draft');
    expect(`${combinedPlan.nextStep} ${combinedReviews.nextStep}`).not.toMatch(/[:—–]/);
  } finally {
    await client.close();
  }
});

test('progress view tells a learner with no courses how to start', async () => {
  const learner = {
    progressSummary: async () =>
      ok({
        topicsDone: 0,
        topicsTotal: 0,
        studyTimeHours: 0,
        subjects: [],
        streakDays: 0,
      }),
  } as unknown as EngineLearner;
  const presented = await presentStudyProgress(learner, 'progress');
  expect(presented.status).toBe(200);
  expect(presented.body).toMatchObject({
    subjects: [],
    topicsTotal: 0,
    nextStep: firstStep,
  });
  expect(String((presented.body as { nextStep: string }).nextStep)).not.toContain(
    'Continue the course with the least progress.',
  );
  expect(String((presented.body as { nextStep: string }).nextStep)).not.toMatch(/[:—–]/);

  const started = {
    activeSession: async () => ok(null),
    progressSummary: async () =>
      ok({
        topicsDone: 1,
        topicsTotal: 8,
        subjects: [{ id: 'ai', title: 'AI', courses: [] }],
      }),
  } as unknown as EngineLearner;
  const continued = await presentStudyProgress(started, 'progress');
  const failedLookup = await presentStudyProgress(
    {
      ...started,
      activeSession: async () => {
        throw new Error('unavailable');
      },
    },
    'progress',
  );
  expect(failedLookup).toEqual(continued);
  expect(continued.body).toMatchObject({
    nextStep: 'Continue the course with the least progress.',
  });
});

function course(
  id: string,
  title: string,
  status: 'active' | 'not_started',
  topicsDone: number,
  topicsTotal: number,
) {
  return {
    id,
    title,
    description: title,
    topicsDone,
    topicsTotal,
    status,
    lastStudiedAt: null,
    startNeeded: status === 'not_started',
  };
}

type Payload = {
  dueReviews: number;
  dueNow: number;
  nextStep: string;
  privateLessons?: Array<Record<string, unknown>>;
  status: string;
  courseId?: string;
  current: boolean;
  courses?: Array<Record<string, unknown>>;
  suggestedNext: Array<{ id: string; title: string; reason: string }>;
  subjects: Array<{ courses: Array<Record<string, unknown>> }>;
};

async function data(client: Client, name: string, args: Record<string, unknown> = {}) {
  const result = await client.callTool({ name, arguments: args });
  expect(result.isError).not.toBe(true);
  const structured = result.structuredContent as { data?: Payload } | undefined;
  if (structured?.data) return structured.data;
  return JSON.parse((result.content as { text: string }[])[0]?.text ?? '{}') as Payload;
}
