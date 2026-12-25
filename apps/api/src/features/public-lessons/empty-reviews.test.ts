import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import type { EngineLearner } from '@open-academy/engine';
import { expect, test } from 'vitest';
import { loadContent } from '../../content/load.js';
import { createPublicLessonsMcp } from './mcp.js';
import type { OpenPrivateLesson, StudyAccess } from './study-activity.js';

const fixture = loadContent('tests/fixtures/content');
const ok = (body: unknown) => ({ status: 200 as const, body });
const episode3: OpenPrivateLesson = {
  id: 'ep-3',
  title: 'Episode 3',
  seriesId: 'reading-maps',
  seriesTitle: 'Reading maps',
  position: 3,
};

test('empty reviews point to an unanswered private lesson', async () => {
  const client = await openClient({
    learner: enrolledLearner({ dueNow: 0, topicsDone: 4, topicsTotal: 10 }),
    openPrivateLessons: async () => [episode3],
    listDrafts: async () => [
      { id: 'ep-1', title: 'Episode 1', kind: 'lesson', revision: 1 },
      { id: 'ep-3', title: 'Episode 3', kind: 'lesson', revision: 1 },
    ],
  });
  try {
    const reviews = await data(client, 'get_study_progress', { view: 'reviews' });
    expect(reviews.dueNow).toBe(0);
    expect(reviews.nextLesson).toMatchObject({
      id: 'ep-3',
      title: 'Episode 3',
      seriesId: 'reading-maps',
      position: 3,
    });
    expect(reviews.next).toBe('open_draft');
    expect(reviews.arguments).toEqual({ id: 'ep-3' });
    expect(reviews.nextStep).toContain('Episode 3');
    expect(reviews.nextStep).toContain('ep-3');
    expect(reviews.nextStep).toContain('open_draft');
    expect(reviews.nextStep).toContain('get_next_activity');
    expect(reviews.nextStep).not.toContain('Continue the current course.');
    expect(reviews.nextStep).not.toMatch(/[:—–]/);
  } finally {
    await client.close();
  }
});

test('empty reviews point to an unanswered private lesson when no course is enrolled', async () => {
  const client = await openClient({
    learner: unenrolledLearner(),
    openPrivateLessons: async () => [episode3],
    listDrafts: async () => [
      { id: 'ep-1', title: 'Episode 1', kind: 'lesson', revision: 1 },
      { id: 'ep-3', title: 'Episode 3', kind: 'lesson', revision: 1 },
    ],
  });
  try {
    const reviews = await data(client, 'get_study_progress', { view: 'reviews' });
    expect(reviews.dueNow).toBe(0);
    expect(reviews.nextLesson).toMatchObject({ id: 'ep-3', title: 'Episode 3' });
    expect(reviews.next).toBe('open_draft');
    expect(reviews.arguments).toEqual({ id: 'ep-3' });
    expect(reviews.nextStep).toContain('Episode 3');
    expect(reviews.nextStep).toContain('ep-3');
    expect(reviews.nextStep).toContain('open_draft');
    expect(reviews.nextStep).not.toContain('Episode 1');
    expect(reviews.nextStep).not.toMatch(/[:—–]/);
  } finally {
    await client.close();
  }
});

test('empty reviews point to the next course lesson and get_next_activity', async () => {
  const client = await openClient({
    learner: enrolledLearner({ dueNow: 0, topicsDone: 0, topicsTotal: 12 }),
  });
  try {
    const reviews = await data(client, 'get_study_progress', { view: 'reviews' });
    expect(reviews.dueNow).toBe(0);
    expect(reviews.nextLesson).toEqual({
      conceptId: 'vectors',
      title: 'Dot product and cosine similarity',
      courseId: 'ml-foundations',
    });
    expect(reviews.next).toBe('get_next_activity');
    expect(reviews.arguments).toEqual({});
    expect(reviews.nextStep).toContain('Dot product and cosine similarity');
    expect(reviews.nextStep).toContain('Machine Learning Foundations');
    expect(reviews.nextStep).toContain('get_next_activity');
    expect(reviews.nextStep).not.toContain('Continue the current course.');
    expect(reviews.nextStep).not.toMatch(/[:—–]/);
  } finally {
    await client.close();
  }
});

test('empty reviews suggest early practice when enrolled lessons are complete', async () => {
  const client = await openClient({
    learner: enrolledLearner({
      dueNow: 0,
      topicsDone: 12,
      topicsTotal: 12,
      status: 'completed',
      completeTopics: true,
    }),
  });
  try {
    const reviews = await data(client, 'get_study_progress', { view: 'reviews' });
    expect(reviews.dueNow).toBe(0);
    expect(reviews.next).toBe('get_next_activity');
    expect(reviews.arguments).toEqual({});
    expect(reviews.nextLesson).toBeUndefined();
    expect(reviews.nextStep).toContain('get_next_activity');
    expect(reviews.nextStep).toContain('early practice');
    expect(reviews.nextStep).toContain('new course or topic');
    expect(reviews.nextStep).not.toMatch(/[:—–]/);
  } finally {
    await client.close();
  }
});

