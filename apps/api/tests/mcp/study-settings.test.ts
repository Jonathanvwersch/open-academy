import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const content = loadContent('content');
const server = async () =>
  createApp({ db, content: await content, demo: { ttlHours: 24 }, tutorProvider: null });
afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});
test('course progress, partial settings and saved lessons follow the authorized learner across MCP and web', async () => {
  const app = await server();
  const a = await connect(app);
  const b = await connect(app);
  const x = await a.open(),
    y = await b.open();
  try {
    const catalog = await data(x, 'course_progress');
    const courses = catalog.subjects.flatMap(
      (subject: { courses: Record<string, unknown>[] }) => subject.courses,
    );
    expect(new Set(courses.map((course: { id: string }) => course.id))).toEqual(
      new Set((await content).courses.map((c) => c.id)),
    );
    expect(courses[0]).toMatchObject({
      topicsDone: expect.any(Number),
      topicsTotal: expect.any(Number),
    });
    const detail = await data(x, 'course_progress', { courseId: courses[0].id });
    expect(detail.units[0].topics.length).toBeGreaterThan(0);
    const topic = (await content).courses.at(-1)?.units[0].concepts[0];
    const selected = await data(x, 'study_topic', { topicId: topic, lessonMode: 'check' });
    expect(selected.conceptId).toBe(topic);
    expect(
      (await data(x, 'next_activity', { sessionId: selected.sessionId, lessonMode: 'check' }))
        .target,
    ).toEqual(selected.target);
    const before = await data(x, 'study_progress', { view: 'settings' });
    const other = await data(y, 'study_progress', { view: 'settings' });
    await Promise.all([
      data(x, 'update_study_settings', { dailyMinutes: { monday: 17 } }),
      data(x, 'update_study_settings', { quizTimeMultiplier: 3, dailyMinutes: { tuesday: 29 } }),
    ]);
    const browserSettings = await (
      await app.request('/api/settings', { headers: { cookie: a.browser } })
    ).json();
    expect(browserSettings).toEqual({
      ...before,
      quizTimeMultiplier: 3,
      dailyMinutes: { ...before.dailyMinutes, monday: 17, tuesday: 29 },
    });
    expect(await data(y, 'study_progress', { view: 'settings' })).toEqual(other);
    expect((await call(x, 'update_study_settings', {})).isError).toBe(true);
    expect((await call(x, 'update_study_settings', { dailyMinutes: { monday: 0 } })).isError).toBe(
      true,
    );
    const saved = await data(x, 'save_private_lesson', {
      lesson: {
        title: 'Drawing a scale map',
        objective: 'Read a map scale',
        explanation: 'A scale relates a length on paper to a length on the ground.',
        workedExample: 'At 1:100, one centimetre represents one metre.',
        questions: [
          {
            prompt: 'At 1:100, how far does 2 cm represent?',
            options: ['2 m', '20 m'],
            correctIndex: 0,
            feedback: 'Multiply the map distance by 100.',
          },
        ],
      },
    });
    expect((await call(y, 'open_draft', { id: saved.id })).isError).toBe(true);
    const preview = await data(x, 'open_draft', { id: saved.id });
    expect(preview.question.correctIndex).toBeUndefined();
    const answer = { ...saved, attempt: 1, option: 0 };
    expect(await data(x, 'answer_private_lesson', answer)).toMatchObject({
      correct: true,
      dueAt: expect.any(String),
    });
    expect((await call(x, 'answer_private_lesson', answer)).isError).toBe(true);
    expect((await call(x, 'save_course_draft', { title: 'Map reading', files: {} })).isError).toBe(
      true,
    );
  } finally {
    await x.close();
    await y.close();
  }
});
