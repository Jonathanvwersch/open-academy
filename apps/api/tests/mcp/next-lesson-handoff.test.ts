import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const content = loadContent('content');

afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

test('browsing tools return an exact next-lesson handoff that starts study', async () => {
  const pack = await content;
  const app = createApp({ db, content: pack, demo: { ttlHours: 24 }, tutorProvider: null });
  const learner = await connect(app);
  const client = await learner.open();
  try {
    const catalog = await data(client, 'get_course_progress');
    expect(catalog.nextLesson).toMatchObject({
      conceptId: expect.any(String),
      title: expect.any(String),
      courseId: expect.any(String),
    });
    expect(catalog.next === 'get_next_activity' || catalog.next === 'choose_active_course').toBe(
      true,
    );
    if (catalog.next === 'choose_active_course') {
      expect(catalog.arguments).toEqual({ courseId: catalog.nextLesson.courseId });
      expect(catalog.followWith).toBe('get_next_activity');
    } else {
      expect(catalog.arguments).toEqual({});
    }

    const detail = await data(client, 'get_course_progress', {
      courseId: catalog.nextLesson.courseId,
    });
    expect(detail.nextLesson).toEqual(catalog.nextLesson);
    expect(detail.next === 'get_next_activity' || detail.next === 'choose_active_course').toBe(
      true,
    );

    const listed = await client.callTool({
      name: 'list_lessons',
      arguments: { courseId: catalog.nextLesson.courseId },
    });
    expect(listed.isError).not.toBe(true);
    const page = (listed.structuredContent ??
      JSON.parse((listed.content as { text: string }[])[0]?.text ?? '{}')) as {
      lessons: Array<{ lessonId: string; title: string; courseId: string }>;
      nextLesson?: { lessonId: string; conceptId: string; title: string; courseId: string };
      next?: string;
      arguments?: Record<string, unknown>;
    };
    expect(page.nextLesson).toEqual({
      lessonId: page.lessons[0]?.lessonId,
      conceptId: page.lessons[0]?.lessonId,
      title: page.lessons[0]?.title,
      courseId: page.lessons[0]?.courseId,
    });
    expect(page.next).toBe('study_topic');
    expect(page.arguments).toEqual({ topicId: page.lessons[0]?.lessonId });

    const plan = await data(client, 'get_study_progress', { view: 'plan' });
    expect(plan.nextLesson).toMatchObject({
      conceptId: expect.any(String),
      title: expect.any(String),
      courseId: expect.any(String),
    });
    expect(plan.next).toBe('get_next_activity');
    expect(plan.arguments).toEqual({});

    if (catalog.next === 'choose_active_course') {
      await data(client, 'choose_active_course', catalog.arguments);
    }
    const started = await data(client, 'get_next_activity', { lessonMode: 'teach' });
    expect(started.conceptId).toBe(plan.nextLesson.conceptId);
    expect(started.sessionId).toBeTruthy();

    const topic = await data(client, 'study_topic', page.arguments);
    expect(topic.conceptId).toBe(page.nextLesson?.conceptId);
  } finally {
    await client.close();
  }
}, 60_000);

test('switching during a session hands off an unlocked foundation with its owning course', async () => {
  const pack = await content;
  const app = createApp({ db, content: pack, demo: { ttlHours: 24 }, tutorProvider: null });
  const learner = await connect(app);
  const client = await learner.open();
  try {
    const courseId = 'deep-learning';
    await data(client, 'start_course', { courseId });
    await data(client, 'start_course', { courseId: 'ml-foundations' });
    await data(client, 'get_next_activity');
    const chosen = await data(client, 'choose_active_course', { courseId });
    const detail = await data(client, 'get_course_progress', { courseId });
    expect(detail.units[0].topics[0]).toMatchObject({ conceptId: 'perceptron', status: 'locked' });
    expect(chosen.next).toBe('study_topic');
    expect(chosen.nextLesson).toEqual(detail.nextLesson);
    const lesson = chosen.nextLesson;
    expect(lesson.courseId).not.toBe(courseId);
    expect(detail.units[0].topics[0].needs).toContainEqual(
      expect.objectContaining({ id: lesson.conceptId }),
    );
    expect(pack.coursesById.get(lesson.courseId)?.units.flatMap((unit) => unit.concepts)).toContain(
      lesson.conceptId,
    );
    expect(detail.foundations).toContainEqual(
      expect.objectContaining({ ...lesson, status: expect.not.stringMatching(/locked|complete/) }),
    );
    expect(chosen.arguments).toEqual({ topicId: lesson.conceptId, returnCourse: courseId });
  } finally {
    await client.close();
  }
});

test('list_lessons finds AI topics and guides Python beginners before study', async () => {
  const app = createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const learner = await connect(app);
  const client = await learner.open();
  try {
    for (const query of ['AI', 'artificial intelligence', 'AI engineering']) {
      const page = await data(client, 'list_lessons', { query });
      expect(page.lessons).toContainEqual(expect.objectContaining({ lessonId: 'what-is-ml' }));
      expect(page.nextOffset).toBe(40);
    }
    const python = await data(client, 'list_lessons', { query: 'python' });
    expect(python.lessons).toMatchObject([{ lessonId: 'pytorch-basics' }]);
    expect(python.hint).toMatch(/beginner Python.*Socratic session/);
    expect(python.hint).not.toMatch(/[:—]/);
  } finally {
    await client.close();
  }
});
