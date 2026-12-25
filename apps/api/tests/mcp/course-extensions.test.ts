import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  applyCourseExtension,
  mergePublishedContent,
  scopePublishedContent,
} from '@open-academy/engine/node';
import { and, eq } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { parse } from 'yaml';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { lessonRuns, users } from '../../src/db/schema.js';
import { repositoryPath } from '../../src/paths.js';
import { createTestGoogle, signInWithTestGoogle } from '../auth/google-fixture.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

test('MCP extends one learner’s existing course with validated teaching content', async () => {
  const dir = repositoryPath('tests', 'fixtures', 'content');
  const base = await loadContent(dir);
  const google = await createTestGoogle();
  const subject = randomUUID();
  const app = createApp({
    db,
    auth: google.auth,
    content: base,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const ownerCookie = await signInWithTestGoogle(app, google, subject);
  const [owner] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.googleSubject, subject));
  const other = await connect(app);
  const client = await (await connect(app, 'allow', ownerCookie)).open();
  const courseId = 'fixture-course';
  const topicId = 'extension-vectors';
  const paths = [
    'lessons/vectors.yaml',
    'exercises/vectors.yaml',
    'exercises/vectors-kp.yaml',
    'exercises/vectors-review-pool.yaml',
  ];
  const files = Object.fromEntries(
    await Promise.all(
      paths.map(async (path) => [
        path,
        (await readFile(join(dir, path), 'utf8'))
          .replaceAll('vectors', topicId)
          .replaceAll('fixture-notes', 'extension-source'),
      ]),
    ),
  );
  files['sources/index.yaml'] = JSON.stringify({
    sources: [
      {
        id: 'extension-source',
        title: 'Public notes',
        file: 'https://example.com/vector-notes',
        kind: 'notes',
      },
    ],
  });
  const vectors = parse(await readFile(join(dir, 'concepts/math.yaml'), 'utf8')).concepts[0];
  const concept = {
    ...vectors,
    id: topicId,
    title: 'Vector follow-up',
    projects: [],
    prereqs: [{ id: 'vectors', strength: 'hard' }],
  };
  files['concepts/extension.yaml'] = JSON.stringify({ domain: 'math', concepts: [concept] });
  const extension = {
    courseId,
    placements: [{ beforeTopicId: 'derivatives', topicIds: [topicId] }],
    files,
  };

  const prefix = 'published-2b7d00bb-6dda-43c2-bf5c-369731cc7d0a-1--';
  const published = mergePublishedContent(base, scopePublishedContent(base, prefix));
  const extendedPublished = applyCourseExtension(published, {
    ...extension,
    courseId: prefix + courseId,
    placements: [{ afterTopicId: prefix + 'vectors', topicIds: [topicId] }],
    files: {
      ...files,
      'concepts/extension.yaml': JSON.stringify({
        domain: prefix + 'math',
        concepts: [{ ...concept, prereqs: [{ id: prefix + 'vectors', strength: 'hard' }] }],
      }),
    },
  });
  expect(extendedPublished.coursesById.get(prefix + courseId)?.units[0].concepts).toEqual(
    expect.arrayContaining([prefix + 'vectors', topicId]),
  );
  expect(extendedPublished.edges).toContainEqual({
    conceptId: topicId,
    prerequisiteId: prefix + 'vectors',
    strength: 'hard',
  });

  const first = applyCourseExtension(base, {
    ...extension,
    placements: [{ unitNumber: 1, position: 'start', topicIds: [topicId] }],
    files: {
      ...files,
      'concepts/extension.yaml': JSON.stringify({
        domain: 'math',
        concepts: [{ ...concept, prereqs: [] }],
      }),
    },
  });
  expect(first.coursesById.get(courseId)?.units[0].concepts[0]).toBe(topicId);

  const last = applyCourseExtension(base, {
    ...extension,
    placements: [{ unitNumber: 2, position: 'end', topicIds: [topicId] }],
  });
  expect(last.coursesById.get(courseId)?.units[1].concepts.at(-1)).toBe(topicId);
  async function courseTopics(cookie: string) {
    const response = await app.request(`/api/courses/${courseId}`, { headers: { cookie } });
    expect(response.status).toBe(200);
    const course = await response.json();
    return course.units.flatMap(({ topics }: { topics: { conceptId: string }[] }) =>
      topics.map(({ conceptId }) => conceptId),
    );
  }
  try {
    const original = await courseTopics(ownerCookie);
    const { tools } = await client.listTools();
    expect(tools.find(({ name }) => name === 'extend_course')?.description).toContain(
      'wait for their approval of the resulting plan',
    );
    const context = await data(client, 'get_course_extension_context', { courseId });
    expect(
      await data(client, 'get_course_extension_context', { courseId: 'Fixture-Course' }),
    ).toMatchObject({
      courseId,
      courseVersion: context.courseVersion,
    });
    const missingCourse = await call(client, 'get_course_extension_context', {
      courseId: 'missing-course',
    });
    expect(missingCourse.isError).toBe(true);
    expect(JSON.stringify(missingCourse.content)).toContain(
      'Unknown public course. Use list_courses to find a course ID.',
    );
    expect(context.description).toBe('Main content fixture.');
    expect(context.units[0].topics[0]).toMatchObject({
      id: 'vectors',
      description: expect.any(String),
    });
    expect(await courseTopics(ownerCookie)).toEqual(original);
    const plannedExtension = { ...extension, courseVersion: context.courseVersion };
    const guest = await other.open();
    try {
      const blocked = await call(guest, 'extend_course', plannedExtension);
      expect(blocked.isError).toBe(true);
      expect(JSON.stringify(blocked.content)).toContain('/login');
      expect(JSON.stringify(blocked.content)).not.toContain('intent=save');
      expect(JSON.stringify(blocked.content)).toContain('reconnect this app');
    } finally {
      await guest.close();
    }

    const unversioned = await call(client, 'extend_course', extension);
    expect(unversioned.isError).toBe(true);

    const [completedLesson] = await db
      .insert(lessonRuns)
      .values({
        userId: owner.id,
        conceptId: 'vectors',
        status: 'completed',
        completedAt: new Date(),
      })
      .returning();
    const active = await data(client, 'study_topic', {
      topicId: 'derivatives',
      lessonMode: 'check',
      returnCourse: courseId,
    });
    expect(active).toMatchObject({
      conceptId: 'derivatives',
      sessionId: expect.any(String),
      activityId: expect.any(String),
    });

    const missingUnit = await call(client, 'extend_course', {
      ...plannedExtension,
      placements: [{ unitNumber: 3, position: 'end', topicIds: [topicId] }],
    });
    expect(missingUnit.isError).toBe(true);
    expect(missingUnit.content).toEqual([
      expect.objectContaining({ text: expect.stringContaining('Unit 3 is unavailable.') }),
    ]);

    const outOfOrder = {
      ...plannedExtension,
      files: {
        ...files,
        'concepts/extension.yaml': JSON.stringify({
          domain: 'math',
          concepts: [{ ...concept, prereqs: [{ id: 'linear-algebra', strength: 'hard' }] }],
        }),
      },
    };
    expect((await call(client, 'extend_course', outOfOrder)).isError).toBe(true);
    expect(await courseTopics(ownerCookie)).toEqual(original);

    expect(await data(client, 'extend_course', plannedExtension)).toEqual({
      courseId,
      topicIds: [topicId],
    });
    expect(await data(client, 'extend_course', plannedExtension)).toEqual({
      courseId,
      topicIds: [topicId],
    });

    const stale = await call(client, 'extend_course', {
      ...plannedExtension,
      placements: [{ afterTopicId: 'derivatives', topicIds: [topicId] }],
    });
    expect(stale.isError).toBe(true);
    expect(stale.content).toEqual([
      expect.objectContaining({
        text: expect.stringContaining('The course changed since you read it'),
      }),
    ]);
    expect(
      await data(client, 'get_next_activity', { sessionId: active.sessionId, lessonMode: 'check' }),
    ).toMatchObject({
      conceptId: 'derivatives',
      sessionId: active.sessionId,
      activityId: active.activityId,
    });
    expect(
      await db
        .select()
        .from(lessonRuns)
        .where(and(eq(lessonRuns.userId, owner.id), eq(lessonRuns.conceptId, 'vectors'))),
    ).toEqual([completedLesson]);

    const updated = await courseTopics(ownerCookie);
    expect(updated[updated.indexOf('vectors') + 1]).toBe(topicId);
    expect(updated.filter((id: string) => id !== topicId)).toEqual(original);
    expect(await courseTopics(other.browser)).toEqual(original);
    const graph = await data(client, 'get_course_extension_context', { courseId });
    expect(graph.courseVersion).not.toBe(context.courseVersion);
    expect(graph.units.map(({ unitNumber }: { unitNumber: number }) => unitNumber)).toEqual([1, 2]);
    expect(graph.units[0].topics).toContainEqual(
      expect.objectContaining({
        id: topicId,
        prerequisites: expect.arrayContaining([
          expect.objectContaining({ id: 'vectors', strength: 'hard' }),
        ]),
      }),
    );
    expect(graph.sourceIds).toContain('extension-source');
    expect(await data(client, 'list_drafts')).toEqual([]);
    const lesson = await app.request(`/api/lessons/${topicId}`, {
      headers: { cookie: ownerCookie },
    });
    expect(lesson.status).toBe(200);
    expect(await lesson.text()).toContain('extension-source');
    const isolated = await app.request(`/api/lessons/${topicId}`, {
      headers: { cookie: other.browser },
    });
    expect(isolated.status).toBe(404);
  } finally {
    await client.close();
    await db.delete(users).where(eq(users.googleSubject, subject));
  }
}, 60000);
