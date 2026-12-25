import { randomUUID } from 'node:crypto';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { eq } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { users } from '../../src/db/schema.js';
import { createTestGoogle, signInWithTestGoogle } from '../auth/google-fixture.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});
const lesson = {
  title: 'Scale drawings',
  objective: 'Convert distances.',
  explanation: 'Multiply by 100.',
  workedExample: 'A 3 cm line represents 3 m.',
  questions: [
    {
      prompt: 'How far is 4 cm?',
      options: ['4 m', '40 m'],
      correctIndex: 0,
      feedback: 'Secret feedback',
    },
  ],
};

test('only the owner can read private teaching material and both endpoints read published lessons', async () => {
  const google = await createTestGoogle();
  const app = createApp({
    db,
    auth: google.auth,
    content: await loadContent('tests/fixtures/content'),
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const subject = randomUUID();
  const cookie = await signInWithTestGoogle(app, google, subject);
  const owner = await (await connect(app, 'allow', cookie)).open();
  const other = await (await connect(app)).open();
  const guest = new Client({ name: 'public-reader', version: '1.0' });
  await guest.connect(
    new StreamableHTTPClientTransport(new URL('http://localhost/api/mcp'), {
      fetch: async (input, init) => app.request(input, init),
    }),
  );
  const read = (client: Client, lessonId: string, step?: number) =>
    call(client, 'read_lesson', { lessonId, step });
  try {
    const { id, revision } = await data(owner, 'save_private_lesson', { lesson });
    expect(await data(owner, 'list_drafts')).toContainEqual(
      expect.objectContaining({ id, kind: 'lesson' }),
    );
    const opened = await data(owner, 'open_draft', { id });
    const result = await read(owner, id);
    const markdown =
      '# Scale drawings\n\n## Objective\n\nConvert distances.\n\n## Explanation\n\nMultiply by 100.\n\n## Worked example\n\nA 3 cm line represents 3 m.';
    expect(result.content).toEqual([{ type: 'text', text: markdown }]);
    const expected = {
      kind: 'private',
      draftId: id,
      revision,
      lessonId: id,
      courseId: null,
      title: lesson.title,
      markdown,
      step: null,
      totalSteps: 1,
      nextStep: null,
    };
    expect(result.structuredContent).toEqual(expected);
    expect(
      (await call(owner, 'read_lesson', { id: opened.id, step: 1 })).structuredContent,
    ).toEqual({ ...expected, step: 1 });
    expect((await read(owner, id, 2)).isError).toBe(true);
    const missing = await read(owner, randomUUID());
    expect(missing.isError).toBe(true);
    expect(JSON.stringify(missing.content)).toContain('list_drafts');
    expect(await read(other, id)).toEqual(missing);
    expect(await read(other, id, 2)).toEqual(missing);
    expect(await read(guest, id)).toEqual(missing);
    const course = await data(owner, 'save_course_draft', { title: 'Course', files: {} });
    expect(await read(owner, course.id)).toEqual(missing);
    const published = await read(guest, 'vectors', 1);
    expect(published.structuredContent).toMatchObject({
      lessonId: 'vectors',
      courseId: 'fixture-course',
      step: 1,
    });
    expect(await read(owner, 'vectors', 1)).toEqual(published);
  } finally {
    await Promise.all([owner.close(), other.close(), guest.close()]);
    await db.delete(users).where(eq(users.googleSubject, subject));
  }
});

test('study guests discover field limits and can build from a full lesson', async () => {
  const app = createApp({ db, demo: { ttlHours: 24 }, tutorProvider: null });
  const client = await (await connect(app)).open();
  try {
    const tool = (await client.listTools()).tools.find((t) => t.name === 'save_private_lesson');
    const limit = (n: number) => ({
      maxLength: n,
      description: expect.stringContaining(String(n)),
    });
    expect(tool?.inputSchema.properties?.lesson).toMatchObject({
      properties: {
        title: limit(160),
        objective: limit(2000),
        explanation: limit(24000),
        workedExample: limit(6000),
        series: { properties: { id: limit(160), title: limit(160) } },
        questions: {
          items: {
            properties: {
              prompt: limit(2000),
              options: { items: limit(2000) },
              feedback: limit(2000),
            },
          },
        },
        diagnosticId: limit(200),
        skillMap: {
          description: expect.stringMatching(
            /Provide diagnosticId.*generates skillMap from the stored diagnostic/,
          ),
          properties: { map: limit(8000), skills: { items: { properties: { label: limit(80) } } } },
        },
      },
    });
    expect(tool?.description).not.toMatch(/[:—]/);
    for (const size of [160, 2000, 24000, 6000]) expect(tool?.description).toContain(String(size));
    const full = {
      title: 'T'.repeat(160),
      objective: 'O'.repeat(2000),
      explanation: `${'Explain this. '.repeat(1800).slice(0, 23999)}X`,
      workedExample: `${'Example '.repeat(749)}Example.`,
      questions: Array.from({ length: 20 }, (_, i) => ({
        prompt: `Question ${i}`.padEnd(2000, 'q'),
        options: Array.from({ length: 8 }, (_, j) => String(j).padEnd(2000, 'a')),
        correctIndex: 0,
        feedback: 'F'.repeat(2000),
      })),
    };
    const saved = await data(client, 'save_private_lesson', { lesson: full });
    expect(
      (await call(client, 'read_lesson', { lessonId: saved.id })).structuredContent,
    ).toMatchObject({ revision: saved.revision, title: full.title });
    expect(await data(client, 'build_from_lesson', saved)).toHaveProperty('id');
    for (const key of ['title', 'explanation', 'workedExample'] as const) {
      expect(
        (
          await call(client, 'save_private_lesson', {
            lesson: { ...lesson, [key]: `${full[key]}X` },
          })
        ).isError,
      ).toBe(true);
    }
  } finally {
    await client.close();
  }
}, 60000);
