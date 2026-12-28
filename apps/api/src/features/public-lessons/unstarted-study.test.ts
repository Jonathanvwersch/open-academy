import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import type { EngineLearner } from '@open-academy/engine';
import { expect, test } from 'vitest';
import { loadContent } from '../../content/load.js';
import { createPublicLessonsMcp } from './mcp.js';
import type { ListedStudyDraft, StudyAccess } from './study-activity.js';
import { applyUnstartedStudy, unstartedNextStep } from './unstarted-study.js';

const fixture = loadContent('tests/fixtures/content');
const ok = (body: unknown) => ({ status: 200 as const, body });
const diagnosticId = '11111111-1111-4111-8111-111111111111';
const draftId = '22222222-2222-4222-8222-222222222222';
const diagnosticTopic = '2027年CPA专业阶段《会计》基础摸底';
const draftTitle = '2027年CPA专业阶段《会计》私人备考（2026考纲暂用·待摸底完善）';

const unpublishedDraft: ListedStudyDraft = {
  id: draftId,
  title: draftTitle,
  kind: 'course',
  revision: 1,
  publishedVersion: null,
};

const openDiagnostic = {
  kind: 'diagnostic',
  diagnosticId,
  topic: diagnosticTopic,
  complete: false,
  phase: 'diagnostic',
  map: '',
  skills: [],
  teachFirst: [],
  startingKnowledge: '',
  guidance: 'Ask the next question.',
};

test('unstarted next steps name the diagnostic or draft without catalog defaults', () => {
  expect(
    unstartedNextStep({
      drafts: [{ id: draftId, title: draftTitle, kind: 'course', revision: 1 }],
      diagnostic: { diagnosticId, topic: diagnosticTopic, complete: false },
    }),
  ).toContain(diagnosticTopic);
  expect(
    unstartedNextStep({
      drafts: [{ id: draftId, title: draftTitle, kind: 'course', revision: 1 }],
    }),
  ).toContain(draftId);
  expect(
    unstartedNextStep({
      drafts: [],
      diagnostic: { diagnosticId, topic: diagnosticTopic, complete: false },
    }),
  ).toContain(diagnosticId);
  expect(
    unstartedNextStep({
      drafts: [{ id: draftId, title: draftTitle, kind: 'course', revision: 1 }],
      diagnostic: { diagnosticId, topic: diagnosticTopic, complete: false },
    }),
  ).not.toMatch(/[:—–]/);
});

test('plan view surfaces an open diagnostic and unpublished draft instead of ML Foundations', async () => {
  const client = await openClient({
    diagnostic: openDiagnostic,
    drafts: [unpublishedDraft],
  });
  try {
    const plan = await data(client, 'get_study_progress', { view: 'plan' });
    expectUnstartedPlan(plan);
    expect(plan.diagnostic).toMatchObject({
      diagnosticId,
      topic: diagnosticTopic,
      complete: false,
    });
    expect(plan.drafts).toEqual([{ id: draftId, title: draftTitle, kind: 'course', revision: 1 }]);
    expect(plan.nextStep).toContain(diagnosticTopic);
    expect(plan.nextStep).toContain(diagnosticId);
    expect(plan.nextStep).toContain(draftTitle);
    expect(plan.nextStep).toContain(draftId);
    expect(plan.next).toBe('read_skill_map');
    expect(plan.arguments).toEqual({ diagnosticId });
    const progress = await data(client, 'get_study_progress');
    expect(progress.nextStep).toContain(diagnosticId);
    expect(progress.nextStep).not.toContain('Machine Learning Foundations');
    const courses = await data(client, 'get_course_progress');
    expect(courses.nextStep).toContain(draftId);
    expect(courses.nextStep).not.toContain('Machine Learning Foundations');
    expect(JSON.stringify({ plan, progress, courses })).not.toContain('Pick a course and start');
  } finally {
    await client.close();
  }
});

test('plan view surfaces only an unpublished draft when no diagnostic is saved', async () => {
  const client = await openClient({ drafts: [unpublishedDraft] });
  try {
    const plan = await data(client, 'get_study_progress', { view: 'plan' });
    expectUnstartedPlan(plan);
    expect(plan.diagnostic).toBeUndefined();
    expect(plan.drafts).toEqual([{ id: draftId, title: draftTitle, kind: 'course', revision: 1 }]);
    expect(plan.nextStep).toContain(draftTitle);
    expect(plan.nextStep).toContain(draftId);
    expect(plan.next).toBe('open_draft');
    expect(plan.arguments).toEqual({ id: draftId });
    expect(plan.nextStep).not.toContain('Pick a course');
  } finally {
    await client.close();
  }
});

