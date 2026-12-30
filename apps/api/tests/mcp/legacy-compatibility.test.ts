import { randomUUID } from 'node:crypto';
import { glob, readFile } from 'node:fs/promises';
import type { CourseDetailPayload } from '@open-academy/engine/api';
import { wrongAnswerFor } from '@open-academy/engine/internal/simulator/support';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeEach, expect, onTestFinished, test } from 'vitest';
import { parse } from 'yaml';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { courseReleases, paperFiles, paperPages, users } from '../../src/db/schema.js';
import { repositoryPath } from '../../src/paths.js';
import { createTestGoogle, signInWithTestGoogle } from '../auth/google-fixture.js';
import { pinFilteredDiscovery } from './filtered-discovery.fixture.js';
import { call, connect, data, removeTestConnections } from './study-client.js';
import { guestToolNames, legacyStudyToolNames, signedInToolNames } from './tool-names.fixture.js';

beforeEach(pinFilteredDiscovery);

const db = createDb(env.TEST_DATABASE_URL);
const content = loadContent('tests/fixtures/content');
const courseId = 'fixture-course';

afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

async function openGuest(pack?: Awaited<typeof content>) {
  const app = createApp({
    db,
    content: pack ?? (await content),
    demo: { ttlHours: 24 },
    tutorProvider: null,
    authClock: () => new Date('2026-01-08T12:00:00Z'),
    paperFetcher: {
      fetch: () => readFile(repositoryPath('tests', 'fixtures', 'papers', 'fixture-paper-one.pdf')),
    },
  });
  const client = await (await connect(app)).open();
  onTestFinished(() => client.close());
  return client;
}

test('guests discover 53 tools and all 65 original study names resolve through tools/call', async () => {
  const client = await openGuest();
  const { tools } = await client.listTools();
  expect(tools).toHaveLength(53);
  expect(tools.map(({ name }) => name).sort()).toEqual(guestToolNames);

  const end = tools.find(({ name }) => name === 'end_session');
  expect(end?.inputSchema.properties).toHaveProperty('sessionId');
  expect(end?.inputSchema.required ?? []).not.toContain('sessionId');

  type StudyTool = (typeof legacyStudyToolNames)[number];
  const validInputs: Partial<Record<StudyTool, Record<string, unknown>>> = {
    course_authoring_guide: {},
    course_extension_context: { courseId },
    course_progress: {},
    course_readiness: { courseId },
    current_lesson: {},
    end_session: {},
    get_started: {},
    list_courses: {},
    list_drafts: {},
    list_lessons: {},
    next_activity: {},
    read_lesson: { lessonId: 'vectors' },
    read_paper: {},
    read_project: {},
    read_skill_map: {},
    save_course_draft: { title: 'Compatibility draft', files: {} },
    set_quiz_time: { multiplier: 2 },
    sign_up: {},
    start_course: { courseId },
    study_progress: {},
    tutoring_memory: {},
    update_study_settings: { quizTimeMultiplier: 1 },
  };
  const domainErrors: Partial<Record<StudyTool, string>> = {
    build_from_lesson: 'Provide exactly one of lessonId or seriesId',
    review_timed_quiz: 'Quiz not found',
  };
  // Invoke the historical names even if a later registry hides some of them.
  for (const name of legacyStudyToolNames) {
    const args = validInputs[name];
    const result = await call(client, name, args);
    if (args) {
      expect(result.isError, name).not.toBe(true);
      expect(result.structuredContent, name).toBeDefined();
    } else {
      // Require the tool's own validation or domain error, never a generic failure.
      const error = domainErrors[name] ?? `${name} {`;
      expect(result.isError, name).toBe(true);
      expect(result.content[0], name).toMatchObject({ text: expect.stringContaining(error) });
    }
  }
});

