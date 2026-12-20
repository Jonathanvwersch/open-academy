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

const guestGetStartedDescription =
  'Start here when a learner first connects, asks what Open Academy can do, or wants help picking what to learn. Returns a short onboarding script instead of a raw tool list. If they already named a topic, the script skips the starter menu. If they have not named a topic, the script offers a quick session, a course, or a new course.';
const studyGetStartedDescription =
  'Start here when a learner first connects, asks what Open Academy can do, or wants help picking what to learn. Returns a short onboarding script instead of a raw tool list. If they already named a topic, the script skips the starter menu. If they are returning, the script tells you to call study_progress.';

async function expectOnboarding(client: Client, connected: boolean) {
  const instructions = client.getInstructions() ?? '';
  const later = instructions.indexOf('Answer a specific question directly');
  expect(later).toBeGreaterThan(0);
  expect(instructions.startsWith('When a learner first connects')).toBe(true);
  expect(instructions.slice(0, later)).toContain('call get_started immediately');
  expect(instructions.slice(0, later)).toContain('Do not recite tool names or wait.');
  expect(instructions.slice(0, later)).not.toMatch(/[:—–]/);
  const { tools } = await client.listTools();
  const startedTool = tools.find((tool) => tool.name === 'get_started');
  expect(startedTool?.description).toBe(
    connected ? studyGetStartedDescription : guestGetStartedDescription,
  );
  expect(startedTool?.description).not.toMatch(/[:—–]/);
  expect(tools.map((tool) => tool.name)).toEqual(
    expect.arrayContaining(['get_started', 'send_feedback']),
  );
  for (const name of ['save_skill_diagnostic', 'submit_answer', 'update_skill_evidence']) {
    expect(instructions.includes(name)).toBe(connected);
  }
  expect(startedTool?.annotations).toEqual({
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
  expect(script).toContain('skip the three-choice menu');
  expect(script).toContain('already named a topic');
  expect(script).toContain('quick 10-minute session');
  expect(script).toContain('list_courses');
  expect(script).toContain('academy://guides/build-a-course');
  expect(script).toContain('course_authoring_guide');
  expect(script.includes('Call sign_up to get the study connection')).toBe(!connected);
  expect(script.includes('guest study connection can save course drafts')).toBe(!connected);
  expect(script.includes('study_progress')).toBe(connected);
  expect(instructions.includes('call study_progress')).toBe(connected);
  if (connected) {
    expect(script).toContain('Call study_progress right away');
    expect(script).toContain('due reviews, saved skill maps, and open drafts or private lessons');
  }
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
