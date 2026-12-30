import { randomUUID } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { eq } from 'drizzle-orm';
import { afterAll, expect, test, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import {
  attempts,
  courseDrafts,
  courseReleases,
  lessonRuns,
  mcpGrants,
  reviewCards,
  users,
} from '../../src/db/schema.js';
import * as validation from '../../src/features/drafts/course-issues.js';
import { draftLibrary } from '../../src/features/drafts/library.js';
import { repositoryPath } from '../../src/paths.js';
import { createTestGoogle } from '../auth/google-fixture.js';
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

async function signInGuest(
  app: ReturnType<typeof createApp>,
  google: Awaited<ReturnType<typeof createTestGoogle>>,
  subject: string,
  guestCookie: string,
) {
  const challenge = await app.request('/api/auth/google/challenge', { method: 'POST' });
  expect(challenge.status).toBe(200);
  const { nonce } = (await challenge.json()) as { nonce: string };
  const challengeCookie = challenge.headers.getSetCookie()[0]?.split(';')[0] ?? '';
  const result = await app.request('/api/auth/google', {
    method: 'POST',
    headers: {
      cookie: [challengeCookie, guestCookie].filter(Boolean).join('; '),
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      nonce,
      credential: await google.token(nonce, subject),
      intent: 'signin',
    }),
  });
  expect(result.status).toBe(200);
  expect(await result.json()).toMatchObject({ ok: true, switchedLearner: false });
  const cookie = result.headers
    .getSetCookie()
    .find((value) => value.startsWith('academy_session='))
    ?.split(';')[0];
  if (!cookie) throw new Error('Missing signed-in browser session');
  return cookie;
}

