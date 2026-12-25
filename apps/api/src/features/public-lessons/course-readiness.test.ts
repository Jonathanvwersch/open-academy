import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import type { EngineLearner } from '@open-academy/engine';
import { beforeEach, expect, test } from 'vitest';
import { pinFilteredDiscovery } from '../../../tests/mcp/filtered-discovery.fixture.js';
import { loadContent } from '../../content/load.js';
import { unknownCourseMessage } from '../../content/messages.js';
import { createPublicLessonsMcp } from './mcp.js';
import type { StudyAccess } from './study-activity.js';
import {
  presentCourseProgress,
  presentCourseReadiness,
  presentStudyProgress,
} from './study-progress-view.js';

beforeEach(pinFilteredDiscovery);

const fixture = loadContent('tests/fixtures/content');

test('course readiness normalizes a course id and points unknown courses to list_courses', async () => {
  const lookups: Array<string | undefined> = [];
  const learner = {
    course: async ({ courseId }: { courseId?: string }) => {
      lookups.push(courseId);
      return courseId === 'llm-inference'
        ? {
            status: 200 as const,
            body: {
              course: { id: courseId, title: 'LLM Inference', description: 'Run a model.' },
              courses: [],
              units: [],
              foundations: [],
              status: 'not_started',
              suggestedNext: [],
            },
          }
        : { status: 404 as const, body: { error: 'Course not found' } };
    },
  } as unknown as EngineLearner;
  const server = createPublicLessonsMcp(() => fixture, {
    origin: 'https://academy.example',
    study: {
      learner: () => learner,
      activeQuiz: async () => undefined,
      readPaperPage: async () => {
        throw new Error('unused');
      },
    } satisfies StudyAccess,
  });
  const client = new Client({ name: 'course-readiness-test', version: '1.0' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL('https://academy.example/api/mcp/study'), {
      fetch: (input, init) => server.fetch(new Request(input, init)),
    }),
  );
  try {
    const tools = (await client.listTools()).tools;
    const evidence = tools.find((tool) => tool.name === 'update_skill_evidence')?.description ?? '';
    const diagnostic =
      tools.find((tool) => tool.name === 'save_skill_diagnostic')?.description ?? '';
    expect(evidence).toContain('skillIds are lowercase kebab-case, such as activation-functions.');
    expect(evidence.includes('topicId')).toBe(false);
    expect(evidence.includes('courseId')).toBe(false);
    expect(diagnostic).toContain(
      'skillIds, topicId, and courseId are lowercase kebab-case, such as activation-functions.',
    );
    expect(tools.some((tool) => tool.name === 'course_readiness')).toBe(false);
    const courseProgress =
      tools.find((tool) => tool.name === 'get_course_progress')?.description ?? '';
    const studyProgress =
      tools.find((tool) => tool.name === 'get_study_progress')?.description ?? '';
    for (const description of [courseProgress, studyProgress]) {
      expect(description).toContain('An enrollment with no work started appears as enrolled.');
      expect(description).toContain('initialize enrollments');
    }
    expect(courseProgress).toContain('recommended next lesson');
    expect(studyProgress).toContain('reviews for due work');
    expect(`${evidence} ${courseProgress} ${studyProgress} ${unknownCourseMessage}`).not.toMatch(
      /[:—–]/,
    );

    for (const courseId of ['LLM-Inference', ' llm-inference', 'llm-inference ']) {
      const ready = await data(client, 'course_readiness', { courseId });
      expect(ready.course).toMatchObject({ id: 'llm-inference' });
    }
    expect(
      await errorBody(client, 'course_readiness', { courseId: 'nonexistent-course-xyz' }),
    ).toEqual({ error: unknownCourseMessage });
    expect(
      await errorBody(client, 'get_course_progress', { courseId: 'nonexistent-course-xyz' }),
    ).toEqual({ error: unknownCourseMessage });
    expect(lookups).toEqual([
      'llm-inference',
      'llm-inference',
      'llm-inference',
      'nonexistent-course-xyz',
      'nonexistent-course-xyz',
    ]);
  } finally {
    await client.close();
  }
});

test('course readiness matches course progress for unstarted, started, and unenrolled courses', async () => {
  const learner = readinessLearner();
  const padded = presented(await presentCourseReadiness(learner, ' Reinforcement-Learning '));
  expect(padded.status).toBe('enrolled');
  expect(padded.current).toBe(false);
  expect(padded.nextStep).toBeUndefined();
  expect(padded.course).toMatchObject({
    id: 'reinforcement-learning',
    entrySkills: [
      { skill: 'Read a probability table', topicId: 'probability', demonstrated: true },
    ],
  });
  expect(enrollmentState(padded.courses ?? [])).toEqual(expectedRows);

  for (const courseId of expectedRows.map((course) => course.id)) {
    const readiness = presented(await presentCourseReadiness(learner, courseId));
    const progress = presented(await presentCourseProgress(learner, courseId));
    const expected = expectedRows.find((course) => course.id === courseId);
    expect(readiness.status).toBe(expected?.status);
    expect(readiness.current).toBe(expected?.current);
    expect(progress.status).toBe(expected?.status);
    expect(progress.current).toBe(expected?.current);
    expect(readiness.nextStep).toBeUndefined();
    expect(typeof progress.nextStep).toBe('string');
    expect(enrollmentState(readiness.courses ?? [])).toEqual(expectedRows);
    expect(enrollmentState(progress.courses ?? [])).toEqual(expectedRows);
    expect(readiness.course).toMatchObject({ id: courseId });
    expect(progress.course).toEqual(readiness.course);
  }

  const catalog = presented(await presentStudyProgress(learner, 'courses'));
  expect(
    catalog.subjects?.flatMap((subject) =>
      subject.courses.map((course) => ({
        id: course.id,
        status: course.status,
        current: course.current,
      })),
    ),
  ).toEqual(expectedRows.map(({ id, status, current }) => ({ id, status, current })));
});

