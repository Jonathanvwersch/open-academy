import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { beforeEach, expect, test } from 'vitest';
import { pinFilteredDiscovery } from '../../../tests/mcp/filtered-discovery.fixture.js';
import { createApp } from '../../app.js';
import { loadContent } from '../../content/load.js';
import type { Database } from '../../db/client.js';
import { createPublicLessonsMcp } from './mcp.js';
import type { StudyAccess } from './study-activity.js';

beforeEach(pinFilteredDiscovery);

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
  expect(instructions).toContain('call get_started immediately');
  expect(instructions).toContain('If Q1 is wrong or unknown, stop the diagnostic');
  expect(instructions).toContain('Level 1 conceptual question without API jargon');
  expect(instructions).not.toMatch(/[:—–]/);
  const { tools } = await client.listTools();
  for (const name of ['read_course_authoring_guide', 'save_review_items']) {
    const description = tools.find((tool) => tool.name === name)?.description;
    expect(description, name).toContain('reviewer subagent if available');
    expect(description, name).toContain('separate review yourself');
  }
  const startedTool = tools.find((tool) => tool.name === 'get_started');
  const triggers = [
    'explain how X works',
    'why does X happen?',
    'what is X?',
    'teach me X',
    'quiz me on X',
    'If intent is unclear, ask one short question before quizzing',
    'answer immediately without tools, a diagnostic or a quiz',
    'help me learn X',
    'help me study X',
    'explain this codebase',
    'turn these notes into a lesson',
    'turn this video into a lesson',
    'build a course',
    'make flashcards',
    'does not mention Open Academy',
  ];
  for (const phrase of triggers) {
    expect(instructions).toContain(phrase);
    expect(startedTool?.description).toContain(phrase);
  }
  expect(startedTool?.description?.includes('get_study_progress')).toBe(connected);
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
  const create = await client.callTool({
    name: 'get_started',
    arguments: { intent: 'create', topic: 'sales' },
  });
  for (const guidance of [script, (create.structuredContent as { script: string }).script]) {
    expect(guidance).toContain(
      'one-off explanations and single quick lessons immediately without asking',
    );
    expect(guidance).toContain(
      'learn a subject properly or the plan needs more than 3 lessons, ask once before building and wait',
    );
    expect(guidance).toContain('Skip the question if they already chose. Respect their choice.');
    expect(guidance).toContain(
      'one course on their top priority, teaching its first lesson now with consent and adding the others later',
    );
    expect(guidance).toContain("I'd go with the course. Which would you like?");
    expect(guidance).toContain('You can always turn a quick lesson into a course later.');
    expect(guidance).not.toMatch(/[:—–]/);
  }
  expect(instructions).toContain('For a single quick lesson skip the choice');
  for (const copy of [instructions, startedTool?.description]) {
    expect(copy).toContain('learn a subject properly or plan more than 3 lessons');
    expect(copy).toContain('ask once before building unless already chosen');
    expect(copy).toContain('Recommend the full course');
  }
  expect(script).toContain('list_decks');
  expect(script).toContain('Guests can use start_deck');
  expect(script.includes('export_deck_anki')).toBe(connected);
  expect(script).toContain('Ask one question at a time');
  expect(script).toContain('built-in choice controls');
  expect(script).toContain('skip the starter menu');
  for (const phrase of triggers) expect(script).toContain(phrase);
  for (const copy of [instructions, script]) {
    expect(copy).toContain('reviewer subagent if available');
    expect(copy).toContain('separate review yourself');
    expect(copy).toContain('every correct and accepted answer');
    expect(copy).toContain('Start quick Socratic tutoring');
    expect(copy).toContain(
      'Narrow only huge fields like math or computer science with one question.',
    );
    expect(copy).toContain(
      'For tools, libraries or topics like MuJoCo or backpropagation, go straight to the diagnostic.',
    );
    expect(copy).toContain(
      'Open diagnostics with "I’ll ask a few quick questions, one at a time, to see what you already know." Then ask a Level 1 conceptual question without API jargon.',
    );
    expect(copy).not.toContain('For a broad subject, narrow the goal in one question.');
    expect(copy).not.toMatch(/[:—–]|obvious first step/);
    if (connected) {
      expect(copy).toContain(
        'When returning without a new goal, asking what to study today or resuming, call get_study_progress first. Check due reviews, unfinished work and unstarted lessons or decks. Prefer get_course_progress with courseId for course prerequisites and evidence, and read_skill_map for skills. Resume unfinished work from saved state.',
      );
      expect(copy).toContain('read_tutoring_memory with the topic, then read_skill_map by topic');
      expect(copy).toContain('Resume the saved map');
      expect(copy).toContain('withhold coaching and solutions even if asked directly');
      expect(copy).toContain('If the map is empty, start a short diagnostic.');
      expect(copy).toContain('Save only actual diagnostic answers with save_skill_diagnostic');
      expect(copy).toContain('send only new evidence to update_skill_evidence');
    } else {
      expect(copy).toContain('Deck progress is saved only if your app keeps the session cookie');
      expect(copy).not.toMatch(
        /read_tutoring_memory|read_skill_map|save_skill_diagnostic|update_skill_evidence|save_private_lesson/,
      );
    }
  }
  expect(script).toContain('Given a topic, skip the starter menu');
  expect(script).toContain('explain a codebase');
  expect(script).toContain('turn notes or a video into a lesson');
  expect(script).toContain('quick 10-minute tutoring session');
  expect(script).toContain('list_courses');
  expect(script).toContain('reviews, timed quizzes and placement tests');
  expect(script).toContain('read_course_authoring_guide');
  expect(script.includes('Call sign_up to get the study connection')).toBe(!connected);
  expect(script.includes('guest study connection can save course drafts')).toBe(!connected);
  expect(script.includes('get_study_progress')).toBe(connected);
  expect(instructions.includes('call get_study_progress')).toBe(connected);
  if (connected) {
    expect(instructions).toContain('answer.dontKnow');
    expect(instructions).not.toMatch(/placement_unknown|set_quiz_time|course_readiness/);
    expect(script).toContain('save_private_lesson');
    expect(instructions).toContain('save_private_lesson');
    const studyProgress = tools.find((tool) => tool.name === 'get_study_progress');
    expect(studyProgress?.description).toContain('look for saved private lessons or drafts');
    expect(instructions).not.toContain('record every answer so far');
    expect(instructions).not.toContain('After every learner answer, call update_skill_evidence');
    expect(tools.find((tool) => tool.name === 'submit_answer')?.annotations).toMatchObject({
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: false,
    });
    expect(tools.some((tool) => tool.name === 'placement_unknown')).toBe(false);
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
    expect(tools.some((tool) => tool.name === 'submit_project')).toBe(false);
    expect(tools.find((tool) => tool.name === 'save_skill_diagnostic')?.annotations).toMatchObject({
      readOnlyHint: false,
      destructiveHint: true,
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
  for (const { name, title, description } of prompts) {
    expect(`${title} ${description}`, name).not.toMatch(/[:—–]/);
    const result = await client.getPrompt({
      name,
      arguments: ['teach_me', 'quiz_me', 'build_course'].includes(name) ? { topic: 'gravity' } : {},
    });
    const content = result.messages[0]?.content;
    if (content?.type !== 'text') throw new Error('Expected prompt text');
    expect(content.text, name).not.toMatch(/[:—–]/);
    if (!connected) {
      expect(content.text, name).not.toMatch(
        /get_study_progress|read_tutoring_memory|read_skill_map|save_private_lesson/,
      );
    }
  }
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
  expect(notesPrompt.messages[0]?.content).toMatchObject({
    text: expect.stringContaining(
      connected
        ? 'Use save_private_lesson only if I agree'
        : 'Deck progress is saved only if your app keeps the session cookie',
    ),
  });
  for (const [name, action] of [
    ['teach_me', 'Adapt to my answers'],
    ['quiz_me', 'Wait for my answer'],
    ['build_course', 'read_course_authoring_guide'],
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
        ? 'read_course_authoring_guide'
        : connected
          ? 'read_tutoring_memory'
          : 'Deck progress is saved only if your app keeps the session cookie',
    ]) {
      expect(message.text).toContain(part);
    }
    if (name !== 'build_course') {
      expect(message.text.includes('read_skill_map')).toBe(connected);
      expect(message.text).toContain('one question at a time');
    }
    expect(message.text).not.toMatch(/[:—]/);
  }
  const resume = await client.getPrompt({ name: 'resume_studying' });
  expect(resume.messages[0]?.content).toMatchObject({
    text: expect.stringMatching(
      connected
        ? /^Call get_study_progress.*get_course_progress.*read_skill_map.*Offer due reviews first.*resume unfinished work/
        : /^Call sign_up.*check my progress.*Offer due reviews first.*resume unfinished work/,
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

test('a failed optional guest review read still allows onboarding and browsing', async () => {
  const origin = 'https://academy.example';
  let reads = 0;
  const server = createPublicLessonsMcp(() => fixture, {
    origin,
    guestReviews: async () => {
      reads++;
      throw new Error('Review storage unavailable');
    },
  });
  const client = await openClient(`${origin}/api/mcp`, async (input, init) =>
    server.fetch(new Request(input, init)),
  );
  try {
    for (const name of ['get_started', 'list_courses']) {
      const result = await client.callTool({ name, arguments: {} });
      expect(result.isError).not.toBe(true);
      expect(result.structuredContent).toHaveProperty(
        name === 'get_started' ? 'script' : 'courses',
      );
    }
    expect(reads).toBe(2);
  } finally {
    await client.close();
  }
});