test('plan view surfaces only an open diagnostic when no draft is saved', async () => {
  const client = await openClient({ diagnostic: openDiagnostic });
  try {
    const plan = await data(client, 'get_study_progress', { view: 'plan' });
    expectUnstartedPlan(plan);
    expect(plan.drafts).toEqual([]);
    expect(plan.diagnostic).toMatchObject({ diagnosticId, topic: diagnosticTopic });
    expect(plan.nextStep).toContain(diagnosticTopic);
    expect(plan.nextStep).toContain(diagnosticId);
    expect(plan.next).toBe('read_skill_map');
    expect(plan.arguments).toEqual({ diagnosticId });
    const skills = await data(client, 'get_study_progress', { view: 'skills' });
    expect(skills.diagnosticId).toBe(diagnosticId);
    expect(skills.nextStep).toContain(diagnosticId);
    expect(skills.nextStep).not.toContain('Machine Learning Foundations');
  } finally {
    await client.close();
  }
});

test('brand-new learners still get the default course choice plan', async () => {
  const client = await openClient({});
  try {
    const plan = await data(client, 'get_study_progress', { view: 'plan' });
    expect(plan.needsCourseChoice).toBe(true);
    expect(plan.studyCourses).toEqual([]);
    expect(plan.courseTitle).toBe('Machine Learning Foundations');
    expect(plan.unitTitle).toBe('ML fundamentals');
    expect(plan.nextStep).toBe(
      'Build a private lesson on any topic with save_private_lesson, or pick a course and start its first lesson.',
    );
    expect(plan.drafts).toBeUndefined();
    expect(plan.diagnostic).toBeUndefined();
    const progress = await data(client, 'get_study_progress', { view: 'progress' });
    expect(progress.nextStep).toBe(
      'No courses are started yet. Ask what the learner wants to study. Build a private lesson on any topic with save_private_lesson, call list_courses, or start a skill diagnostic.',
    );
  } finally {
    await client.close();
  }
});

test('published course drafts do not replace the default plan', async () => {
  const client = await openClient({
    drafts: [{ ...unpublishedDraft, publishedVersion: 1 }],
  });
  try {
    const plan = await data(client, 'get_study_progress', { view: 'plan' });
    expect(plan.nextStep).toBe(
      'Build a private lesson on any topic with save_private_lesson, or pick a course and start its first lesson.',
    );
    expect(plan.courseTitle).toBe('Machine Learning Foundations');
  } finally {
    await client.close();
  }
});

test('default progress resumes a standalone session before suggesting a missing topic', async () => {
  const learner = unstartedLearner();
  const activeSessionId = '33333333-3333-4333-8333-333333333333';
  const presented = await applyUnstartedStudy(
    { ...learner, today: async () => ok({ ...emptyToday(), activeSessionId }) },
    'progress',
    await learner.progressSummary(),
    { interests: { remember: async () => {}, suggestion: async () => 'Try Swahili' } },
  );
  expect(presented.body).toMatchObject({
    nextStep: 'Resume the lesson already in progress.',
    subjects: [],
  });
});

test('enrolled learners keep the course plan even when a draft exists', async () => {
  const presented = await applyUnstartedStudy(
    enrolledLearner(),
    'plan',
    ok({
      needsCourseChoice: false,
      courseTitle: 'Deep Learning',
      unitTitle: 'Neural networks',
      studyCourses: [{ id: 'deep-learning', title: 'Deep Learning' }],
      nextStep: 'Continue Deep Learning. The next work is in Neural networks.',
    }),
    { listDrafts: async () => [unpublishedDraft] },
  );
  expect(presented.body).toMatchObject({
    courseTitle: 'Deep Learning',
    nextStep: 'Continue Deep Learning. The next work is in Neural networks.',
  });
  expect((presented.body as { drafts?: unknown }).drafts).toBeUndefined();
});

function expectUnstartedPlan(plan: Payload) {
  expect(plan.needsCourseChoice).toBe(true);
  expect(plan.studyCourses).toEqual([]);
  expect(plan.courseTitle).toBe('');
  expect(plan.unitTitle).toBe('');
  expect(plan.courseTitle).not.toBe('Machine Learning Foundations');
  expect(plan.unitTitle).not.toBe('ML fundamentals');
  expect(plan.nextStep).not.toContain('Machine Learning Foundations');
  expect(plan.nextStep).not.toContain('ML fundamentals');
  expect(plan.nextStep).not.toContain('Pick a course and start its first lesson.');
  expect(plan.nextStep).not.toMatch(/[:—–]/);
  expect(JSON.stringify(plan)).not.toContain('Machine Learning Foundations');
  expect(JSON.stringify(plan)).not.toContain('ML fundamentals');
}

function emptyToday() {
  return {
    dueReviews: 0,
    courseTitle: 'Machine Learning Foundations',
    unitTitle: 'ML fundamentals',
    objective: 'ML fundamentals',
    needsCourseChoice: true,
    activeSessionId: null,
    studyCourses: [],
    plan: { activities: [{ kind: 'learn', conceptTitle: 'Supervised learning' }] },
  };
}