const enrolled = { status: 'enrolled', started: false, active: false, current: false };
const expectedRows = [
  { id: 'llm-inference', ...enrolled },
  { id: 'reinforcement-learning', ...enrolled },
  {
    id: 'deep-learning',
    status: 'active',
    started: true,
    active: true,
    current: true,
  },
  {
    id: 'probabilistic-ml',
    status: 'active',
    started: true,
    active: true,
    current: false,
  },
  { id: 'maths-for-ml', status: 'not_started', started: false, active: false, current: false },
  { id: 'nlp', status: 'paused', started: true, active: false, current: false },
  { id: 'vision', status: 'paused', started: false, active: false, current: false },
  { id: 'classic-ml', status: 'completed', started: true, active: false, current: false },
  { id: 'transformers', status: 'completed', started: true, active: false, current: false },
];

const library = [
  ['llm-inference', 'LLM Inference', 'active', 0, 10],
  ['reinforcement-learning', 'Reinforcement Learning', 'active', 0, 8],
  ['deep-learning', 'Deep Learning', 'active', 4, 10],
  ['probabilistic-ml', 'Probabilistic Machine Learning', 'active', 2, 9],
  ['maths-for-ml', 'Mathematics for Machine Learning', 'not_started', 0, 6],
  ['nlp', 'Natural Language Processing', 'paused', 3, 9],
  ['vision', 'Computer Vision', 'paused', 0, 5],
  ['classic-ml', 'Classic Machine Learning', 'completed', 7, 7],
  ['transformers', 'Transformers', 'active', 5, 5],
] as const;

function readinessLearner() {
  return {
    course: async ({ courseId }: { courseId?: string }) => {
      const selected = library.find((course) => course[0] === courseId);
      if (!selected) return { status: 404 as const, body: { error: 'Course not found' } };
      return {
        status: 200 as const,
        body: {
          status: selected[2],
          suggestedNext: [],
          course: {
            id: selected[0],
            title: selected[1],
            description: selected[1],
            entrySkills: [
              { skill: 'Read a probability table', topicId: 'probability', demonstrated: true },
            ],
          },
          courses: library.map((course) => ({
            id: course[0],
            title: course[1],
            description: course[1],
            topicsDone: course[3],
            topicsTotal: course[4],
            active: course[0] === courseId,
            started: course[2] !== 'not_started',
          })),
          units: [],
          foundations: [],
        },
      };
    },
    courseCatalog: async () => ({
      status: 200 as const,
      body: {
        subjects: [
          {
            id: 'ai',
            title: 'AI Academy',
            courses: library.map((course) => ({
              id: course[0],
              title: course[1],
              description: course[1],
              topicsDone: course[3],
              topicsTotal: course[4],
              status: course[2],
              lastStudiedAt: null,
              startNeeded: course[2] === 'not_started',
            })),
          },
        ],
      },
    }),
    today: async () => ({
      status: 200 as const,
      body: {
        courseTitle: 'Deep Learning',
        studyCourses: [{ id: 'deep-learning', title: 'Deep Learning' }],
      },
    }),
  } as unknown as EngineLearner;
}

function presented(result: { status: number; body: unknown }) {
  expect(result.status).toBe(200);
  return result.body as {
    status: string;
    current: boolean;
    nextStep?: string;
    course: { id: string; entrySkills?: unknown };
    courses?: Array<Record<string, unknown>>;
    subjects?: Array<{ courses: Array<Record<string, unknown>> }>;
  };
}

function enrollmentState(courses: Array<Record<string, unknown>>) {
  return courses.map((course) => ({
    id: course.id,
    status: course.status,
    started: course.started,
    active: course.active,
    current: course.current,
  }));
}

async function data(client: Client, name: string, args: Record<string, unknown>) {
  const result = await client.callTool({ name, arguments: args });
  expect(result.isError).not.toBe(true);
  const structured = result.structuredContent as { data?: { course?: { id: string } } } | undefined;
  return (
    structured?.data ??
    (JSON.parse((result.content as { text: string }[])[0]?.text ?? '{}') as {
      course?: { id: string };
    })
  );
}

async function errorBody(client: Client, name: string, args: Record<string, unknown>) {
  const result = await client.callTool({ name, arguments: args });
  expect(result.isError).toBe(true);
  return JSON.parse((result.content as { text: string }[])[0]?.text ?? '{}') as { error?: string };
}
