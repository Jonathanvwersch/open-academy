import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import type { EngineLearner } from '@open-academy/engine';
import { expect, test } from 'vitest';
import { loadContent } from '../../content/load.js';
import { createPublicLessonsMcp } from './mcp.js';
import type { StudyAccess } from './study-activity.js';

const fixture = loadContent('tests/fixtures/content');
const ok = (body: unknown) => ({ status: 200 as const, body });

test('empty reviews resume a paused course before continuing its next lesson', async () => {
  const client = await openClient(pausedLearner());
  try {
    const reviews = await data(client, 'get_study_progress', { view: 'reviews' });
    expect(reviews.dueNow).toBe(0);
    expect(reviews.nextLesson).toEqual({
      conceptId: 'vectors',
      title: 'Dot product and cosine similarity',
      courseId: 'ml-foundations',
    });
    expect(reviews.next).toBe('set_course_enrollment');
    expect(reviews.arguments).toEqual({ courseId: 'ml-foundations', status: 'active' });
    expect(reviews.followWith).toBe('choose_active_course');
    expect(reviews.followWithArguments).toEqual({ courseId: 'ml-foundations' });
    expect(reviews.nextStep).toContain('set_course_enrollment');
    expect(reviews.nextStep).toContain('ml-foundations');
    expect(reviews.nextStep).toContain('choose_active_course');
    expect(reviews.nextStep).toContain('get_next_activity');
    expect(reviews.nextStep).not.toMatch(/[:—–]/);
  } finally {
    await client.close();
  }
});

test('empty reviews resume a paused current course before get_next_activity', async () => {
  const client = await openClient(pausedLearner({ current: true }));
  try {
    const reviews = await data(client, 'get_study_progress', { view: 'reviews' });
    expect(reviews.next).toBe('set_course_enrollment');
    expect(reviews.arguments).toEqual({ courseId: 'ml-foundations', status: 'active' });
    expect(reviews.followWith).toBe('get_next_activity');
    expect(reviews.nextStep).toContain('set_course_enrollment');
    expect(reviews.nextStep).toContain('get_next_activity');
    expect(reviews.nextStep).not.toContain('choose_active_course');
    expect(reviews.nextStep).not.toMatch(/[:—–]/);
  } finally {
    await client.close();
  }
});

test('empty reviews keep the planned lesson on its own course', async () => {
  const client = await openClient(multiCourseLearner());
  try {
    const reviews = await data(client, 'get_study_progress', { view: 'reviews' });
    expect(reviews.dueNow).toBe(0);
    expect(reviews.nextLesson).toEqual({
      conceptId: 'vectors',
      title: 'Dot product and cosine similarity',
      courseId: 'ml-foundations',
    });
    expect(reviews.next).toBe('get_next_activity');
    expect(reviews.nextStep).toContain('Dot product and cosine similarity');
    expect(reviews.nextStep).toContain('Machine Learning Foundations');
    expect(reviews.nextStep).not.toContain('Backpropagation');
    expect(reviews.nextStep).not.toContain('Deep Learning');
    expect(reviews.nextStep).not.toMatch(/[:—–]/);
  } finally {
    await client.close();
  }
});

test('empty reviews keep standalone session lessons on the enrolled course', async () => {
  const sessionId = '11111111-1111-4111-8111-111111111111';
  const client = await openClient(multiCourseLearner({ activeSessionId: sessionId }));
  try {
    const reviews = await data(client, 'get_study_progress', { view: 'reviews' });
    expect(reviews.dueNow).toBe(0);
    expect(reviews.next).toBe('get_next_activity');
    expect(reviews.arguments).toEqual({ sessionId });
    expect(reviews.nextLesson).toBeUndefined();
    expect(reviews.waitingLesson).toEqual({
      conceptId: 'vectors',
      title: 'Dot product and cosine similarity',
      courseId: 'ml-foundations',
    });
    expect(reviews.nextStep).toContain('get_next_activity');
    expect(reviews.nextStep).toContain(sessionId);
    expect(reviews.nextStep).toContain('already in progress');
    expect(reviews.nextStep).not.toContain('Backpropagation');
    expect(reviews.nextStep).not.toContain('Dot product and cosine similarity');
    expect(reviews.nextStep).not.toMatch(/[:—–]/);
  } finally {
    await client.close();
  }
});