test('study calls with missing required fields name the retry without SDK errors', async () => {
  env.ACADEMY_MCP_FILTERED_DISCOVERY = false;
  const client = await openGuest();
  const { tools } = await client.listTools();
  for (const { name, inputSchema } of tools) {
    if (!inputSchema.required?.length) continue;
    const result = await call(client, name);
    expect(result.isError, name).toBe(true);
    expect(result.content[0], name).toMatchObject({ text: expect.stringContaining(`${name} {`) });
    expect(result.content[0], name).toMatchObject({
      text: expect.not.stringMatching(/[:—]|validation error|Invalid arguments|Invalid input/),
    });
  }
  const invalidEnd = await call(client, 'end_session', { sessionId: 'bad' });
  expect(invalidEnd.isError).toBe(true);
  expect(invalidEnd.content[0]).toMatchObject({
    text: expect.stringMatching(
      /end_session \{sessionId\}.*course or standalone.*end_session \{\}.*chat topics, private lessons or decks/,
    ),
  });
  for (const name of ['get_next_activity', 'next_activity']) {
    const result = await call(client, name, { sessionId: 'bad' });
    expect(result.isError).toBe(true);
    expect(result.content[0]).toMatchObject({ text: expect.stringContaining(`Call ${name} {}`) });
  }
});

test('discovered output contracts accept empty, active and ended study results', async () => {
  const client = await openGuest();
  expect(await data(client, 'list_drafts')).toEqual([]);
  expect(await data(client, 'get_current_lesson')).toEqual({ stage: 'no_current_lesson' });
  expect(await data(client, 'read_skill_map')).toMatchObject({ kind: 'empty', skills: [] });
  const missing = await call(client, 'open_draft', { id: randomUUID() });
  expect(missing.isError).toBe(true);
  expect(missing.structuredContent).toBeUndefined();

  await data(client, 'start_course', { courseId });
  for (const view of [
    'courses',
    'progress',
    'week',
    'reviews',
    'map',
    'plan',
    'settings',
    'skills',
  ]) {
    const result = await call(client, 'get_study_progress', { view });
    expect(result.isError, view).not.toBe(true);
    expect(result.structuredContent).toEqual({
      data: JSON.parse((result.content[0] as { text: string }).text),
    });
  }
  expect(await data(client, 'set_study_focus', { subjectId: null })).toEqual({
    focusSubjectId: null,
  });
  for (const status of ['paused', 'active']) {
    expect(await data(client, 'set_course_enrollment', { courseId, status })).toEqual({
      id: courseId,
      status,
    });
  }
  const { sessionId } = await data(client, 'study_topic', { topicId: 'vectors' });
  expect(
    await data(client, 'replan_session', { sessionId, remainingBudgetMinutes: 10 }),
  ).toMatchObject({ activities: expect.any(Array) });
  await data(client, 'end_session', { sessionId });
  expect(await data(client, 'get_current_lesson', { sessionId })).toMatchObject({
    stage: 'session_ended',
  });
});

test('set_quiz_time persists the same multiplier as update_study_settings', async () => {
  const client = await openGuest();
  const canonical = await data(client, 'update_study_settings', { quizTimeMultiplier: 2 });
  expect(await data(client, 'get_study_progress', { view: 'settings' })).toMatchObject(canonical);
  await data(client, 'update_study_settings', { quizTimeMultiplier: 1 });
  const legacy = await data(client, 'set_quiz_time', { multiplier: 2 });
  expect(legacy.quizTimeMultiplier).toBe(2);
  expect(await data(client, 'get_study_progress', { view: 'settings' })).toMatchObject({
    quizTimeMultiplier: 2,
  });
  expect(canonical).toEqual(legacy);
});

test('course_readiness retains the course and prerequisite evidence exposed by get_course_progress', async () => {
  const client = await openGuest();
  await data(client, 'start_course', { courseId });
  const readiness = await data(client, 'course_readiness', { courseId });
  const progress = await data(client, 'get_course_progress', { courseId });
  expect(readiness.course.id).toBe(courseId);
  expect(readiness.units.length).toBeGreaterThan(0);
  expect(readiness).toMatchObject({
    courses: progress.courses,
    course: progress.course,
    status: progress.status,
    current: progress.current,
    units: progress.units,
    foundations: progress.foundations,
  });
  expect(readiness.nextStep).toBeUndefined();
  expect(progress.nextStep).toEqual(expect.any(String));
});

