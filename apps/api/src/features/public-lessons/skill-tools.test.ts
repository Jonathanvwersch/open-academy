import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import type { EngineLearner } from '@open-academy/engine';
import { expect, test } from 'vitest';
import { loadContent } from '../../content/load.js';
import { createPublicLessonsMcp } from './mcp.js';
import type { StudyAccess } from './study-activity.js';

const fixture = loadContent('tests/fixtures/content');
const engineMap = {
  kind: 'diagnostic',
  complete: true,
  diagnosticId: '11111111-1111-4111-8111-111111111111',
  topic: 'C++ concurrency',
  map: 'Topic: C++ concurrency',
  teachFirst: [{ id: 'locks', label: 'Locks', level: 1 }],
  skills: [
    {
      id: 'locks',
      label: 'Locks',
      level: 1,
      teachingMode: 'explain',
      teachingGuidance: 'Explain first: give a worked example, then practice.',
    },
  ],
  guidance:
    'Show this map, then ask whether the learner wants a full course or to learn the weakest sub-skills here. Follow each skill’s teachingMode: explain is a worked example then practice.',
};

test('save_skill_diagnostic returns practice-first guidance and asks for update_skill_evidence', async () => {
  const learner = {
    saveSkillDiagnostic: async () => ({ status: 200 as const, body: engineMap }),
    updateSkillEvidence: async () => ({ status: 200 as const, body: engineMap }),
    readSkillMap: async () => ({ status: 200 as const, body: engineMap }),
  } as unknown as EngineLearner;
  const server = createPublicLessonsMcp(() => fixture, {
    origin: 'https://academy.example',
    study: {
      learner: () => learner,
      activeQuiz: async () => undefined,
      readPaperPage: async () => {
        throw new Error('unused');
      },
    } satisfies StudyAccess,
  });
  const client = new Client({ name: 'skill-tools-test', version: '1.0' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL('https://academy.example/api/mcp/study'), {
      fetch: (input, init) => server.fetch(new Request(input, init)),
    }),
  );
  try {
    const tools = (await client.listTools()).tools;
    const diagnostic =
      tools.find((tool) => tool.name === 'save_skill_diagnostic')?.description ?? '';
    const evidence = tools.find((tool) => tool.name === 'update_skill_evidence')?.description ?? '';
    expect(diagnostic).toContain('first practice question');
    expect(diagnostic).toContain('update_skill_evidence');
    expect(evidence).toContain('mastery levels and spaced-review schedule');
    expect(evidence).toContain(
      'Chat practice updates their saved skill map only when you call this tool',
    );
    expect(diagnostic).toContain('place starting mastery');
    expect(diagnostic).not.toContain('every diagnostic answer so far');
    expect(evidence).not.toContain('after every learner practice or review answer');
    expect(`${diagnostic} ${evidence}`).not.toMatch(/[:—–]/);
    expect(tools.find((tool) => tool.name === 'update_skill_evidence')?.annotations).toEqual({
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: false,
    });
    expect(tools.find((tool) => tool.name === 'save_skill_diagnostic')?.annotations).toMatchObject({
      readOnlyHint: false,
      destructiveHint: false,
    });

    const missingTopic = await client.callTool({ name: 'save_skill_diagnostic', arguments: {} });
    expect(missingTopic.isError).toBe(true);
    const missingText = (missingTopic.content as { text: string }[])[0]?.text ?? '';
    expect(missingText).toContain('topic is required');
    expect(missingText).not.toContain('Each answer needs help');
    expect(missingText.length).toBeLessThan(280);

    const saved = await data(client, 'save_skill_diagnostic', {
      topic: 'C++ concurrency',
      skills: [
        { id: 'locks', label: 'Locks' },
        { id: 'threads', label: 'Threads' },
        { id: 'atomics', label: 'Atomics' },
        { id: 'races', label: 'Races' },
      ],
      probes: [
        { skillIds: ['locks'], demonstrates: 1, result: 'unknown', help: 'none' },
        { skillIds: ['threads'], demonstrates: 2, result: 'incorrect', help: 'none' },
        { skillIds: ['atomics'], demonstrates: 2, result: 'incorrect', help: 'none' },
      ],
      complete: true,
    });
    expect(saved.guidance).toContain('first practice question');
    expect(saved.guidance).toContain('update_skill_evidence');
    expect(saved.guidance).not.toContain('ask whether the learner wants a full course');
    expect(saved.skills[0]).toMatchObject({
      teachingMode: 'socratic',
      teachingGuidance: expect.stringContaining('worked example'),
    });
    expect(saved.guidance).not.toMatch(/[:—–]/);

    const practiced = await data(client, 'update_skill_evidence', {
      diagnosticId: '11111111-1111-4111-8111-111111111111',
      probes: [{ skillIds: ['locks'], demonstrates: 2, result: 'correct', help: 'none' }],
    });
    expect(practiced.guidance).toContain('Briefly acknowledge the answer');
    expect(practiced.guidance).toContain('next practice question');
    expect(practiced.guidance).toContain('update_skill_evidence');
    expect(practiced.guidance).toContain('Do not pause for another menu');
    expect(practiced.guidance).not.toContain('first practice question');
    expect(practiced.guidance).not.toMatch(/[:—–]/);
  } finally {
    await client.close();
  }
});

test('update_skill_evidence tells the tutor same-day practice is banked', async () => {
  const bankedMap = {
    ...engineMap,
    changes: [],
    teachFirst: [{ id: 'threads', label: 'Threads', level: 1 }],
    skills: [
      { ...engineMap.skills[0], pendingLevel: 3 },
      { ...engineMap.skills[0], id: 'threads', label: 'Threads' },
    ],
  };
  const learner = {
    saveSkillDiagnostic: async () => ({ status: 200 as const, body: engineMap }),
    updateSkillEvidence: async () => ({ status: 200 as const, body: bankedMap }),
    readSkillMap: async () => ({ status: 200 as const, body: engineMap }),
  } as unknown as EngineLearner;
  const server = createPublicLessonsMcp(() => fixture, {
    origin: 'https://academy.example',
    study: {
      learner: () => learner,
      activeQuiz: async () => undefined,
      readPaperPage: async () => {
        throw new Error('unused');
      },
    } satisfies StudyAccess,
  });
  const client = new Client({ name: 'skill-tools-banked-test', version: '1.0' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL('https://academy.example/api/mcp/study'), {
      fetch: (input, init) => server.fetch(new Request(input, init)),
    }),
  );
  try {
    const practiced = await data(client, 'update_skill_evidence', {
      diagnosticId: '11111111-1111-4111-8111-111111111111',
      probes: [{ skillIds: ['locks'], demonstrates: 3, result: 'correct', help: 'none' }],
    });
    expect(practiced.skills[0]).toMatchObject({ pendingLevel: 3, level: 1 });
    expect(practiced.guidance).toContain('progress is banked');
    expect(practiced.guidance).toContain('top teachFirst skill');
    expect(practiced.guidance).not.toMatch(/[:—–]/);
  } finally {
    await client.close();
  }
});

async function data(client: Client, name: string, args: Record<string, unknown>) {
  const result = await client.callTool({ name, arguments: args });
  expect(result.isError).not.toBe(true);
  const structured = result.structuredContent as { data?: typeof engineMap } | undefined;
  if (structured?.data) return structured.data;
  return JSON.parse((result.content as { text: string }[])[0]?.text ?? '{}') as typeof engineMap;
}
