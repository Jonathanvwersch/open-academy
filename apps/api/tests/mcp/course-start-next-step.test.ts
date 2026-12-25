import { eq } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { users } from '../../src/db/schema.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const content = loadContent('content');
const server = async () =>
  createApp({ db, content: await content, demo: { ttlHours: 24 }, tutorProvider: null });

afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

test('choose_active_course and start_course tell the client to call get_next_activity', async () => {
  const app = await server();
  const learner = await connect(app);
  const client = await learner.open();
  try {
    const chosen = await data(client, 'choose_active_course', { courseId: 'ml-foundations' });
    expect(chosen).toMatchObject({
      courseId: 'ml-foundations',
      nextStep: expect.stringContaining('get_next_activity'),
    });
    const missingChoice = await call(client, 'choose_active_course', {
      courseId: 'missing-course',
    });
    expect(missingChoice.isError).toBe(true);
    expect(JSON.parse((missingChoice.content as { text: string }[])[0].text)).toEqual({
      error: 'Unknown course',
    });

    const started = await data(client, 'start_course', { courseId: 'ml-foundations' });
    expect(started).toMatchObject({
      courseId: 'ml-foundations',
      method: 'beginning',
      nextStep: expect.stringContaining('get_next_activity'),
    });
    const missingStart = await call(client, 'start_course', { courseId: 'missing-course' });
    expect(missingStart.isError).toBe(true);
    expect(JSON.parse((missingStart.content as { text: string }[])[0].text)).toEqual({
      error: 'Course not found',
    });

    const httpChoice = await app.request('/api/course/active', {
      method: 'PUT',
      headers: { cookie: learner.browser, 'content-type': 'application/json' },
      body: JSON.stringify({ courseId: 'ml-foundations' }),
    });
    expect(httpChoice.status).toBe(200);
    expect(await httpChoice.json()).toEqual({ courseId: 'ml-foundations' });
    const httpStart = await app.request('/api/courses/ml-foundations/start', {
      method: 'POST',
      headers: { cookie: learner.browser, 'content-type': 'application/json' },
      body: JSON.stringify({ method: 'beginning' }),
    });
    expect(httpStart.status).toBe(200);
    expect(await httpStart.json()).toEqual({ courseId: 'ml-foundations', method: 'beginning' });

    const [row] = await db
      .select({ activeCourseId: users.activeCourseId })
      .from(users)
      .where(eq(users.id, learner.userId));
    expect(row?.activeCourseId).toBe('ml-foundations');
    const next = await data(client, 'get_next_activity', { lessonMode: 'check' });
    expect(next.conceptId).toBeTruthy();
    expect(next.webOption).toContain('http://localhost/courses/ml-foundations');
    expect(await data(client, 'get_next_activity')).not.toHaveProperty('webOption');
  } finally {
    await client.close();
  }
});