function unstartedLearner(diagnostic?: typeof openDiagnostic) {
  return {
    today: async () => ok(emptyToday()),
    dueReviewCount: async () => ok({ dueNow: 0 }),
    reviews: async () => ok({ dueNow: 0, topics: [], upcoming: [] }),
    progressSummary: async () =>
      ok({ topicsDone: 0, topicsTotal: 0, studyTimeHours: 0, subjects: [], streakDays: 0 }),
    planWeek: async () => ok({ units: [{ title: 'ML fundamentals' }], mastery: [] }),
    studyMap: async () => ok({ groups: [], nodes: [], edges: [] }),
    settings: async () => ok({}),
    readSkillMap: async () =>
      ok(
        diagnostic ?? {
          kind: 'empty',
          topic: 'No skill map yet',
          map: '',
          skills: [],
          teachFirst: [],
        },
      ),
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
  } as unknown as EngineLearner;
}

function enrolledLearner() {
  return {
    today: async () =>
      ok({
        studyCourses: [{ id: 'deep-learning', title: 'Deep Learning' }],
        courseTitle: 'Deep Learning',
      }),
    readSkillMap: async () => ok(openDiagnostic),
  } as unknown as EngineLearner;
}

async function openClient({
  diagnostic,
  drafts = [],
  duePrivateLessons,
  learner = unstartedLearner(diagnostic),
}: {
  diagnostic?: typeof openDiagnostic;
  drafts?: ListedStudyDraft[];
  duePrivateLessons?: StudyAccess['duePrivateLessons'];
  learner?: EngineLearner;
}) {
  const access = {
    learner: () => learner,
    activeQuiz: async () => undefined,
    readPaperPage: async () => {
      throw new Error('unused');
    },
    listDrafts: async () => drafts,
    duePrivateLessons,
  } satisfies StudyAccess;
  const server = createPublicLessonsMcp(() => fixture, {
    origin: 'https://academy.example',
    study: access,
  });
  const client = new Client({ name: 'unstarted-study-test', version: '1.0' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL('https://academy.example/api/mcp/study'), {
      fetch: (input, init) => server.fetch(new Request(input, init)),
    }),
  );
  return client;
}

type Payload = {
  needsCourseChoice: boolean;
  studyCourses: unknown[];
  courseTitle: string;
  unitTitle: string;
  nextStep: string;
  drafts?: unknown;
  diagnostic?: unknown;
  diagnosticId?: string;
  next?: string;
  arguments?: Record<string, unknown>;
};

async function data(client: Client, name: string, args: Record<string, unknown> = {}) {
  const result = await client.callTool({ name, arguments: args });
  expect(result.isError).not.toBe(true);
  const structured = result.structuredContent as { data?: Payload } | undefined;
  if (structured?.data) return structured.data;
  return JSON.parse((result.content as { text: string }[])[0]?.text ?? '{}') as Payload;
}

test('an edit after publishing is an unpublished revision', async () => {
  const client = await openClient({
    drafts: [{ ...unpublishedDraft, revision: 2, publishedVersion: 1 }],
  });
  try {
    expect(await data(client, 'get_study_progress', { view: 'plan' })).toMatchObject({
      next: 'open_draft',
      arguments: { id: draftId },
    });
  } finally {
    await client.close();
  }
});

test('reviews keep the oldest due handoff when an unstarted learner has a saved draft', async () => {
  const learner = unstartedLearner();
  const id = '33333333-3333-4333-8333-333333333333';
  const topic = {
    conceptId: 'vectors',
    title: 'Vector basics',
    due: true,
    dueInDays: -1,
    kinds: ['conceptual'],
    dueAt: '2026-06-02T12:00:00Z',
  };
  learner.reviews = async () => ok({ dueNow: 1, topics: [topic], upcoming: [] });
  learner.dueReviewCount = async () => ok({ dueNow: 1 });
  const client = await openClient({
    learner,
    drafts: [unpublishedDraft],
    duePrivateLessons: async () => [
      {
        id,
        title: 'Scale maps',
        revision: 1,
        dueAt: '2026-06-01T12:00:00Z',
        overdue: true,
        next: 'open_draft',
        arguments: { id },
      },
    ],
  });
  try {
    const reviews = () => data(client, 'get_study_progress', { view: 'reviews' });
    const lesson = await reviews();
    expect(lesson.drafts).toContainEqual(expect.objectContaining({ id: draftId }));
    expect(lesson).toMatchObject({ next: 'open_draft', arguments: { id } });
    expect(lesson.nextStep).toContain('Scale maps');
    expect(lesson.nextStep).toContain('open_draft');
    expect(lesson.nextStep).toContain(id);
    expect(lesson.nextStep).not.toContain(draftId);

    topic.dueAt = '2026-05-31T12:00:00Z';
    const course = await reviews();
    expect(course).toMatchObject({
      next: 'get_next_activity',
      arguments: { reviewNow: true, reviewTopicId: 'vectors' },
    });
    expect(course.nextStep).toContain(topic.title);
    expect(course.nextStep).toContain('get_next_activity');
    expect(course.nextStep).not.toContain(draftId);
  } finally {
    await client.close();
  }
});
