import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { expect, test } from 'vitest';
import { createApp } from '../../app.js';
import { loadContent } from '../../content/load.js';
import type { Database } from '../../db/client.js';
import { createPublicLessonsMcp } from './mcp.js';
import type { StudyAccess } from './study-activity.js';

const fixture = loadContent('tests/fixtures/content');
const db = {} as Database;
const studyAccess = {
  learner: () => {
    throw new Error('unused');
  },
  activeQuiz: async () => undefined,
  readPaperPage: async () => {
    throw new Error('unused');
  },
} satisfies StudyAccess;

async function openClient(
  url: string,
  fetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>,
) {
  const client = new Client({ name: 'academy-get-started-test', version: '1.0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(url), { fetch }));
  return client;
}

async function expectOnboarding(client: Client, connected: boolean) {
  expect(client.getInstructions()).toContain(
    'When someone asks how to get started or what Open Academy can do, call get_started',
  );
  const { tools } = await client.listTools();
  expect(tools.find((tool) => tool.name === 'get_started')?.annotations).toEqual({
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  });
  const started = await client.callTool({ name: 'get_started', arguments: {} });
  expect(started.isError).not.toBe(true);
  const script =
    (started.structuredContent as { script?: string } | undefined)?.script ??
    (started.content as { text: string }[])[0]?.text ??
    '';
  expect(script).toContain('Ask one question at a time');
  expect(script).toContain('built-in choice controls');
  expect(script).toContain('quick 10-minute session');
  expect(script).toContain('list_courses');
  expect(script).toContain('academy://guides/build-a-course');
  expect(script.includes('study_progress')).toBe(connected);
  if (connected) expect(script).toContain('resume where they left off');
  const { prompts } = await client.listPrompts();
  expect(prompts.map(({ name }) => name)).toContain('get_started');
  const prompt = await client.getPrompt({ name: 'get_started' });
  expect(prompt.messages[0]?.content).toMatchObject({
    text: expect.stringContaining('Call the get_started tool'),
  });
}

test('get_started and its prompt are available on /api/mcp', async () => {
  const app = createApp({
    db,
    content: await fixture,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const client = await openClient('http://localhost/api/mcp', async (input, init) =>
    app.fetch(new Request(input, init)),
  );
  try {
    await expectOnboarding(client, false);
  } finally {
    await client.close();
  }
});

test('get_started and its prompt are available on /api/mcp/study', async () => {
  const origin = 'https://academy.example';
  const server = createPublicLessonsMcp(() => fixture, { origin, study: studyAccess });
  const client = await openClient(`${origin}/api/mcp/study`, async (input, init) =>
    server.fetch(new Request(input, init)),
  );
  try {
    await expectOnboarding(client, true);
  } finally {
    await client.close();
  }
});
