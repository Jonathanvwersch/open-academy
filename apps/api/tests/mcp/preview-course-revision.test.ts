import { randomUUID } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { createDb } from '../../src/db/client.js';
import { courseReleases, mcpEvents, users } from '../../src/db/schema.js';
import { repositoryPath } from '../../src/paths.js';
import { createTestGoogle, signInWithTestGoogle } from '../auth/google-fixture.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

async function fixtureFiles() {
  const dir = repositoryPath('tests', 'fixtures', 'content');
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  const files: Record<string, string> = {};
  for (const entry of entries.filter((entry) => entry.isFile() && entry.name.endsWith('.yaml'))) {
    const path = join(entry.parentPath, entry.name);
    files[relative(dir, path)] = await readFile(path, 'utf8');
  }
  return files;
}

function errorText(result: { content?: unknown }) {
  return ((result.content as { text: string }[])[0]?.text ?? '') as string;
}

const lessonBody = (title: string) => ({
  title,
  objective: 'Read a scale',
  explanation: 'Measure distance on a map.',
  workedExample: 'One centimetre represents one metre.',
  questions: [
    {
      prompt: 'At 1:100, what does 2 cm represent?',
      options: ['2 m', '20 m'],
      correctIndex: 0,
      feedback: 'Multiply by 100.',
    },
  ],
});

test('preview_course reads the current course after opening drafts and listing them', async () => {
  const google = await createTestGoogle();
  const app = createApp({ db, auth: google.auth, demo: { ttlHours: 24 }, tutorProvider: null });
  const subjects = [randomUUID(), randomUUID()];
  const owner = await connect(app, 'allow', await signInWithTestGoogle(app, google, subjects[0]));
  const other = await connect(app, 'allow', await signInWithTestGoogle(app, google, subjects[1]));
  const client = await owner.open();
  const stranger = await other.open();
  try {
    const lessonA = await data(client, 'save_private_lesson', { lesson: lessonBody('Alpha map') });
    const lessonB = await data(client, 'save_private_lesson', { lesson: lessonBody('Beta map') });
    const course = await data(client, 'save_course_draft', {
      title: 'Fixture course',
      files: await fixtureFiles(),
    });
    expect(course.issues).toEqual([]);

    for (const id of [lessonA.id, lessonB.id, course.id]) {
      await data(client, 'open_draft', { id });
    }
    const listed = await data(client, 'list_drafts', {});
    const listedCourse = listed.find((draft: { id: string }) => draft.id === course.id);
    const listedLesson = listed.find((draft: { id: string }) => draft.id === lessonA.id);
    expect(listedCourse).toMatchObject({ id: course.id, kind: 'course' });
    expect(listedLesson).toMatchObject({ id: lessonA.id, kind: 'lesson' });

    const listedPreview = await data(client, 'preview_course', {
      id: listedCourse.id,
      revision: listedCourse.revision,
    });
    expect(listedPreview.revision).toBe(course.revision);
    expect(listedPreview.courses[0].units[0].topics.length).toBeGreaterThan(0);

    const idOnlyPreview = await data(client, 'preview_course', { id: course.id });
    expect(idOnlyPreview.revision).toBe(course.revision);
    expect(idOnlyPreview.courses[0].title).toBe(listedPreview.courses[0].title);

    const files = await fixtureFiles();
    const revised = await data(client, 'save_course_draft', {
      title: 'Fixture course',
      existing: { id: course.id, revision: course.revision },
      files: {
        'courses/fixture-course.yaml': files['courses/fixture-course.yaml'].replace(
          'title: Fixture course',
          'title: Fixture course revised',
        ),
      },
    });
    expect(revised.issues).toEqual([]);
    expect(revised.revision).toBe(course.revision + 1);

    const stalePreview = await data(client, 'preview_course', {
      id: course.id,
      revision: course.revision,
    });
    expect(stalePreview.revision).toBe(revised.revision);
    expect(stalePreview.courses[0].title).toBe('Fixture course revised');

    const currentPreview = await data(client, 'preview_course', { id: course.id });
    expect(currentPreview.revision).toBe(revised.revision);
    expect(currentPreview.courses[0].title).toBe('Fixture course revised');

    const topicPreview = await data(client, 'preview_course', {
      id: course.id,
      topicId: 'vectors',
    });
    expect(topicPreview.revision).toBe(revised.revision);
    expect(topicPreview.questions.length).toBeGreaterThan(0);

    const lessonPreview = await call(client, 'preview_course', {
      id: listedLesson.id,
      revision: listedLesson.revision,
    });
    expect(lessonPreview.isError).toBe(true);
    expect(errorText(lessonPreview)).toContain('private lesson');
    expect(errorText(lessonPreview)).toContain('open_draft');
    expect(errorText(lessonPreview)).not.toContain('Open the current course revision first.');
    expect(errorText(lessonPreview)).not.toMatch(/[:—]/);

    const strangerPreview = await call(stranger, 'preview_course', { id: course.id });
    expect(strangerPreview.isError).toBe(true);
    expect(errorText(strangerPreview)).toBe('Draft unavailable.');

    const staleExport = await call(client, 'export_course', {
      id: course.id,
      revision: course.revision,
    });
    expect(staleExport.isError).toBe(true);
    expect(errorText(staleExport)).toBe('Open the current course revision first.');

    const stalePublish = await call(client, 'publish_course', {
      id: course.id,
      revision: course.revision,
    });
    expect(stalePublish.isError).toBe(true);
    expect(errorText(stalePublish)).toBe('Open the current course revision first.');
  } finally {
    await client.close();
    await stranger.close();
    await db.delete(users).where(inArray(users.googleSubject, subjects));
  }
}, 60_000);

