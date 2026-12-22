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
  const instructions = client.getInstructions() ?? '';
  const later = instructions.indexOf('Answer a specific question directly');
  expect(later).toBeGreaterThan(0);
  expect(
    instructions.startsWith(
      'Call get_started or the appropriate Open Academy study tool immediately',
    ),
  ).toBe(true);
  expect(instructions.slice(0, later)).toContain('call get_started immediately');
  expect(instructions.slice(0, later)).toContain('Do not recite tool names or wait.');
  expect(instructions.slice(0, later)).not.toMatch(/[:—–]/);
  const { tools } = await client.listTools();
  const startedTool = tools.find((tool) => tool.name === 'get_started');
  const opening = instructions.split('When a learner first connects')[0];
  for (const phrase of [
    'teach me X',
    'quiz me',
    'help me learn X',
    'help me study X',
    'explain this codebase',
    'turn these notes into a lesson',
    'turn this video into a lesson',
    'build a course',
    'make flashcards',
    'does not mention Open Academy',
  ]) {
    expect(opening).toContain(phrase);
    expect(startedTool?.description).toContain(phrase);
  }
  expect(startedTool?.description?.includes('study_progress')).toBe(connected);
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
  expect(script).toContain('skip the starter menu');
  expect(script).toContain(
    'An obvious first step is to build a private lesson or series on any topic',
  );
  expect(script).toContain('already named a topic');
  expect(script).toContain('explain a codebase');
  expect(script).toContain('turn notes or a video into a lesson');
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
    expect(script).toContain('save_private_lesson');
    expect(instructions).toContain('save_private_lesson');
    const studyProgress = tools.find((tool) => tool.name === 'study_progress');
    expect(studyProgress?.description).toContain('build a private lesson or series on any topic');
    expect(instructions).toContain('save their diagnostic answers with save_skill_diagnostic');
    expect(instructions).toContain('update their mastery levels and spaced-review schedule');
    expect(instructions).not.toContain('record every answer so far');
    expect(instructions).not.toContain('After every learner answer, call update_skill_evidence');
    expect(tools.find((tool) => tool.name === 'submit_answer')?.annotations).toMatchObject({
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: false,
    });
    expect(tools.find((tool) => tool.name === 'placement_unknown')?.annotations).toMatchObject({
      readOnlyHint: false,
      destructiveHint: true,
    });
    expect(tools.find((tool) => tool.name === 'update_skill_evidence')?.annotations).toEqual({
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: false,
    });
    expect(tools.find((tool) => tool.name === 'replan_session')?.annotations).toMatchObject({
      readOnlyHint: false,
      destructiveHint: true,
    });
    expect(tools.find((tool) => tool.name === 'explain_lesson_problem')?.annotations).toMatchObject(
      {
        readOnlyHint: false,
        destructiveHint: true,
      },
    );
    expect(tools.find((tool) => tool.name === 'submit_project')?.annotations).toMatchObject({
      readOnlyHint: false,
      destructiveHint: true,
    });
    expect(tools.find((tool) => tool.name === 'save_skill_diagnostic')?.annotations).toMatchObject({
      readOnlyHint: false,
      destructiveHint: false,
    });
    expect(tools.find((tool) => tool.name === 'get_practice_hint')?.annotations).toMatchObject({
      readOnlyHint: false,
      destructiveHint: false,
    });
  }
  const { prompts } = await client.listPrompts();
  expect(prompts.map(({ name }) => name)).toEqual(
    expect.arrayContaining([
      'get_started',
      'teach_me',
      'quiz_me',
      'build_course',
      'explain_codebase',
      'lesson_from_notes',
      'resume_studying',
    ]),
  );
  expect(prompts.find((prompt) => prompt.name === 'explain_codebase')?.description).toBe(
    'Turn the current codebase into an interactive lesson.',
  );
  expect(prompts.find((prompt) => prompt.name === 'lesson_from_notes')?.description).toBe(
    'Turn notes or a video into a lesson.',
  );
  const codebasePrompt = await client.getPrompt({ name: 'explain_codebase' });
  expect(codebasePrompt.messages[0]?.content).toMatchObject({
    text: expect.stringContaining('Turn this codebase into an interactive lesson'),
  });
  const notesPrompt = await client.getPrompt({
    name: 'lesson_from_notes',
    arguments: { topic: 'lunar phases' },
  });
  expect(notesPrompt.messages[0]?.content).toMatchObject({
    text: expect.stringContaining('lunar phases'),
  });
  for (const [name, action] of [
    ['teach_me', 'diagnostic question'],
    ['quiz_me', 'practice question'],
    ['build_course', 'course_authoring_guide'],
  ] as const) {
    expect(prompts.find((p) => p.name === name)?.arguments).toMatchObject([
      { name: 'topic', required: true },
    ]);
    await expect(client.getPrompt({ name, arguments: {} })).rejects.toThrow();
    const result = await client.getPrompt({ name, arguments: { topic: 'lunar phases' } });
    const message = result.messages[0]?.content;
    expect(message?.type).toBe('text');
    if (message?.type !== 'text') throw new Error('Expected prompt text');
    for (const part of [
      'lunar phases',
      action,
      'Skip the menu',
      name === 'build_course'
        ? 'course_authoring_guide'
        : connected
          ? 'tutoring_memory'
          : 'get_started',
    ]) {
      expect(message.text).toContain(part);
    }
    expect(message.text).not.toMatch(/[:—]/);
  }
  const resume = await client.getPrompt({ name: 'resume_studying' });
  expect(resume.messages[0]?.content).toMatchObject({
    text: expect.stringMatching(
      connected
        ? /^Call study_progress.*resume my last/
        : /^Call sign_up.*study_progress.*resume my last/,
    ),
  });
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
