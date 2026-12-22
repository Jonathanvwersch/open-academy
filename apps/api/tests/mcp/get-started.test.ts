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
    const instructions = client.getInstructions() ?? '';
    const later = instructions.indexOf('Answer a specific question directly');
    expect(later).toBeGreaterThan(0);
    expect(
      instructions.startsWith(
        'Call get_started or the appropriate Open Academy study tool immediately',
      ),
    ).toBe(true);
    expect(instructions.slice(0, later)).toContain(
      'mentions Open Academy without a specific request',
    );
    expect(instructions.slice(0, later)).toContain('call get_started immediately');
    expect(instructions.slice(0, later)).toContain('Do not recite tool names or wait.');
    expect(instructions.slice(0, later)).not.toMatch(/[:—–]/);
    const { tools } = await client.listTools();
    const startedTool = tools.find((tool) => tool.name === 'get_started');
    expect(startedTool?.description).toContain('make flashcards');
    expect(startedTool?.description).toContain('explain this codebase');
    expect(startedTool?.description).toContain('turn these notes into a lesson');
    expect(startedTool?.description).toContain('turn this video into a lesson');
    expect(startedTool?.description).not.toMatch(/[:—–]/);
    expect(startedTool?.annotations).toMatchObject({
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    });
    expect(tools.find((tool) => tool.name === 'update_skill_evidence')?.annotations).toEqual({
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: false,
    });
    expect(tools.find((tool) => tool.name === 'replan_session')?.annotations).toMatchObject({
      destructiveHint: true,
    });
    expect(tools.find((tool) => tool.name === 'explain_lesson_problem')?.annotations).toMatchObject(
      {
        destructiveHint: true,
      },
    );
    expect(tools.find((tool) => tool.name === 'submit_project')?.annotations).toMatchObject({
      destructiveHint: true,
    });
    expect(tools.find((tool) => tool.name === 'save_skill_diagnostic')?.annotations).toMatchObject({
      destructiveHint: false,
    });
    const started = await client.callTool({ name: 'get_started', arguments: {} });
    expect(started.isError).not.toBe(true);
    const script = (started.structuredContent as { script?: string } | undefined)?.script ?? '';
    expect(script).toContain('list_courses');
    expect(script).toContain('study_progress');
    expect(script).toContain('skip the starter menu');
    expect(script).toContain(
      'An obvious first step is to build a private lesson or series on any topic',
    );
    expect(script).toContain('Call study_progress right away');
    expect(script).toContain('academy://guides/build-a-course');
    const studyProgress = tools.find((tool) => tool.name === 'study_progress');
    expect(studyProgress?.description).toContain('returning learner starts a study chat');
    expect(studyProgress?.description).toContain('pick up where they left off');
    expect(studyProgress?.description).toContain('saved private lessons or drafts');
    expect(studyProgress?.description).not.toMatch(/[:—–]/);
    const { prompts } = await client.listPrompts();
    expect(prompts.map(({ name }) => name)).toEqual([
      'get_started',
      'teach_me',
      'quiz_me',
      'build_course',
      'explain_codebase',
      'lesson_from_notes',
      'resume_studying',
    ]);
    const prompt = await client.getPrompt({ name: 'get_started' });
    expect(prompt.messages[0]?.content).toMatchObject({
      text: expect.stringContaining('Call the get_started tool'),
    });
  } finally {
    await client.close();
  }
});
