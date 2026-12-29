import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import type { EngineLearner } from '@open-academy/engine';
import { expect, test } from 'vitest';
import { loadContent } from '../../content/load.js';
import { createPublicLessonsMcp } from './mcp.js';
import {
  courseStudyHandoff,
  listLessonsHandoff,
  nextAuthoredLesson,
  planActivityLesson,
  recommendedCatalogCourse,
} from './next-lesson-handoff.js';
import type { StudyAccess } from './study-activity.js';
import { presentCourseProgress, presentStudyProgress } from './study-progress-view.js';

const fixture = loadContent('tests/fixtures/content');
const ok = (body: unknown) => ({ status: 200 as const, body });

test('handoff helpers pick the next authored lesson and the matching tool call', () => {
  expect(
    nextAuthoredLesson({
      foundations: [{ conceptId: 'done', title: 'Done', hasLesson: true, status: 'complete' }],
      units: [
        {
          topics: [
            {
              conceptId: 'locked-skip',
              title: 'No lesson',
              hasLesson: false,
              status: 'not_started',
            },
            { conceptId: 'vectors', title: 'Vectors', hasLesson: true, status: 'not_started' },
          ],
        },
      ],
    }),
  ).toEqual({ conceptId: 'vectors', title: 'Vectors' });
  expect(
    recommendedCatalogCourse([
      {
        id: 'deep-learning',
        current: false,
        status: 'active',
        topicsDone: 4,
        topicsTotal: 10,
      },
      {
        id: 'ml-foundations',
        current: true,
        status: 'enrolled',
        topicsDone: 0,
        topicsTotal: 12,
      },
    ])?.id,
  ).toBe('ml-foundations');
  expect(
    courseStudyHandoff(
      { conceptId: 'backprop', title: 'Backpropagation', courseId: 'deep-learning' },
      { id: 'deep-learning', current: false },
    ),
  ).toEqual({
    nextLesson: { conceptId: 'backprop', title: 'Backpropagation', courseId: 'deep-learning' },
    next: 'choose_active_course',
    arguments: { courseId: 'deep-learning' },
    followWith: 'get_next_activity',
  });
  expect(
    listLessonsHandoff({ lessonId: 'vectors', title: 'Vectors', courseId: 'fixture-course' }, true),
  ).toEqual({
    nextLesson: {
      lessonId: 'vectors',
      conceptId: 'vectors',
      title: 'Vectors',
      courseId: 'fixture-course',
    },
    next: 'study_topic',
    arguments: { topicId: 'vectors' },
  });
  expect(
    planActivityLesson(
      {
        courseTitle: 'Deep Learning',
        studyCourses: [{ id: 'deep-learning', title: 'Deep Learning' }],
        plan: {
          activities: [{ kind: 'learn', conceptId: 'backprop', conceptTitle: 'Backpropagation' }],
        },
      } as never,
      'deep-learning',
    ),
  ).toEqual({
    conceptId: 'backprop',
    title: 'Backpropagation',
    courseId: 'deep-learning',
  });
});

test('get_course_progress and get_study_progress plan return an exact next-lesson handoff', async () => {
  const learner = progressLearner();
  const catalog = body(await presentCourseProgress(learner));
  expect(catalog.nextLesson).toEqual({
    conceptId: 'vectors',
    title: 'Dot product and cosine similarity',
    courseId: 'ml-foundations',
  });
  expect(catalog.next).toBe('get_next_activity');
  expect(catalog.arguments).toEqual({});
  expect(catalog.followWith).toBeUndefined();

  const current = body(await presentCourseProgress(learner, 'ml-foundations'));
  expect(current.nextLesson).toEqual({
    conceptId: 'vectors',
    title: 'Dot product and cosine similarity',
    courseId: 'ml-foundations',
  });
  expect(current.next).toBe('get_next_activity');
  expect(current.nextStep).toBe(
    'Start Machine Learning Foundations with Dot product and cosine similarity.',
  );

  const other = body(await presentCourseProgress(learner, 'deep-learning'));
  expect(other.nextLesson).toEqual({
    conceptId: 'backprop',
    title: 'Backpropagation',
    courseId: 'deep-learning',
  });
  expect(other.next).toBe('choose_active_course');
  expect(other.arguments).toEqual({ courseId: 'deep-learning' });
  expect(other.followWith).toBe('get_next_activity');
  expect(other.nextStep).toBe('Continue Deep Learning. Next is Backpropagation.');

  const plan = body(await presentStudyProgress(learner, 'plan'));
  expect(plan.nextLesson).toEqual({
    conceptId: 'vectors',
    title: 'Dot product and cosine similarity',
    courseId: 'ml-foundations',
  });
  expect(plan.next).toBe('get_next_activity');
  expect(plan.arguments).toEqual({});
  expect(
    `${catalog.next} ${current.next} ${other.next} ${other.followWith} ${plan.next}`,
  ).not.toMatch(/[:—–]/);
});

