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

test('study_progress plan keeps the default onboarding for a brand-new learner', async () => {
  const { client, close } = await signedInClient();
  try {
    const plan = await data(client, 'study_progress', { view: 'plan' });
    expect(plan.needsCourseChoice).toBe(true);
    expect(plan.studyCourses).toEqual([]);
    expect(plan.courseTitle).toBe('Machine Learning Foundations');
    expect(plan.unitTitle).toBe('ML fundamentals');
    expect(plan.nextStep).toBe('Pick a course and start its first lesson.');
    expect(plan.drafts).toBeUndefined();
    expect(plan.diagnostic).toBeUndefined();
    const progress = await data(client, 'study_progress', { view: 'progress' });
    expect(progress.nextStep).toContain('No courses are started yet');
  } finally {
    await close();
  }
});

test('study_progress surfaces an unpublished draft when no course is enrolled', async () => {
  const { client, close } = await signedInClient();
  try {
    const draft = await data(client, 'save_course_draft', { title: draftTitle, files: {} });
    const plan = await data(client, 'study_progress', { view: 'plan' });
    expectUnstartedPlan(plan);
    expect(plan.drafts).toEqual([
      expect.objectContaining({ id: draft.id, title: draftTitle, kind: 'course' }),
    ]);
    expect(plan.nextStep).toContain(draftTitle);
    expect(plan.nextStep).toContain(draft.id);
    expect(plan.next).toBe('open_draft');
    expect(plan.arguments).toEqual({ id: draft.id });
    const progress = await data(client, 'study_progress');
    expect(progress.nextStep).toContain(draft.id);
    expect(progress.nextStep).not.toContain('Machine Learning Foundations');
  } finally {
    await close();
  }
});

test('study_progress surfaces an open diagnostic when no course is enrolled', async () => {
  const { client, close } = await signedInClient();
  try {
    const diagnostic = await data(client, 'save_skill_diagnostic', {
      topic: diagnosticTopic,
      skills,
    });
    expect(diagnostic.complete).toBe(false);
    const plan = await data(client, 'study_progress', { view: 'plan' });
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
    const skillsView = await data(client, 'study_progress', { view: 'skills' });
    expect(skillsView.diagnosticId).toBe(diagnostic.diagnosticId);
    expect(skillsView.nextStep).toContain(diagnostic.diagnosticId);
  } finally {
    await close();
  }
});

test('study_progress surfaces both an open diagnostic and unpublished draft', async () => {
  const { client, close } = await signedInClient();
  try {
    const draft = await data(client, 'save_course_draft', { title: draftTitle, files: {} });
    const diagnostic = await data(client, 'save_skill_diagnostic', {
      topic: diagnosticTopic,
      skills,
    });
    const plan = await data(client, 'study_progress', { view: 'plan' });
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
    const courses = await data(client, 'course_progress');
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
