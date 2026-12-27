import { afterAll, beforeEach, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { pinFilteredDiscovery } from './filtered-discovery.fixture.js';
import { connect, removeTestConnections } from './study-client.js';

beforeEach(pinFilteredDiscovery);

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
    expect(instructions).toContain('explain how X works');
    expect(instructions).toContain('answer immediately without tools, a diagnostic or a quiz');
    expect(instructions).toContain('call get_started immediately');
    expect(instructions).not.toMatch(/[:—–]/);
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
    expect(tools.some((tool) => tool.name === 'submit_project')).toBe(false);
    expect(tools.find((tool) => tool.name === 'save_skill_diagnostic')?.annotations).toMatchObject({
      destructiveHint: true,
    });
    const started = await client.callTool({ name: 'get_started', arguments: {} });
    expect(started.isError).not.toBe(true);
    const script = (started.structuredContent as { script?: string } | undefined)?.script ?? '';
    for (const copy of [instructions, script]) {
      expect(copy).toContain('one-off questions');
      expect(copy).toContain('ask one short question before quizzing');
      expect(copy).toContain('MuJoCo or backpropagation, go straight to the diagnostic');
      expect(copy).toContain(
        'I’ll ask a few quick questions, one at a time, to see what you already know." Then ask a Level 1 conceptual question',
      );
      expect(copy).toContain('Ramp from easy to hard');
      expect(copy).toContain('“show progress”');
      expect(copy).toContain('“harder” and “easier”');
      expect(copy).toContain('“just tell me” gives the answer for this question only');
    }
    expect(script).toContain('list_courses');
    expect(script).toContain('get_study_progress');
    expect(script).toContain('skip the starter menu');
    expect(script).toContain('Start quick Socratic tutoring');
    expect(script).toContain('call get_study_progress first');
    expect(script).toContain('read_course_authoring_guide');
    expect(script).not.toMatch(/[:—–]/);
    const studyProgress = tools.find((tool) => tool.name === 'get_study_progress');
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
