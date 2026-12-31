import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { courseDrafts } from '../../src/db/schema.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const content = loadContent('tests/fixtures/content');
const server = async () =>
  createApp({ db, content: await content, demo: { ttlHours: 24 }, tutorProvider: null });
afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

function lesson(position: number, title = `Lesson ${position}`, id = 'robotics') {
  return {
    title,
    series: { id, title: 'Robotics', position },
    objective: 'Identify the sensor.',
    explanation: 'A camera captures images.',
    workedExample: 'A camera sees a door.',
    questions: [
      {
        prompt: 'Which sensor captures images?',
        options: ['Camera', 'Microphone'],
        correctIndex: 0,
        feedback: 'A camera records light.',
      },
    ],
  };
}

test('draft pages and private lesson searches stay within the caller and prefer public courses', async () => {
  const app = await server();
  const connection = await connect(app);
  const owner = await connection.open();
  const stranger = await (await connect(app)).open();
  try {
    const rows = Array.from({ length: 41 }, (_, i) => lesson(41 - i));
    rows.push(lesson(1, 'Other series', 'fixture-course'));
    await db.insert(courseDrafts).values(
      rows.map((document) => ({
        userId: connection.userId,
        kind: 'lesson',
        title: document.title,
        document,
      })),
    );
    const summary = await call(owner, 'list_drafts', { limit: 1 });
    expect(summary.structuredContent).toMatchObject({
      total: 42,
      hasMore: true,
      nextOffset: 1,
      series: expect.arrayContaining([{ id: 'robotics', title: 'Robotics', count: 41 }]),
    });
    expect(await data(owner, 'list_drafts', { kind: 'course' })).toEqual([]);
    const filtered = await call(owner, 'list_drafts', {
      seriesId: 'robotics',
      kind: 'lesson',
      query: 'SENSOR',
      limit: 2,
      offset: 39,
    });
    expect(filtered.structuredContent).toMatchObject({
      data: [{ title: 'Lesson 40' }, { title: 'Lesson 41' }],
      total: 41,
      hasMore: false,
      nextOffset: null,
    });
    expect(filtered.structuredContent).not.toHaveProperty('series');
    expect(await data(owner, 'list_drafts', { query: 'lesson 41' })).toHaveLength(1);
    const page = await data(owner, 'list_lessons', { courseId: 'ROBOTICS' });
    expect(page.lessons).toHaveLength(40);
    expect(page).toMatchObject({
      nextOffset: 40,
      next: 'open_draft',
      arguments: { id: page.lessons[0].lessonId },
    });
    expect(page.lessons[0]).toMatchObject({
      title: 'Lesson 1',
      courseId: 'robotics',
      unit: 'Robotics',
    });
    expect(
      await data(owner, 'list_lessons', { courseId: 'robotics', offset: page.nextOffset }),
    ).toMatchObject({
      lessons: [{ title: 'Lesson 41' }],
      nextOffset: null,
    });
    expect(
      await data(owner, 'list_lessons', { courseId: 'robotics', query: 'Lesson 17' }),
    ).toMatchObject({ lessons: [{ title: 'Lesson 17' }] });
    expect(
      (await data(owner, 'list_lessons', { courseId: 'fixture-course' })).lessons[0].title,
    ).not.toBe('Other series');
    const missing = await call(stranger, 'list_lessons', { courseId: 'robotics' });
    expect(missing.isError).toBe(true);
    expect(missing.content).toEqual(
      (await call(stranger, 'list_lessons', { courseId: 'unknown' })).content,
    );
    expect(await data(stranger, 'list_drafts', { seriesId: 'robotics' })).toEqual([]);
    await data(stranger, 'save_private_lesson', { lesson: lesson(1, 'My lesson') });
    expect(await data(stranger, 'list_lessons', { courseId: 'robotics' })).toMatchObject({
      lessons: [{ title: 'My lesson' }],
    });
  } finally {
    await owner.close();
    await stranger.close();
  }
});

test('one concurrent save wins and legacy collisions block building until positions are unique', async () => {
  const connection = await connect(await server());
  const client = await connection.open();
  try {
    const results = await Promise.all(
      ['One', 'Two'].map((title) =>
        call(client, 'save_private_lesson', { lesson: lesson(1, title) }),
      ),
    );
    const [saved] = await data(client, 'list_drafts');
    const errors = results.filter((result) => result.isError);
    expect(errors).toHaveLength(1);
    for (const text of [
      saved.title,
      saved.id,
      'revision 1',
      'existing',
      'Do not retry as an edit',
      'learner explicitly confirms',
    ])
      expect(JSON.stringify(errors[0].content)).toContain(text);
    const revised = await data(client, 'save_private_lesson', {
      lesson: lesson(1, 'Revised'),
      existing: { id: saved.id, revision: 1 },
    });
    expect(revised).toEqual({ id: saved.id, revision: 2 });
    const [legacy] = await db
      .insert(courseDrafts)
      .values({
        userId: connection.userId,
        kind: 'lesson',
        title: 'Old',
        document: lesson(1, 'Old'),
      })
      .returning({ id: courseDrafts.id });
    expect(
      await data(client, 'save_private_lesson', {
        lesson: lesson(1, 'Revised again'),
        existing: revised,
      }),
    ).toEqual({ id: saved.id, revision: 3 });
    const conflict = await call(client, 'build_from_lesson', { seriesId: 'robotics' });
    expect(conflict.isError).toBe(true);
    for (const text of ['Position 1', saved.id, legacy.id, 'Old', 'Revised again'])
      expect(JSON.stringify(conflict.content)).toContain(text);
    expect(await data(client, 'list_drafts', { kind: 'course' })).toEqual([]);
    await data(client, 'save_private_lesson', {
      lesson: lesson(2),
      existing: { id: legacy.id, revision: 1 },
    });
    expect(
      (
        await call(client, 'save_private_lesson', {
          lesson: lesson(1),
          existing: { id: legacy.id, revision: 2 },
        })
      ).isError,
    ).toBe(true);
  } finally {
    await client.close();
  }
});