test('list_lessons names the first match and the tool that starts it', async () => {
  const publicClient = await openClient(createPublicLessonsMcp(() => fixture));
  const studyClient = await openClient(
    createPublicLessonsMcp(() => fixture, {
      origin: 'https://academy.example',
      study: {
        learner: () => progressLearner(),
        activeQuiz: async () => undefined,
        readPaperPage: async () => {
          throw new Error('unused');
        },
      } satisfies StudyAccess,
    }),
    'https://academy.example/api/mcp/study',
  );
  try {
    const listed = structured<{
      lessons: Array<{ lessonId: string; title: string; courseId: string }>;
      nextLesson?: { lessonId: string; conceptId: string; title: string; courseId: string };
      next?: string;
      arguments?: Record<string, unknown>;
    }>(
      await publicClient.callTool({
        name: 'list_lessons',
        arguments: { courseId: 'fixture-course' },
      }),
    );
    expect(listed.lessons[0]?.lessonId).toBe('vectors');
    expect(listed.nextLesson).toEqual({
      lessonId: 'vectors',
      conceptId: 'vectors',
      title: listed.lessons[0]?.title,
      courseId: 'fixture-course',
    });
    expect(listed.next).toBe('read_lesson');
    expect(listed.arguments).toEqual({ lessonId: 'vectors', courseId: 'fixture-course' });

    const searched = structured<typeof listed>(
      await publicClient.callTool({
        name: 'list_lessons',
        arguments: { query: 'derivatives' },
      }),
    );
    expect(searched.nextLesson?.lessonId).toBe(searched.lessons[0]?.lessonId);
    expect(searched.next).toBe('read_lesson');

    const empty = structured<{ lessons: unknown[]; nextLesson?: unknown; hint?: string }>(
      await publicClient.callTool({
        name: 'list_lessons',
        arguments: { query: 'underwater basket' },
      }),
    );
    expect(empty.lessons).toEqual([]);
    expect(empty.nextLesson).toBeUndefined();
    expect(empty.hint).toBeTruthy();

    const studyListed = structured<typeof listed>(
      await studyClient.callTool({
        name: 'list_lessons',
        arguments: { courseId: 'fixture-course' },
      }),
    );
    expect(studyListed.nextLesson).toMatchObject({
      lessonId: 'vectors',
      conceptId: 'vectors',
      courseId: 'fixture-course',
    });
    expect(studyListed.next).toBe('study_topic');
    expect(studyListed.arguments).toEqual({ topicId: 'vectors' });

    const catalog = await data(studyClient, 'get_course_progress');
    expect(catalog.nextLesson).toEqual({
      conceptId: 'vectors',
      title: 'Dot product and cosine similarity',
      courseId: 'ml-foundations',
    });
    expect(catalog.next).toBe('get_next_activity');
    const plan = await data(studyClient, 'get_study_progress', { view: 'plan' });
    expect(plan.next).toBe('get_next_activity');
    expect(plan.nextLesson).toMatchObject({ conceptId: 'vectors', courseId: 'ml-foundations' });
  } finally {
    await publicClient.close();
    await studyClient.close();
  }
});

