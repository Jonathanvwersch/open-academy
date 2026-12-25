import { randomUUID } from 'node:crypto';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { createTestGoogle, signInWithTestGoogle } from '../auth/google-fixture.js';
import { connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const content = loadContent('content');
const google = createTestGoogle();

afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

const skills = [
  { id: 'accounts', label: 'Read accounts' },
  { id: 'entries', label: 'Post entries' },
  { id: 'statements', label: 'Prepare statements' },
  { id: 'adjust', label: 'Adjusting entries' },
];
const diagnosticTopic = '2027年CPA专业阶段《会计》基础摸底';
const draftTitle = '2027年CPA专业阶段《会计》私人备考（2026考纲暂用·待摸底完善）';

test('get_study_progress plan keeps the default onboarding for a brand-new learner', async () => {
  const { client, close } = await signedInClient();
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
    expect(progress.nextStep).toContain('No courses are started yet');
    const week = await data(client, 'get_study_progress', { view: 'week' });
    expect(week.units).toEqual([]);
    expect(week.nextStep).toContain('list_courses');
    const reviews = await data(client, 'get_study_progress', { view: 'reviews' });
    expect(reviews.dueNow).toBe(0);
    expect(reviews.nextStep).toContain('list_courses');
  } finally {
    await close();
  }
});

test('get_study_progress surfaces an unpublished draft when no course is enrolled', async () => {
  const { client, close } = await signedInClient();
  try {
    const draft = await data(client, 'save_course_draft', { title: draftTitle, files: {} });
    const plan = await data(client, 'get_study_progress', { view: 'plan' });
    expectUnstartedPlan(plan);
    expect(plan.drafts).toEqual([
      expect.objectContaining({ id: draft.id, title: draftTitle, kind: 'course' }),
    ]);
    expect(plan.nextStep).toContain(draftTitle);
    expect(plan.nextStep).toContain(draft.id);
    expect(plan.next).toBe('open_draft');
    expect(plan.arguments).toEqual({ id: draft.id });
    const progress = await data(client, 'get_study_progress');
    expect(progress.nextStep).toContain(draft.id);
    expect(progress.nextStep).not.toContain('Machine Learning Foundations');
  } finally {
    await close();
  }
});

test('get_study_progress surfaces an open diagnostic when no course is enrolled', async () => {
  const { client, close } = await signedInClient();
  try {
    const diagnostic = await data(client, 'save_skill_diagnostic', {
      topic: diagnosticTopic,
      skills,
    });
    expect(diagnostic.complete).toBe(false);
    const plan = await data(client, 'get_study_progress', { view: 'plan' });
    expectUnstartedPlan(plan);
    expect(plan.diagnostic).toMatchObject({
      diagnosticId: diagnostic.diagnosticId,
      topic: diagnosticTopic,
      complete: false,
    });
    expect(plan.nextStep).toContain(diagnosticTopic);
    expect(plan.nextStep).toContain(diagnostic.diagnosticId);
    expect(plan.next).toBe('read_skill_map');
    expect(plan.arguments).toEqual({ diagnosticId: diagnostic.diagnosticId });
    const skillsView = await data(client, 'get_study_progress', { view: 'skills' });
    expect(skillsView.diagnosticId).toBe(diagnostic.diagnosticId);
    expect(skillsView.nextStep).toContain(diagnostic.diagnosticId);
  } finally {
    await close();
  }
});

test('get_study_progress surfaces both an open diagnostic and unpublished draft', async () => {
  const { client, close } = await signedInClient();
  try {
    const draft = await data(client, 'save_course_draft', { title: draftTitle, files: {} });
    const diagnostic = await data(client, 'save_skill_diagnostic', {
      topic: diagnosticTopic,
      skills,
    });
    const plan = await data(client, 'get_study_progress', { view: 'plan' });
    expectUnstartedPlan(plan);
    expect(plan.diagnostic).toMatchObject({
      diagnosticId: diagnostic.diagnosticId,
      topic: diagnosticTopic,
    });
    expect(plan.drafts).toEqual([
      expect.objectContaining({ id: draft.id, title: draftTitle, kind: 'course' }),
    ]);
    expect(plan.nextStep).toContain(diagnostic.diagnosticId);
    expect(plan.nextStep).toContain(draft.id);
    expect(plan.nextStep).not.toContain('Pick a course and start its first lesson.');
    expect(JSON.stringify(plan)).not.toContain('Machine Learning Foundations');
    expect(JSON.stringify(plan)).not.toContain('ML fundamentals');
    const courses = await data(client, 'get_course_progress');
    expect(courses.nextStep).toContain(diagnostic.diagnosticId);
    expect(courses.nextStep).not.toContain('Machine Learning Foundations is a good place');
  } finally {
    await close();
  }
});

async function signedInClient() {
  const app = createApp({
    db,
    auth: (await google).auth,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const learner = await connect(
    app,
    'allow',
    await signInWithTestGoogle(app, await google, randomUUID()),
  );
  const client = await learner.open();
  return { client, close: () => client.close() };
}

function expectUnstartedPlan(plan: {
  needsCourseChoice: boolean;
  studyCourses: unknown[];
  courseTitle: string;
  unitTitle: string;
  nextStep: string;
}) {
  expect(plan.needsCourseChoice).toBe(true);
  expect(plan.studyCourses).toEqual([]);
  expect(plan.courseTitle).toBe('');
  expect(plan.unitTitle).toBe('');
  expect(plan.nextStep).not.toMatch(/[:—–]/);
  expect(plan.nextStep).not.toContain('Machine Learning Foundations');
  expect(plan.nextStep).not.toContain('Pick a course and start its first lesson.');
}

test('a fresh account can follow the enrollment handoff and switch courses', async () => {
  const { client, close } = await signedInClient();
  try {
    const catalog = await data(client, 'get_course_progress');
    expect(catalog.next).toBe('start_course');
    for (const courseId of ['ml-foundations', 'maths-for-ml']) {
      const choice = await data(client, 'choose_active_course', { courseId });
      expect(choice).toMatchObject({ next: 'start_course', arguments: { courseId } });
      const started = await data(client, choice.next, choice.arguments);
      const activity = await data(client, started.next, started.arguments);
      expect(activity.conceptId).toBe(courseId === 'ml-foundations' ? 'what-is-ml' : 'vectors');
    }
  } finally {
    await close();
  }
});

test('an unfinished diagnostic can resume from the returned probes', async () => {
  const { client, close } = await signedInClient();
  try {
    const topic = diagnosticTopic;
    const probe = { skillIds: ['accounts'], demonstrates: 2, result: 'correct', help: 'none' };
    const { diagnosticId } = await data(client, 'save_skill_diagnostic', {
      topic,
      skills,
      probes: [probe],
    });
    expect(await data(client, 'get_next_activity')).toMatchObject({
      next: 'read_skill_map',
      arguments: { diagnosticId },
    });
    const map = await data(client, 'read_skill_map', { diagnosticId });
    expect(map.probes).toEqual([probe]);
    const saved = await data(client, 'save_skill_diagnostic', {
      diagnosticId,
      topic,
      probes: [...map.probes, { ...probe, skillIds: ['entries'], demonstrates: 1 }],
    });
    expect(saved.questionsAsked).toBe(2);
  } finally {
    await close();
  }
});