test('parallel saves give one format reminder per owner and series alongside one start offer', async () => {
  const app = await server();
  const connection = await connect(app);
  const client = await connection.open();
  const other = await (await connect(app)).open();
  try {
    const positions = [5, 1, 4, 3, 2, 6];
    const results = await Promise.all(
      positions.map((position) =>
        call(client, 'save_private_lesson', { lesson: lesson(position) }),
      ),
    );
    for (const result of results) expect(result.isError).not.toBe(true);
    const steps = results.map((r) => (r.structuredContent as { nextStep?: string }).nextStep ?? '');
    expect(steps.filter((step) => step.includes('I can set this up two ways'))).toHaveLength(1);
    expect(steps.filter((step) => step.includes('Want to try the first lesson now?'))).toHaveLength(
      1,
    );
    expect(steps[1]).toContain('Want to try the first lesson now?');
    expect(steps[3]).toBe('');
    expect(steps[4]).toBe('');
    expect(steps.join('')).toContain('before any pending lesson 1 offer');
    expect(steps.join('')).not.toMatch(/[:—–]/);
    expect(await data(client, 'list_drafts', { seriesId: 'robotics' })).toHaveLength(6);
    const existing = (results[0].structuredContent as { data: unknown }).data;
    const edit = await call(client, 'save_private_lesson', { lesson: lesson(5), existing });
    expect(edit.isError).not.toBe(true);
    expect(edit.structuredContent).not.toHaveProperty('nextStep');
    const retry = await call(client, 'save_private_lesson', { lesson: lesson(5) });
    expect(retry.isError).toBe(true);
    expect(JSON.stringify(retry.content)).not.toContain('I can set this up two ways');
    for (const [owner, id] of [
      [other, 'robotics'],
      [client, 'maps'],
    ] as const) {
      const response = await call(owner, 'save_private_lesson', {
        lesson: lesson(4, 'Fourth', id),
      });
      expect(response.structuredContent).toMatchObject({
        nextStep: expect.stringContaining('Full course.'),
      });
    }
  } finally {
    await client.close();
    await other.close();
  }
});

test('explicit lessons persist without suppressing study and building only skips both offers', async () => {
  const client = await (await connect(await server())).open();
  try {
    const first = await call(client, 'save_private_lesson', {
      lesson: lesson(1),
      learnerChoice: 'lessons',
    });
    expect(first.structuredContent).toMatchObject({ next: 'read_lesson' });
    for (const args of [
      { lesson: lesson(4) },
      { lesson: lesson(4, 'Fourth', 'chosen'), learnerChoice: 'lessons' },
      { lesson: lesson(4, 'Fourth', 'author'), authoringOnly: true },
    ]) {
      const result = await call(client, 'save_private_lesson', args);
      expect(result.isError).not.toBe(true);
      expect(result.structuredContent).not.toHaveProperty('nextStep');
    }
  } finally {
    await client.close();
  }
});

test('private answer checks reject ambiguous displayed options before creating or editing', async () => {
  const client = await (await connect(await server())).open();
  try {
    const valid = lesson(1);
    const broken = {
      ...valid,
      questions: [
        ...valid.questions,
        { ...valid.questions[0], options: ['A. Camera', 'B. Camera'], correctIndex: 1 },
      ],
    };
    const rejected = await call(client, 'save_private_lesson', { lesson: broken });
    expect(rejected.isError).toBe(true);
    expect(JSON.stringify(rejected.content)).toContain('Check lesson.questions.1.options.1.');
    expect(JSON.stringify(rejected.content)).toContain('save_private_lesson {lesson}');
    expect(JSON.stringify(rejected.content)).toContain('independent reviewer');
    expect(await data(client, 'list_drafts', {})).toEqual([]);
    const existing = await data(client, 'save_private_lesson', { lesson: valid });
    expect((await call(client, 'save_private_lesson', { lesson: broken, existing })).isError).toBe(
      true,
    );
    expect(await data(client, 'open_draft', { id: existing.id })).toMatchObject({ revision: 1 });
  } finally {
    await client.close();
  }
});

test('an edit retains building only without consuming the later course reminder', async () => {
  const client = await (await connect(await server())).open();
  try {
    const fourth = lesson(4);
    const first = await data(client, 'save_private_lesson', {
      lesson: fourth,
      authoringOnly: true,
    });
    const edit = await call(client, 'save_private_lesson', { lesson: fourth, existing: first });
    expect(edit.isError).not.toBe(true);
    const existing = { id: first.id, revision: first.revision + 1 };
    expect(edit.structuredContent).toEqual({ data: existing });
    const resumed = await call(client, 'save_private_lesson', {
      lesson: fourth,
      existing,
      authoringOnly: false,
    });
    expect(resumed.structuredContent).toMatchObject({
      nextStep: expect.stringContaining('Full course.'),
    });
    const later = await call(client, 'save_private_lesson', { lesson: lesson(5) });
    expect(later.isError).not.toBe(true);
    expect(later.structuredContent).not.toHaveProperty('nextStep');
  } finally {
    await client.close();
  }
});