test('a guest can draft a course and keep it after a first sign-in', async () => {
  const dir = repositoryPath('tests', 'fixtures', 'content');
  const google = await createTestGoogle();
  const app = createApp({
    db,
    auth: google.auth,
    content: await loadContent(dir),
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const guestConnection = await connect(app);
  const otherGuest = await connect(app);
  const guest = await guestConnection.open();
  const stranger = await otherGuest.open();
  const subject = randomUUID();
  try {
    const guideResult = await call(guest, 'read_course_authoring_guide', {});
    expect(guideResult.isError).not.toBe(true);
    const guide = guideResult.structuredContent as { markdown: string };
    expect(guide.markdown).toContain(
      'A guest or signed-in learner can save, list, open, preview, and edit course drafts',
    );
    expect(guide.markdown).toContain('Publishing needs a signed-in account');
    expect(guide.markdown).toContain('A first sign-in keeps them');
    const signup = await data(guest, 'sign_up', {});
    expect(signup).toMatchObject({
      signedIn: false,
      signUpUrl: expect.stringMatching(/\/login$/),
    });
    expect(signup.instructions).toContain('save private lessons and course drafts');
    expect(signup.instructions).toContain('first sign-in keeps this guest profile');
    expect(signup.instructions).not.toContain('stops working');
    expect(signup.instructions).not.toMatch(/[:—]/);

    const files = await fixtureFiles();
    let saved = await data(guest, 'save_course_draft', { title: 'Guest maps', files });
    expect(saved.id).toEqual(expect.any(String));
    expect(saved.nextStep).toContain('sign_up');
    expect(saved.nextStep).toContain('Want to try the first lesson now?');
    expect(saved.nextStep).toContain(saved.id);
    expect((await call(guest, saved.next, saved.arguments)).structuredContent).toMatchObject({
      draftId: saved.id,
    });
    expect((await call(stranger, saved.next, saved.arguments)).isError).toBe(true);
    expect(saved.nextStep).not.toMatch(/publish_course|[:—–]/);
    expect(await data(guest, 'list_drafts', {})).toContainEqual(
      expect.objectContaining({ id: saved.id, kind: 'course', title: 'Guest maps' }),
    );
    expect(await data(stranger, 'list_drafts', {})).toEqual([]);
    expect((await call(stranger, 'open_draft', { id: saved.id })).isError).toBe(true);
    const opened = await data(guest, 'open_draft', { id: saved.id });
    expect(opened.files).toEqual(files);
    saved = await data(guest, 'save_course_draft', {
      title: 'Guest maps revised',
      existing: saved,
      files: {},
    });
    expect((await data(guest, 'export_course', saved)).files).toEqual(files);
    expect(
      (await data(guest, 'preview_course', { ...saved, topicId: 'vectors' })).questions.length,
    ).toBeGreaterThan(0);
    const blocked = await call(guest, 'publish_course', saved);
    expect(blocked.isError).toBe(true);
    const blockedText = (blocked.content as { text: string }[])[0]?.text ?? '';
    expect(blockedText).toContain('Your course draft is saved');
    expect(blockedText).toContain('/login');
    expect(blockedText).not.toContain('intent=save');
    expect(blockedText).toContain('reconnect this app');
    expect(blockedText.replace(/https?:\/\/\S+/g, '')).not.toMatch(/[:—]/);

    const cookie = await signInGuest(app, google, subject, guestConnection.browser);
    const [account] = await db.select().from(users).where(eq(users.googleSubject, subject));
    expect(account?.id).toBe(guestConnection.userId);
    expect(
      await db.select().from(mcpGrants).where(eq(mcpGrants.userId, guestConnection.userId)),
    ).toEqual([]);
    await expect(call(guest, 'list_drafts', {})).rejects.toThrow('Connect your learner');

    const signedIn = await connect(app, 'allow', cookie);
    const client = await signedIn.open();
    try {
      expect(await data(client, 'sign_up')).toMatchObject({ signedIn: true });
      expect(await data(client, 'list_drafts', {})).toContainEqual(
        expect.objectContaining({ id: saved.id, kind: 'course', title: 'Guest maps revised' }),
      );
      expect((await data(client, 'open_draft', { id: saved.id })).files).toEqual(files);
      for (const authoringOnly of [true, false]) {
        const preview = await data(client, 'publish_course', { ...saved, authoringOnly });
        expect(preview.nextStep).toContain(`authoringOnly set to ${authoringOnly}`);
        expect(preview.published).toBe(false);
      }
      expect(
        await db
          .select({ start: courseDrafts.studyStart })
          .from(courseDrafts)
          .where(eq(courseDrafts.id, saved.id)),
      ).toEqual([{ start: {} }]);
      expect(
        await db.select().from(courseReleases).where(eq(courseReleases.draftId, saved.id)),
      ).toEqual([]);
      const approval = await data(client, 'publish_course', saved);
      expect(approval.nextStep).not.toContain('Want to');
      const release = await data(client, 'publish_course', { ...saved, confirmPublish: true });
      expect(release.nextStep).toContain('Want to try the first lesson now?');
      expect(release.nextStep).toContain(`read_lesson with lessonId ${saved.id}`);
      const enrolled = await data(client, release.next, release.arguments);
      expect(enrolled.nextStep).toContain('Want to try the first lesson now?');
      expect(enrolled.nextStep).toContain(enrolled.arguments.lessonId);
      expect(enrolled.nextStep).not.toMatch(/[:—]/);
      expect(
        (await call(client, enrolled.next, enrolled.arguments)).structuredContent,
      ).toMatchObject({ courseId: enrolled.courseId });
      expect(await data(client, 'get_started')).toMatchObject({
        next: enrolled.next,
        arguments: enrolled.arguments,
      });
      const authorOnly = await data(client, 'save_course_draft', {
        title: 'For students',
        files,
        authoringOnly: true,
      });
      expect(authorOnly.nextStep).not.toContain('Want to');
      const shared = await data(client, 'publish_course', { ...authorOnly, confirmPublish: true });
      expect(shared.nextStep).not.toContain('Want to');
      expect(shared).not.toHaveProperty('next');

      // Commit publication after the editor reads the files but before it writes.
      const publisher = draftLibrary({
        db,
        userId: guestConnection.userId,
        author: true,
        now: () => new Date(),
      });
      const check = validation.savedCourseIssues;
      using duringEdit = vi.spyOn(validation, 'savedCourseIssues');
      let existing = authorOnly;
      for (const skip of [false, true]) {
        duringEdit.mockImplementationOnce(async (files) => {
          await publisher.publish(existing.id, existing.revision, skip);
          return check(files);
        });
        existing = await data(client, 'save_course_draft', {
          existing,
          title: 'For students',
          files: {},
        });
        expect(existing.next).toBe(skip ? undefined : 'read_lesson');
        const [row] = await db
          .select({ start: courseDrafts.studyStart })
          .from(courseDrafts)
          .where(eq(courseDrafts.id, existing.id));
        expect(Boolean(row.start?.authoringOnly)).toBe(skip);
      }
      expect(approval.approvalUrl).toContain(`/preview/${saved.revision}`);
    } finally {
      await client.close();
    }
  } finally {
    await guest.close();
    await stranger.close();
    await db.delete(users).where(eq(users.googleSubject, subject));
  }
}, 60000);

test('release reads preserve long IDs and only activity within the selected course dismisses its offer', async () => {
  const app = createApp({
    db,
    content: await loadContent('tests/fixtures/content'),
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const connection = await connect(app);
  const { userId } = connection;
  const client = await connection.open();
  try {
    const slug = 'v'.repeat(207);
    const second = 'd'.repeat(208);
    const courseId = 'c'.repeat(209);
    const files = Object.fromEntries(
      Object.entries(await fixtureFiles()).map(([path, file]) => [
        path,
        file
          .replaceAll('vectors', slug)
          .replaceAll('derivatives', second)
          .replaceAll('fixture-course', courseId),
      ]),
    );
    const [draft] = await db
      .insert(courseDrafts)
      .values({ userId, kind: 'course', title: 'Maps', document: { files } })
      .returning();
    await db.insert(courseReleases).values({ draftId: draft.id, version: 1, title: 'Maps', files });
    const ref = { id: draft.id, version: 1, courseId };
    for (const authoringOnly of [true, undefined]) {
      const hidden = await data(client, 'enroll_published_course', { ...ref, authoringOnly });
      expect(hidden).not.toHaveProperty('next');
      expect(hidden.nextStep).not.toContain('Want to');
      expect((await call(client, 'get_started')).structuredContent).not.toHaveProperty(
        'reviewSummary.ready',
      );
    }
    await data(client, 'enroll_published_course', { ...ref, authoringOnly: false });
    const enrolled = await data(client, 'enroll_published_course', ref);
    const prefix = `published-${draft.id}-1--`;
    const lessonId = prefix + slug;
    expect(lessonId).toHaveLength(257);
    expect(enrolled.arguments.lessonId).toBe(lessonId);
    for (const args of [
      enrolled.arguments,
      { lessonId, courseId: `  ${enrolled.courseId.toUpperCase()}  ` },
      { id: `  ${lessonId.toUpperCase()}  ` },
    ]) {
      expect((await call(client, 'read_lesson', args)).structuredContent).toMatchObject({
        lessonId,
        courseId: prefix + courseId,
        nextLessonId: prefix + second,
      });
    }
    await db.insert(lessonRuns).values({ userId, conceptId: `${prefix}switching-topic` });
    expect(await data(client, 'get_started')).toMatchObject({ arguments: enrolled.arguments });
    const [run] = await db
      .insert(lessonRuns)
      .values({ userId, conceptId: prefix + second })
      .returning();
    expect((await call(client, 'get_started')).structuredContent).not.toHaveProperty(
      'reviewSummary.ready',
    );
    await db.delete(lessonRuns).where(eq(lessonRuns.id, run.id));
    await db.insert(attempts).values({
      userId,
      conceptId: `${prefix}linear-algebra`,
      exerciseId: 'practice',
      exerciseVersion: '1',
      dimension: 'conceptual',
      mode: 'practice',
      answer: {},
      correct: 0,
      credit: 0,
      gradedBy: 'test',
    });
    expect((await call(client, 'get_started')).structuredContent).not.toHaveProperty(
      'reviewSummary.ready',
    );
    const turn = await data(client, 'study_topic', {
      topicId: lessonId,
      returnCourse: enrolled.courseId,
      lessonMode: 'check',
    });
    expect(turn.target).toMatchObject({ conceptId: lessonId, kind: 'lesson' });
    const resumed = await data(client, 'get_next_activity', {
      sessionId: turn.sessionId,
      lessonMode: 'check',
    });
    expect(resumed.target).toEqual(turn.target);
    await data(client, 'submit_answer', { target: turn.target, answer: 'a' });
    await db
      .update(reviewCards)
      .set({ dueAt: new Date(0) })
      .where(eq(reviewCards.userId, userId));
    const review = await data(client, 'get_next_activity', {
      reviewNow: true,
      reviewTopicId: lessonId,
    });
    expect(review.kind).toBe('review');
    expect(review.target.exerciseId.length).toBeGreaterThan(256);
    await data(client, 'submit_answer', { target: review.target, answer: 'a' });
  } finally {
    await client.close();
  }
});