test.each([
  { name: 'placement_unknown', level: 0 },
  { name: 'submit_answer', level: 0 },
  { name: 'submit_answer', level: 1 },
])('$name scores the same placement question at level $level', async ({ name, level }) => {
  const client = await openGuest();
  // This fixture has a single topic, so the next read returns the final skill levels.
  const { id: placementId } = await data(client, 'start_placement', {
    courseId: 'fixture-third-course',
  });
  const { target, tutoring } = await data(client, 'get_placement_question', { placementId });
  expect(tutoring.guidance).toMatch(/submit_answer.*answer.dontKnow/);
  const { exerciseId } = target;
  const args =
    name === 'placement_unknown'
      ? { placementId, exerciseId }
      : {
          target,
          answer: level === 0 ? { dontKnow: true } : wrongAnswerFor(await content, exerciseId),
        };
  expect(await data(client, name, args)).toMatchObject({ complete: true });
  const result = await data(client, 'get_placement_question', { placementId });
  expect(result.skills).toEqual([expect.objectContaining({ id: 'switching-topic', level })]);
});

test('a placement unknown cannot consume a lesson check', async () => {
  const client = await openGuest();
  await data(client, 'start_course', { courseId });
  const { target, sessionId } = await data(client, 'study_topic', {
    topicId: 'vectors',
    lessonMode: 'check',
  });
  expect(target.kind).toBe('lesson');
  const result = await call(client, 'submit_answer', { target, answer: { dontKnow: true } });
  expect(result.isError).toBe(true);
  expect(result.structuredContent).toBeUndefined();
  expect(JSON.parse((result.content[0] as { text: string }).text)).toEqual({
    error: 'Use dontKnow only for placement questions.',
  });
  expect(
    (await data(client, 'get_next_activity', { sessionId, lessonMode: 'check' })).target,
  ).toEqual(target);
});

test('paper tools read a local page and retain notes and the completed summary', async () => {
  const base = await content;
  const pack = { ...base, papersById: new Map(base.papersById) };
  const paper = pack.papersById.get('fixture-paper-one');
  if (!paper) throw new Error('Missing paper fixture');
  const paperId = `mcp-paper-${randomUUID()}`;
  pack.papersById.set(paperId, { ...paper, id: paperId });
  onTestFinished(async () => {
    await db.delete(paperPages).where(eq(paperPages.paperId, paperId));
    await db.delete(paperFiles).where(eq(paperFiles.paperId, paperId));
  });
  const client = await openGuest(pack);
  expect(await data(client, 'read_paper', { paperId })).toMatchObject({ paper: { id: paperId } });
  expect(await data(client, 'read_paper_page', { paperId, page: 2 })).toMatchObject({
    paperId,
    page: 2,
    text: expect.stringContaining('Fixture page two'),
  });
  const notes = { claim: 'The proposed method improves prediction.' };
  await data(client, 'save_paper_notes', { paperId, lastPage: 2, notes });
  const summary = 'The paper compares predictions with the measured values.';
  const saved = await data(client, 'submit_paper_summary', { paperId, summary });
  expect(saved.completedAt).toBeTruthy();
  expect(await data(client, 'read_paper', { paperId })).toMatchObject({
    progress: { notes, lastPage: 2, summary, completedAt: saved.completedAt },
  });
});

test('project tools accept local verifier results and report completion', async () => {
  const client = await openGuest();
  const results = JSON.parse(
    await readFile(repositoryPath('tests', 'fixtures', 'project-results.json'), 'utf8'),
  );
  const projectId = results.project;
  expect(await data(client, 'read_project', { projectId })).toMatchObject({
    project: { id: projectId },
    submitted: false,
  });
  expect(await data(client, 'submit_project', results)).toMatchObject({ status: 'completed' });
  expect(await data(client, 'read_project', { projectId })).toMatchObject({
    submitted: true,
    status: 'completed',
    latestSubmission: { results },
  });
});