test('only the owner can confirm a validated current revision and request catalog review', async () => {
  const google = await createTestGoogle();
  const app = createApp({ db, auth: google.auth, demo: { ttlHours: 24 }, tutorProvider: null });
  const subjects = [randomUUID(), randomUUID()];
  const owner = await connect(app, 'allow', await signInWithTestGoogle(app, google, subjects[0]));
  const other = await connect(app, 'allow', await signInWithTestGoogle(app, google, subjects[1]));
  const client = await owner.open();
  const stranger = await other.open();
  try {
    const title = 'Fixture course';
    const initial = await data(client, 'save_course_draft', { title, files: {} });
    const invalid = await call(client, 'publish_course', { ...initial, confirmPublish: true });
    expect(invalid.isError).toBe(true);
    expect(errorText(invalid)).toContain('Add a course file');
    expect(errorText(invalid)).not.toMatch(/[:—–]/);

    const files = await fixtureFiles();
    const { id, revision } = await data(client, 'save_course_draft', {
      title,
      existing: initial,
      files,
    });
    const confirmed = { id, revision, confirmPublish: true };
    const ref = { id, version: revision };
    const releases = () => db.select().from(courseReleases).where(eq(courseReleases.draftId, id));
    const anonymous = await app.request('/api/mcp/study', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'publish_course', arguments: confirmed },
      }),
    });
    expect(anonymous.status).toBe(401);
    expect(errorText(await call(stranger, 'publish_course', confirmed))).toBe('Draft unavailable.');
    expect(
      errorText(await call(client, 'publish_course', { ...initial, confirmPublish: true })),
    ).toContain('current course revision');
    expect(errorText(await call(client, 'submit_course_to_catalog', ref))).toContain(
      'Publish this version',
    );
    for (const confirmPublish of [undefined, false]) {
      const preview = await data(client, 'publish_course', { id, revision, confirmPublish });
      expect(preview).toMatchObject({
        published: false,
        title,
        id,
        revision,
        nextStep: expect.stringContaining('confirmPublish'),
      });
      expect(preview.nextStep).not.toMatch(/[:—–]/);
    }
    const malformed = await call(client, 'publish_course', {
      id,
      revision,
      confirmPublish: 'true',
    });
    expect(malformed.isError).toBe(true);
    expect(errorText(malformed)).not.toMatch(/[:—–]/);
    expect(await releases()).toEqual([]);

    const publish = () => data(client, 'publish_course', confirmed);
    const [release, retry] = await Promise.all([publish(), publish()]);
    expect(retry).toEqual(release);
    expect(release).toMatchObject({
      ...ref,
      published: true,
      courseId: 'fixture-course',
      courses: expect.arrayContaining([{ id: 'fixture-course', title }]),
    });
    expect(new URL(release.url).pathname).toBe(`/api/course-releases/${id}/${revision}`);
    expect((await app.request(release.url)).status).toBe(200);
    expect(errorText(await call(stranger, 'submit_course_to_catalog', ref))).toBe(
      'Draft unavailable.',
    );
    expect(await releases()).toMatchObject([{ version: revision, catalogRequested: false, files }]);

    await data(client, 'save_course_draft', {
      title,
      existing: { id, revision },
      files: { 'courses/fixture-course.yaml': null },
    });
    expect(errorText(await call(client, 'publish_course', confirmed))).toContain(
      'current course revision',
    );
    const submit = () => data(client, 'submit_course_to_catalog', ref);
    expect(await Promise.all([submit(), submit()])).toEqual(
      Array(2).fill({ requested: true, version: revision }),
    );
    expect(await releases()).toMatchObject([{ version: revision, catalogRequested: true, files }]);
    const events = await db
      .select({
        toolName: mcpEvents.toolName,
        isError: mcpEvents.isError,
        grantId: mcpEvents.grantId,
        requestParams: mcpEvents.requestParams,
      })
      .from(mcpEvents)
      .innerJoin(users, eq(users.id, mcpEvents.userId))
      .where(eq(users.googleSubject, subjects[0]));
    for (const [toolName, args] of [
      ['publish_course', confirmed],
      ['submit_course_to_catalog', ref],
    ] as const) {
      expect(events).toContainEqual(
        expect.objectContaining({
          toolName,
          isError: false,
          grantId: expect.any(String),
          requestParams: expect.objectContaining({ arguments: args }),
        }),
      );
    }
  } finally {
    await client.close();
    await stranger.close();
    await db.delete(users).where(inArray(users.googleSubject, subjects));
  }
}, 60_000);
