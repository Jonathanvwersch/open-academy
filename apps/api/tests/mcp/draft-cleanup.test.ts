import { randomUUID } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { createDb } from '../../src/db/client.js';
import { courseExtensionDraftKind } from '../../src/db/draft-schema.js';
import { courseDrafts, users } from '../../src/db/schema.js';
import { createTestGoogle, signInWithTestGoogle } from '../auth/google-fixture.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

test('an owner can delete a course draft or private lesson and sees save validation', async () => {
  const subjects = [randomUUID(), randomUUID()];
  const google = await createTestGoogle();
  const app = createApp({ db, auth: google.auth, demo: { ttlHours: 24 }, tutorProvider: null });
  const ownerCookie = await signInWithTestGoogle(app, google, subjects[0]);
  const otherCookie = await signInWithTestGoogle(app, google, subjects[1]);
  const owner = await (await connect(app, 'allow', ownerCookie)).open();
  const other = await (await connect(app, 'allow', otherCookie)).open();
  try {
    const guideResult = await call(owner, 'read_course_authoring_guide', {});
    expect(guideResult.isError).not.toBe(true);
    const guide = guideResult.structuredContent as { uri: string; markdown: string };
    expect(guide.uri).toBe('academy://guides/build-a-course');
    expect(guide.markdown).toContain('what they already know');
    expect(guide.markdown).toContain('read_course_authoring_guide');
    expect(guide.markdown).toContain('delete_draft');
    expect((guideResult.content as { text: string }[])[0]?.text).toContain(
      'what they already know',
    );
    const invalidFiles = await call(owner, 'save_course_draft', {
      title: 'Invalid files',
      files: { 'secret:one': 4, 'secret:two': false },
    });
    expect(invalidFiles.isError).toBe(true);
    const message = (invalidFiles.content[0] as { text: string }).text;
    expect(message).toMatch(/files.entry.0.*YAML.*files.entry.1.*YAML.*save_course_draft/);
    expect(message).not.toMatch(/secret|[:—]/);
    const invalidPath = await call(owner, 'save_course_draft', {
      title: 'Bad path draft',
      files: { 'content/curriculum.yaml': 'courses: []', 'secret:token—key': 'sensitive' },
    });
    expect(invalidPath.isError).toBe(true);
    const invalidPathText = (invalidPath.content as { text: string }[])[0]?.text ?? '';
    expect(invalidPathText).toContain('content/curriculum.yaml');
    expect(invalidPathText).toContain('curriculum.yaml');
    expect(invalidPathText).toContain('lessons/<slug>.yaml');
    expect(invalidPathText).not.toContain('Invalid key in record');
    expect(invalidPathText).not.toMatch(/[:—]|secret|sensitive/);
    expect(invalidPathText).toContain('save_course_draft {title, files}');
    const saved = await data(owner, 'save_course_draft', {
      title: 'Abandoned draft',
      files: { 'courses/broken.yaml': 'id: [' },
    });
    expect(saved.issues.length).toBeGreaterThan(0);
    expect(saved.issues.join('\n')).toContain('courses/broken.yaml');
    const lesson = await data(owner, 'save_private_lesson', {
      lesson: {
        title: 'Private note',
        objective: 'Keep a note',
        explanation: 'A short explanation.',
        workedExample: 'One worked step.',
        questions: [
          {
            prompt: 'Ready?',
            options: ['Yes', 'No'],
            correctIndex: 0,
            feedback: 'Yes.',
          },
        ],
      },
    });
    const [ownerRow] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.googleSubject, subjects[0]));
    const [extension] = await db
      .insert(courseDrafts)
      .values({
        userId: ownerRow.id,
        kind: courseExtensionDraftKind,
        title: 'Extension',
        document: {},
      })
      .returning({ id: courseDrafts.id });
    expect(await data(other, 'delete_draft', { id: saved.id })).toEqual({
      id: saved.id,
      deleted: false,
      alreadyDeleted: true,
    });
    expect(
      await db
        .select({ id: courseDrafts.id })
        .from(courseDrafts)
        .where(eq(courseDrafts.id, saved.id)),
    ).toHaveLength(1);
    expect(await data(owner, 'delete_draft', { id: extension.id })).toEqual({
      id: extension.id,
      deleted: false,
      alreadyDeleted: true,
    });
    expect(await data(owner, 'delete_draft', { id: lesson.id })).toMatchObject({
      id: lesson.id,
      kind: 'lesson',
      deleted: true,
    });
    expect(await data(owner, 'delete_draft', { id: lesson.id })).toEqual({
      id: lesson.id,
      deleted: false,
      alreadyDeleted: true,
    });
    const removed = await app.request('/api/drafts', {
      method: 'DELETE',
      headers: { cookie: ownerCookie, 'content-type': 'application/json' },
      body: JSON.stringify({ ids: [saved.id, extension.id] }),
    });
    expect(removed.status).toBe(204);
    const remaining = await db
      .select({ id: courseDrafts.id, kind: courseDrafts.kind })
      .from(courseDrafts)
      .where(inArray(courseDrafts.id, [saved.id, lesson.id, extension.id]));
    expect(remaining).toEqual([{ id: extension.id, kind: courseExtensionDraftKind }]);
    expect(await data(owner, 'delete_draft', { id: saved.id })).toEqual({
      id: saved.id,
      deleted: false,
      alreadyDeleted: true,
    });
  } finally {
    await owner.close();
    await other.close();
    await db.delete(users).where(inArray(users.googleSubject, subjects));
  }
});
