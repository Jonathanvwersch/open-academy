import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const content = loadContent('tests/fixtures/content');
const server = async () =>
  createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });

afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

const skills = [
  { id: 'name', label: 'Name the idea' },
  { id: 'follow', label: 'Follow a step' },
  { id: 'apply', label: 'Apply it' },
  { id: 'edge', label: 'Edge cases' },
];

test('study_progress skills returns an empty map or the latest diagnostic when no course is active', async () => {
  const app = await server();
  const learner = await connect(app);
  const client = await learner.open();
  try {
    const empty = await call(client, 'study_progress', { view: 'skills' });
    expect(empty.isError).not.toBe(true);
    expect(await data(client, 'study_progress', { view: 'skills' })).toMatchObject({
      kind: 'empty',
      skills: [],
      nextStep:
        'No skill map yet. Ask what the learner wants to study. Build a private lesson on any topic with save_private_lesson, call list_courses, or start a skill diagnostic.',
    });
    const emptyHttp = await app.request('/api/skills/map', {
      headers: { cookie: learner.browser },
    });
    expect(emptyHttp.status).toBe(200);
    expect(await emptyHttp.json()).toMatchObject({ kind: 'empty', skills: [] });

    const saved = await data(client, 'save_skill_diagnostic', {
      topic: 'Vectors',
      skills,
      probes: [
        { skillIds: ['name'], demonstrates: 1, result: 'unknown', help: 'none' },
        { skillIds: ['follow'], demonstrates: 2, result: 'incorrect', help: 'none' },
        { skillIds: ['edge'], demonstrates: 2, result: 'incorrect', help: 'none' },
      ],
      complete: true,
    });
    const mapped = await data(client, 'study_progress', { view: 'skills' });
    expect(mapped).toMatchObject({
      kind: 'diagnostic',
      diagnosticId: saved.diagnosticId,
      topic: 'Vectors',
      complete: true,
    });
    expect(mapped.nextStep).toBe('Practice the weakest skill on this map.');
    const mappedHttp = await app.request('/api/skills/map', {
      headers: { cookie: learner.browser },
    });
    expect(mappedHttp.status).toBe(200);
    expect(await mappedHttp.json()).toMatchObject({
      kind: 'diagnostic',
      diagnosticId: saved.diagnosticId,
      topic: 'Vectors',
    });

    const missingId = await call(client, 'read_skill_map', {
      diagnosticId: '11111111-1111-4111-8111-111111111111',
    });
    expect(missingId.isError).toBe(true);
    expect(JSON.parse((missingId.content as { text: string }[])[0].text)).toEqual({
      error: 'Skill diagnostic not found.',
    });
    const missingTopic = await call(client, 'read_skill_map', { topic: 'Missing topic' });
    expect(missingTopic.isError).toBe(true);
    expect(JSON.parse((missingTopic.content as { text: string }[])[0].text)).toEqual({
      error: 'No skill diagnostic for that topic.',
    });
    const missingCourse = await app.request('/api/skills/map?courseId=nonexistent-course-xyz', {
      headers: { cookie: learner.browser },
    });
    expect(missingCourse.status).toBe(400);
    expect(await missingCourse.json()).toEqual({
      error: 'Course not found. Use list_courses to find a course ID.',
    });
  } finally {
    await client.close();
  }
});