function pausedLearner({ current = false }: { current?: boolean } = {}) {
  return {
    today: async () =>
      ok({
        dueReviews: 0,
        courseTitle: current ? 'Machine Learning Foundations' : '',
        unitTitle: '',
        needsCourseChoice: false,
        activeSessionId: null,
        studyCourses: current
          ? [
              {
                id: 'ml-foundations',
                title: 'Machine Learning Foundations',
                topicsDone: 2,
                topicsTotal: 12,
                unitTitle: 'ML fundamentals',
              },
            ]
          : [],
      }),
    dueReviewCount: async () => ok({ dueNow: 0 }),
    reviews: async () => ok({ dueNow: 0, topics: [], upcoming: [] }),
    courseCatalog: async () =>
      ok({
        subjects: [
          {
            id: 'ai',
            title: 'AI Academy',
            courses: [
              catalogCourse('ml-foundations', 'Machine Learning Foundations', 'paused', 2, 12),
            ],
          },
        ],
      }),
    course: async () =>
      courseDetail('ml-foundations', 'vectors', 'Dot product and cosine similarity'),
  } as unknown as EngineLearner;
}

function multiCourseLearner({ activeSessionId = null }: { activeSessionId?: string | null } = {}) {
  return {
    today: async () =>
      ok({
        dueReviews: 0,
        courseTitle: 'Machine Learning Foundations',
        unitTitle: 'ML fundamentals',
        needsCourseChoice: false,
        activeSessionId,
        studyCourses: [
          {
            id: 'ml-foundations',
            title: 'Machine Learning Foundations',
            topicsDone: 0,
            topicsTotal: 12,
            unitTitle: 'ML fundamentals',
          },
          {
            id: 'deep-learning',
            title: 'Deep Learning',
            topicsDone: 4,
            topicsTotal: 10,
            unitTitle: 'Neural networks',
          },
        ],
        plan: {
          activities: [{ kind: 'learn', conceptId: 'backprop', conceptTitle: 'Backpropagation' }],
        },
      }),
    dueReviewCount: async () => ok({ dueNow: 0 }),
    reviews: async () => ok({ dueNow: 0, topics: [], upcoming: [] }),
    courseCatalog: async () =>
      ok({
        subjects: [
          {
            id: 'ai',
            title: 'AI Academy',
            courses: [
              catalogCourse('ml-foundations', 'Machine Learning Foundations', 'active', 0, 12),
              catalogCourse('deep-learning', 'Deep Learning', 'active', 4, 10),
            ],
          },
        ],
      }),
    course: async ({ courseId }: { courseId?: string }) =>
      courseId === 'deep-learning'
        ? courseDetail('deep-learning', 'backprop', 'Backpropagation')
        : courseDetail('ml-foundations', 'vectors', 'Dot product and cosine similarity'),
  } as unknown as EngineLearner;
}

function catalogCourse(
  id: string,
  title: string,
  status: string,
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
    startNeeded: false,
  };
}

function courseDetail(courseId: string, conceptId: string, title: string) {
  return ok({
    status: 'active',
    suggestedNext: [],
    course: { id: courseId, title: courseId, description: title },
    courses: [],
    units: [{ topics: [{ conceptId, title, hasLesson: true, status: 'not_started' }] }],
    foundations: [],
  });
}

async function openClient(learner: EngineLearner) {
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
  const client = new Client({ name: 'empty-reviews-handoff-test', version: '1.0' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL('https://academy.example/api/mcp/study'), {
      fetch: (input, init) => server.fetch(new Request(input, init)),
    }),
  );
  return client;
}

type Payload = {
  dueNow: number;
  nextStep: string;
  next?: string;
  arguments?: Record<string, unknown>;
  nextLesson?: Record<string, unknown>;
  waitingLesson?: Record<string, unknown>;
  followWith?: string;
  followWithArguments?: Record<string, unknown>;
};

async function data(client: Client, name: string, args: Record<string, unknown> = {}) {
  const result = await client.callTool({ name, arguments: args });
  expect(result.isError).not.toBe(true);
  const structured = result.structuredContent as { data?: Payload } | undefined;
  if (structured?.data) return structured.data;
  return JSON.parse((result.content as { text: string }[])[0]?.text ?? '{}') as Payload;
}