function progressLearner() {
  return {
    courseCatalog: async () =>
      ok({
        subjects: [
          {
            id: 'ai',
            title: 'AI Academy',
            courses: [
              course('ml-foundations', 'Machine Learning Foundations', 'active', 0, 12),
              course('deep-learning', 'Deep Learning', 'active', 4, 10),
            ],
          },
        ],
      }),
    course: async ({ courseId }: { courseId?: string }) =>
      courseId === 'deep-learning'
        ? ok({
            status: 'active',
            suggestedNext: [],
            course: { id: courseId, title: 'Deep Learning', description: 'Train neural networks' },
            courses: detailCourses(),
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
              id: 'ml-foundations',
              title: 'Machine Learning Foundations',
              description: 'Fit models',
            },
            courses: detailCourses(),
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
        dueReviews: 0,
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
        plan: {
          activities: [
            {
              kind: 'learn',
              conceptId: 'vectors',
              conceptTitle: 'Dot product and cosine similarity',
            },
          ],
        },
      }),
    dueReviewCount: async () => ok({ dueNow: 0 }),
    reviews: async () => ok({ dueNow: 0, topics: [], upcoming: [] }),
  } as unknown as EngineLearner;
}

function detailCourses() {
  return [
    {
      id: 'ml-foundations',
      title: 'Machine Learning Foundations',
      description: 'Fit models',
      topicsDone: 0,
      topicsTotal: 12,
      active: true,
      started: true,
    },
    {
      id: 'deep-learning',
      title: 'Deep Learning',
      description: 'Train neural networks',
      topicsDone: 4,
      topicsTotal: 10,
      active: false,
      started: true,
    },
  ];
}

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

function body(result: { status: number; body: unknown }) {
  expect(result.status).toBe(200);
  return result.body as {
    nextStep?: string;
    nextLesson?: { conceptId: string; title: string; courseId: string };
    next?: string;
    arguments?: Record<string, unknown>;
    followWith?: string;
  };
}

async function openClient(
  server: ReturnType<typeof createPublicLessonsMcp>,
  url = 'https://academy.example/api/mcp',
) {
  const client = new Client({ name: 'next-lesson-handoff-test', version: '1.0' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(url), {
      fetch: (input, init) => server.fetch(new Request(input, init)),
    }),
  );
  return client;
}

function structured<T>(result: { structuredContent?: unknown; content?: unknown }) {
  return (result.structuredContent ??
    JSON.parse((result.content as { text: string }[])[0]?.text ?? '{}')) as T;
}

async function data(client: Client, name: string, args: Record<string, unknown> = {}) {
  const result = await client.callTool({ name, arguments: args });
  expect(result.isError).not.toBe(true);
  const structuredContent = result.structuredContent as
    | { data?: Record<string, unknown> }
    | undefined;
  if (structuredContent?.data) return structuredContent.data;
  return JSON.parse((result.content as { text: string }[])[0]?.text ?? '{}') as Record<
    string,
    unknown
  >;
}

test('locked units defer to an available foundation with its own course ID', () => {
  const locked = {
    conceptId: 'perceptron',
    title: 'Perceptron',
    status: 'locked',
    needs: [{ id: 'dot-product' }],
  };
  const units = [{ topics: [locked] }];
  const foundation = { conceptId: 'dot-product', title: 'Dot product', courseId: 'maths-for-ml' };
  expect(nextAuthoredLesson({ units })).toBeUndefined();
  expect(
    nextAuthoredLesson({ units, foundations: [{ ...foundation, status: 'locked' }] }),
  ).toBeUndefined();
  const unrelated = { ...foundation, conceptId: 'determinants', title: 'Determinants' };
  expect(nextAuthoredLesson({ units, foundations: [unrelated, foundation] })).toEqual(foundation);
  expect(
    courseStudyHandoff(foundation, { id: 'deep-learning', current: false, startNeeded: true }),
  ).toMatchObject({
    nextLesson: foundation,
    arguments: { courseId: 'deep-learning' },
  });
});

test('study list_decks reports catalog failures without exposing internals or suggesting session recovery', async () => {
  const client = await openClient(
    createPublicLessonsMcp(() => fixture, {
      origin: 'https://academy.example',
      decks: () => {
        throw new Error('/private/decks/secret.yaml');
      },
      study: {
        learner: progressLearner,
        activeQuiz: async () => undefined,
        readPaperPage: async () => {
          throw new Error('unused');
        },
      },
    }),
    'https://academy.example/api/mcp/study',
  );
  try {
    const result = await client.callTool({ name: 'list_decks', arguments: { query: 'thai' } });
    expect(result.isError).toBe(true);
    expect(JSON.stringify(result.content)).toContain('catalog is temporarily unavailable');
    expect(JSON.stringify(result.content)).not.toMatch(
      /private|secret|saved study state|current activity/,
    );
  } finally {
    await client.close();
  }
});
