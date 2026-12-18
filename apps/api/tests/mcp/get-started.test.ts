import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { connect, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const content = loadContent('tests/fixtures/content');

afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

test('the study route returns get_started from tools/list, prompts/list and prompts/get', async () => {
  const app = createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const session = await connect(app);
  const client = await session.open();
  try {
    const { tools } = await client.listTools();
    expect(tools.find((tool) => tool.name === 'get_started')?.annotations).toMatchObject({
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    });
    const started = await client.callTool({ name: 'get_started', arguments: {} });
    expect(started.isError).not.toBe(true);
    const script = (started.structuredContent as { script?: string } | undefined)?.script ?? '';
    expect(script).toContain('list_courses');
    expect(script).toContain('study_progress');
    expect(script).toContain('academy://guides/build-a-course');
    const { prompts } = await client.listPrompts();
    expect(prompts.map(({ name }) => name)).toEqual(['get_started']);
    const prompt = await client.getPrompt({ name: 'get_started' });
    expect(prompt.messages[0]?.content).toMatchObject({
      text: expect.stringContaining('Call the get_started tool'),
    });
  } finally {
    await client.close();
  }
});