async function courseFiles() {
  const cwd = repositoryPath('tests', 'fixtures', 'content');
  const files: Record<string, string> = {};
  for await (const path of glob('**/*.yaml', { cwd })) {
    files[path] = await readFile(`${cwd}/${path}`, 'utf8');
  }
  return files;
}

function vectorExtension(files: Record<string, string>, courseVersion: string) {
  const topic = 'extra-vectors';
  const vectors = parse(files['concepts/math.yaml']).concepts[0];
  const additions: Record<string, string> = {
    'concepts/extension.yaml': JSON.stringify({
      domain: 'math',
      concepts: [{ ...vectors, id: topic, title: 'More vectors', projects: [] }],
    }),
  };
  for (const [path, source] of Object.entries(files)) {
    if (path.startsWith('lessons/vectors') || path.startsWith('exercises/vectors')) {
      additions[path] = source.replaceAll('vectors', topic);
    }
  }
  return {
    courseId,
    courseVersion,
    placements: [{ afterTopicId: 'vectors', topicIds: [topic] }],
    files: additions,
  };
}

test('guests can draft but only signed-in authors can extend, publish and request listing', async () => {
  const google = await createTestGoogle();
  const app = createApp({
    db,
    content: await content,
    auth: google.auth,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const guest = await (await connect(app)).open();
  onTestFinished(() => guest.close());
  const draft = { title: 'Vector studies', files: await courseFiles() };
  const { id, revision } = await data(guest, 'save_course_draft', draft);
  const { courseVersion } = await data(guest, 'get_course_extension_context', { courseId });
  const extension = vectorExtension(draft.files, courseVersion);
  for (const [name, args] of [
    ['extend_course', extension],
    ['publish_course', { id, revision, confirmPublish: true }],
    ['submit_course_to_catalog', { id, version: revision }],
  ] as const) {
    const blocked = await call(guest, name, args);
    expect(blocked.isError, name).toBe(true);
    expect(blocked.content[0], name).toMatchObject({
      text: expect.stringMatching(/sign in.*\/login.*reconnect this app/i),
    });
  }
  expect((await data(guest, 'open_draft', { id })).files).toEqual(draft.files);

  const subject = randomUUID();
  onTestFinished(async () => {
    await db.delete(users).where(eq(users.googleSubject, subject));
  });
  const cookie = await signInWithTestGoogle(app, google, subject);
  const author = await (await connect(app, 'allow', cookie)).open();
  onTestFinished(() => author.close());
  expect((await author.listTools()).tools.map(({ name }) => name).sort()).toEqual(
    signedInToolNames,
  );
  expect(await data(author, 'extend_course', extension)).toEqual({
    courseId,
    topicIds: ['extra-vectors'],
  });
  const { units }: Pick<CourseDetailPayload, 'units'> = await data(author, 'get_course_progress', {
    courseId,
  });
  expect(units.flatMap((unit) => unit.topics)).toContainEqual(
    expect.objectContaining({ conceptId: 'extra-vectors' }),
  );

  const saved = await data(author, 'save_course_draft', draft);
  const { approvalUrl } = await data(author, 'publish_course', saved);
  expect(approvalUrl).toContain(`/api/drafts/${saved.id}/preview/${saved.revision}`);
  const published = await app.request(`${approvalUrl}/publish`, {
    method: 'POST',
    headers: { cookie, 'Sec-Fetch-Site': 'same-origin' },
  });
  expect(published.status).toBe(303);
  expect(
    await data(author, 'submit_course_to_catalog', { id: saved.id, version: saved.revision }),
  ).toEqual({ requested: true, version: saved.revision });
  const [release] = await db
    .select({ catalogRequested: courseReleases.catalogRequested })
    .from(courseReleases)
    .where(and(eq(courseReleases.draftId, saved.id), eq(courseReleases.version, saved.revision)));
  expect(release?.catalogRequested).toBe(true);
});
