import { DatabaseSync } from 'node:sqlite';
import type { McpServer } from '@modelcontextprotocol/server';
import type { EngineLearner } from '@open-academy/engine';
import { drizzle } from 'drizzle-orm/pg-proxy';
import { expect, test, vi } from 'vitest';
import type { Database } from '../db/client.js';
import * as library from './drafts/library.js';
import { registerDraftTools } from './drafts/tools.js';
import { activityOption } from './mcp-web-option.js';
import { nextActivity } from './public-lessons/resume-study.js';

const origin = 'https://app.openacademy.dev';
const id = '00000000-0000-4000-8000-000000000001';

function storage() {
  const claimed = new Set<string>();
  const query = {
    from: () => query,
    innerJoin: () => query,
    where: vi.fn(async () => [{ id: 'ml-foundations' }]),
  };
  const db = {
    select: () => query,
    insert: () => ({
      values: ({ userId, courseKey }: { userId: string; courseKey: string }) => ({
        onConflictDoNothing: () => ({
          returning: async () => {
            const key = `${userId}/${courseKey}`;
            if (claimed.has(key)) return [];
            claimed.add(key);
            return [{ key }];
          },
        }),
      }),
    }),
  } as unknown as Database;
  return { db, query, userId: 'owner', author: true, now: () => new Date() };
}

function draftTools() {
  const access = storage();
  const draft = library.draftLibrary(access);
  using mock = vi.spyOn(library, 'draftLibrary').mockReturnValue(draft);
  type Handler = (args: unknown) => Promise<{ content: { text: string }[] }>;
  const tools: Record<string, Handler> = {};
  const server = {
    registerTool(name: string, _: unknown, run: Handler) {
      tools[name] = run;
    },
  } as McpServer;
  registerDraftTools(server, access, origin, async () => {
    throw new Error('unused');
  });
  expect(mock).toHaveBeenCalledOnce();
  return { access, draft, tools };
}

test('save_private_lesson mentions the web app only once per series', async () => {
  const { draft, tools } = draftTools();
  vi.spyOn(draft, 'lesson')
    .mockResolvedValueOnce({ id, remind: false, revision: 1 })
    .mockResolvedValueOnce({
      id: '00000000-0000-4000-8000-000000000002',
      remind: false,
      revision: 1,
    });
  const series = { id: 'maps', title: 'Maps' };
  const save = (position: number) =>
    tools.save_private_lesson({ lesson: { series: { ...series, position } } });
  expect((await save(1)).content[1].text).toContain(`${origin}/courses?item=${id}`);
  expect((await save(2)).content).toHaveLength(1);
});

test('save_private_lesson and publish_course give one direct link and preserve reusable references', async () => {
  const { access, draft, tools } = draftTools();
  vi.spyOn(draft, 'lesson')
    .mockResolvedValueOnce({ id, remind: false, revision: 1 })
    .mockResolvedValueOnce({ id, remind: false, revision: 2 });
  vi.spyOn(draft, 'checked').mockResolvedValue({ title: 'Maps', files: {} });
  const publish = vi.spyOn(draft, 'publish').mockImplementation(async (id, version) => ({
    id,
    version,
    path: `/api/course-releases/${id}/${version}`,
    courses: [{ id: 'maps', title: 'Maps' }],
  }));
  for (const confirmPublish of [undefined, false]) {
    const preview = await tools.publish_course({ id, revision: 3, confirmPublish });
    expect(preview.content).toHaveLength(1);
    expect(JSON.parse(preview.content[0].text)).toMatchObject({
      published: false,
      title: 'Maps',
      id,
      revision: 3,
      nextStep: expect.stringContaining('explicit confirmation'),
    });
  }
  expect(publish).not.toHaveBeenCalled();
  const saved = await tools.save_private_lesson({ lesson: {} });
  expect(saved).toMatchObject({
    structuredContent: {
      data: { id, revision: 1 },
      next: 'read_lesson',
      arguments: { lessonId: id },
    },
  });
  expect(saved.content[1].text).toContain(`${origin}/courses?item=${id}`);
  const existing = JSON.parse(saved.content[0].text);
  expect(existing).toEqual({ id, revision: 1 });
  expect((await tools.save_private_lesson({ existing, lesson: {} })).content).toHaveLength(1);
  const published = await tools.publish_course({ id, revision: 3, confirmPublish: true });
  expect(published.content[1].text).toContain(`${origin}/api/course-releases/${id}/3`);
  expect(
    (await tools.publish_course({ id, revision: 4, confirmPublish: true })).content,
  ).toHaveLength(1);
  access.query.where.mockResolvedValue([{ id: `published-${id}-4--maps` }]);
  expect(await activityOption(access, origin, 'activity')).toEqual({});
});

test('first get_next_activity includes the course URL once per learner across requests', async () => {
  const access = storage();
  const learner = {
    createSession: async () => ({ status: 201, body: { id } }),
    session: async () => ({
      status: 200,
      body: {
        status: 'active',
        current: { activityId: id },
        activities: [{ id, kind: 'learn', conceptId: 'vectors', progress: {} }],
      },
    }),
    lesson: async () => ({ status: 200, body: {} }),
  } as unknown as EngineLearner;
  const start = (userId: string) =>
    nextActivity({
      learner: () => learner,
      activeQuiz: async () => undefined,
      readPaperPage: async () => {
        throw new Error('unused');
      },
      activityOption: (activityId) => activityOption({ ...access, userId }, origin, activityId),
    });
  const first = await start('one');
  expect(first.body).toMatchObject({
    webOption: expect.stringContaining(`${origin}/courses/ml-foundations`),
  });
  expect((await start('one')).body).not.toHaveProperty('webOption');
  expect((await start('two')).body).toEqual(first.body);
  access.query.where.mockResolvedValue([]);
  expect((await start('three')).body).not.toHaveProperty('webOption');
});

test('a standalone activity uses the enrolled returnCourse from the learner’s session plan', async () => {
  using sqlite = new DatabaseSync(':memory:');
  sqlite.exec(`
    CREATE TABLE study_sessions (id, user_id, plan);
    CREATE TABLE session_activities (id, session_id, reason);
    CREATE TABLE course_enrollments (user_id, course_id);
    INSERT INTO study_sessions VALUES ('session', 'owner', '{"standaloneTopic":"vectors","returnCourse":"maps"}');
    INSERT INTO session_activities VALUES ('activity', 'session', '{}');
    INSERT INTO course_enrollments VALUES ('other', 'maps');
  `);
  // Execute the actual Drizzle lookup against SQLite's compatible JSON operators.
  const lookup = drizzle(async (sql, params) => {
    const statement = sqlite.prepare(sql);
    statement.setReturnArrays(true);
    return {
      rows: statement.all(Object.fromEntries(params.map((value, i) => [`$${i + 1}`, value]))),
    };
  });
  const access = storage();
  Object.assign(access.db, { select: lookup.select.bind(lookup) });
  expect(await activityOption(access, origin, 'activity')).toEqual({});
  sqlite.exec("INSERT INTO course_enrollments VALUES ('owner', 'maps')");
  expect(await activityOption({ ...access, userId: 'other' }, origin, 'activity')).toEqual({});
  expect(await activityOption(access, origin, 'activity')).toMatchObject({
    webOption: expect.stringContaining(`${origin}/courses/maps`),
  });
});