test('due reviews keep the existing next step', async () => {
  const client = await openClient({
    learner: enrolledLearner({ dueNow: 4, topicsDone: 0, topicsTotal: 12 }),
    openPrivateLessons: async () => [episode3],
  });
  try {
    const reviews = await data(client, 'get_study_progress', { view: 'reviews' });
    expect(reviews.dueNow).toBe(4);
    expect(reviews.nextStep).toBe('You have 4 reviews due. Start with the first one.');
    expect(reviews.next).toBeUndefined();
    expect(reviews.nextLesson).toBeUndefined();
    expect(reviews.nextStep).not.toContain('Episode 3');
    expect(reviews.nextStep).not.toMatch(/[:—–]/);
  } finally {
    await client.close();
  }
});

function unenrolledLearner() {
  return {
    today: async () =>
      ok({
        dueReviews: 0,
        courseTitle: '',
        unitTitle: '',
        needsCourseChoice: true,
        activeSessionId: null,
        studyCourses: [],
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
              {
                id: 'ml-foundations',
                title: 'Machine Learning Foundations',
                description: 'Fit models',
                topicsDone: 0,
                topicsTotal: 12,
                status: 'not_started',
                lastStudiedAt: null,
                startNeeded: true,
              },
            ],
          },
        ],
      }),
    course: async () =>
      ok({
        status: 'not_started',
        suggestedNext: [],
        course: {
          id: 'ml-foundations',
          title: 'Machine Learning Foundations',
          description: 'Fit models',
        },
        courses: [],
        units: [],
        foundations: [],
      }),
    readSkillMap: async () => ok({ kind: 'empty', skills: [] }),
  } as unknown as EngineLearner;
}

function enrolledLearner({
  dueNow,
  topicsDone,
  topicsTotal,
  status = 'active',
  completeTopics = false,
}: {
  dueNow: number;
  topicsDone: number;
  topicsTotal: number;
  status?: string;
  completeTopics?: boolean;
}) {
  return {
    today: async () =>
      ok({
        dueReviews: dueNow,
        courseTitle: 'Machine Learning Foundations',
        unitTitle: 'ML fundamentals',
        needsCourseChoice: false,
        activeSessionId: null,
        studyCourses: [
          {
            id: 'ml-foundations',
            title: 'Machine Learning Foundations',
            topicsDone,
            topicsTotal,
            unitTitle: 'ML fundamentals',
          },
        ],
        plan: {
          activities: completeTopics
            ? []
            : [
                {
                  kind: 'learn',
                  conceptId: 'vectors',
                  conceptTitle: 'Dot product and cosine similarity',
                },
              ],
        },
      }),
    dueReviewCount: async () => ok({ dueNow }),
    reviews: async () => ok({ dueNow, topics: [], upcoming: [] }),
    courseCatalog: async () =>
      ok({
        subjects: [
          {
            id: 'ai',
            title: 'AI Academy',
            courses: [
              {
                id: 'ml-foundations',
                title: 'Machine Learning Foundations',
                description: 'Fit models',
                topicsDone,
                topicsTotal,
                status,
                lastStudiedAt: null,
                startNeeded: false,
              },
            ],
          },
        ],
      }),
    course: async () =>
      ok({
        status,
        suggestedNext: [],
        course: {
          id: 'ml-foundations',
          title: 'Machine Learning Foundations',
          description: 'Fit models',
        },
        courses: [],
        units: [
          {
            topics: [
              {
                conceptId: 'vectors',
                title: 'Dot product and cosine similarity',
                hasLesson: true,
                status: completeTopics ? 'complete' : 'not_started',
              },
            ],
          },
        ],
        foundations: [],
      }),
  } as unknown as EngineLearner;
}

async function openClient({
  learner,
  openPrivateLessons,
  listDrafts,
}: {
  learner: EngineLearner;
  openPrivateLessons?: StudyAccess['openPrivateLessons'];
  listDrafts?: StudyAccess['listDrafts'];
}) {
  const access = {
    learner: () => learner,
    activeQuiz: async () => undefined,
    readPaperPage: async () => {
      throw new Error('unused');
    },
    ...(openPrivateLessons ? { openPrivateLessons } : {}),
    ...(listDrafts ? { listDrafts } : {}),
  } satisfies StudyAccess;
  const server = createPublicLessonsMcp(() => fixture, {
    origin: 'https://academy.example',
    study: access,
  });
  const client = new Client({ name: 'empty-reviews-test', version: '1.0' });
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
};

async function data(client: Client, name: string, args: Record<string, unknown> = {}) {
  const result = await client.callTool({ name, arguments: args });
  expect(result.isError).not.toBe(true);
  const structured = result.structuredContent as { data?: Payload } | undefined;
  if (structured?.data) return structured.data;
  return JSON.parse((result.content as { text: string }[])[0]?.text ?? '{}') as Payload;
}
