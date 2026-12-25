import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import type { EngineLearner } from '@open-academy/engine';
import { expect, test } from 'vitest';
import { loadContent } from '../../content/load.js';
import { createPublicLessonsMcp } from './mcp.js';
import type { StudyAccess } from './study-activity.js';
import { presentStudyProgress } from './study-progress-view.js';

const fixture = loadContent('tests/fixtures/content');
const ok = (body: unknown) => ({ status: 200 as const, body });

test('skills view returns an empty map and a start next step when nothing is saved', async () => {
  const learner = {
    readSkillMap: async () =>
      ok({
        kind: 'empty',
        topic: 'No skill map yet',
        map: '',
        skills: [],
        teachFirst: [],
        startingKnowledge: 'No skill map is saved yet.',
        guidance:
          'No skill map is saved yet. Ask what the learner wants to study, then start a skill diagnostic or pick a course.',
      }),
  } as unknown as EngineLearner;
  const presented = await presentStudyProgress(learner, 'skills');
  expect(presented.status).toBe(200);
  expect(presented.body).toMatchObject({
    kind: 'empty',
    skills: [],
    nextStep:
      'No skill map yet. Ask what the learner wants to study. Build a private lesson on any topic with save_private_lesson, call list_courses, or start a skill diagnostic.',
  });
  expect(String((presented.body as { nextStep: string }).nextStep)).not.toMatch(/[:—–]/);

  const client = await openSkillsClient(learner, 'skills-empty-test');
  try {
    const result = await client.callTool({
      name: 'get_study_progress',
      arguments: { view: 'skills' },
    });
    expect(result.isError).not.toBe(true);
    const skills = await data(client, 'get_study_progress', { view: 'skills' });
    expect(skills).toMatchObject({
      kind: 'empty',
      skills: [],
      nextStep:
        'No skill map yet. Ask what the learner wants to study. Build a private lesson on any topic with save_private_lesson, call list_courses, or start a skill diagnostic.',
    });
    expect(skills.nextStep).not.toContain('Practice the weakest skill on this map.');
  } finally {
    await client.close();
  }
});

test('skills view returns the latest standalone diagnostic when no course is active', async () => {
  const diagnostic = {
    kind: 'diagnostic',
    diagnosticId: '11111111-1111-4111-8111-111111111111',
    topic: 'Vectors',
    complete: true,
    phase: 'teaching',
    map: 'Topic: Vectors',
    skills: [
      {
        id: 'edge',
        label: 'Edge cases',
        level: 0,
        labelText: 'unaware',
        teachingMode: 'explain',
        teachingGuidance: 'Explain first: give a worked example, then practice.',
      },
    ],
    teachFirst: [{ id: 'edge', label: 'Edge cases', level: 0 }],
    startingKnowledge: 'Edge cases (0/5)',
    guidance: 'Show this map.',
  };
  const learner = {
    readSkillMap: async () => ok(diagnostic),
  } as unknown as EngineLearner;
  const presented = await presentStudyProgress(learner, 'skills');
  expect(presented.status).toBe(200);
  expect(presented.body).toMatchObject({
    kind: 'diagnostic',
    diagnosticId: diagnostic.diagnosticId,
    topic: 'Vectors',
    nextStep: 'Practice the weakest skill on this map.',
  });

  const client = await openSkillsClient(learner, 'skills-diagnostic-test');
  try {
    const skills = await data(client, 'get_study_progress', { view: 'skills' });
    expect(skills).toMatchObject({
      kind: 'diagnostic',
      diagnosticId: diagnostic.diagnosticId,
      topic: 'Vectors',
      nextStep: 'Practice the weakest skill on this map.',
    });
    expect(skills.guidance).toContain('update_skill_evidence');
  } finally {
    await client.close();
  }
});

async function openSkillsClient(learner: EngineLearner, name: string) {
  const access = {
    learner: () => learner,
    activeQuiz: async () => undefined,
    readPaperPage: async () => {
      throw new Error('unused');
    },
  } satisfies StudyAccess;
  const server = createPublicLessonsMcp(() => fixture, {
    origin: 'https://academy.example',
    study: access,
  });
  const client = new Client({ name, version: '1.0' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL('https://academy.example/api/mcp/study'), {
      fetch: (input, init) => server.fetch(new Request(input, init)),
    }),
  );
  return client;
}

type Payload = {
  nextStep: string;
  kind?: string;
  diagnosticId?: string;
  topic?: string;
  skills?: Array<Record<string, unknown>>;
  guidance?: string;
};

async function data(client: Client, name: string, args: Record<string, unknown> = {}) {
  const result = await client.callTool({ name, arguments: args });
  expect(result.isError).not.toBe(true);
  const structured = result.structuredContent as { data?: Payload } | undefined;
  if (structured?.data) return structured.data;
  return JSON.parse((result.content as { text: string }[])[0]?.text ?? '{}') as Payload;
}
