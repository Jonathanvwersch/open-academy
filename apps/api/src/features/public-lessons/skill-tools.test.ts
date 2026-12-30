import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import type { EngineLearner } from '@open-academy/engine';
import {
  saveSkillDiagnostic,
  updateSkillEvidence,
} from '@open-academy/engine/internal/skills/commands';
import { memoryStore } from '@open-academy/engine/internal/store/memory-store';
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
  map: 'Topic · C++ concurrency',
  startingKnowledge: 'Locks',
  teachFirst: [{ id: 'locks', label: 'Locks', level: 1 }],
  skills: [
    {
      id: 'locks',
      label: 'Locks',
      level: 1,
      labelText: 'heard of it',
      teachingMode: 'explain',
      teachingGuidance: 'Explain first. Give a worked example, then practice.',
    },
  ],
  guidance: 'Follow the skill teaching mode.',
};

test.each(['unknown', 'incorrect'])(
  'end diagnosis after %s and probe more narrowly in practice',
  async (result) => {
    const store = memoryStore();
    const now = new Date();
    let id: string | undefined;
    const learner = {
      saveSkillDiagnostic: async ({ body }: { body: unknown }) => {
        const map = await saveSkillDiagnostic(store, 'learner', now, body);
        id = map.diagnosticId;
        return { status: 200, body: { ...map, diagnosticId: engineMap.diagnosticId } };
      },
      updateSkillEvidence: async ({ body }: { body: object }) => ({
        status: 200,
        body: await updateSkillEvidence(store, 'learner', now, { ...body, diagnosticId: id }),
      }),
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
      const evidence =
        tools.find((tool) => tool.name === 'update_skill_evidence')?.description ?? '';
      expect(diagnostic).toContain('stop the diagnostic');
      expect(diagnostic).toContain('Level 1 conceptual question without API jargon');
      expect(evidence).toContain('2 to 3 failed attempts');
      expect(evidence).toContain('an edge case and a clear teach-back');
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
      expect(
        tools.find((tool) => tool.name === 'save_skill_diagnostic')?.annotations,
      ).toMatchObject({
        readOnlyHint: false,
        destructiveHint: true,
      });

      const missingTopic = await client.callTool({ name: 'save_skill_diagnostic', arguments: {} });
      expect(missingTopic.isError).toBe(true);
      const missingText = (missingTopic.content as { text: string }[])[0]?.text ?? '';
      expect(missingText).toContain('topic is required');
      expect(missingText).toContain('save_skill_diagnostic {');
      expect(missingText).not.toMatch(/validation error|Invalid arguments|[:—]/);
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
        probes: [{ skillIds: ['locks'], demonstrates: 1, result, help: 'none' }],
      });
      expect(saved).toMatchObject({ complete: true, phase: 'teaching', questionsAsked: 1 });
      expect(saved.guidance).toContain('choose another starting skill');
      expect(saved.guidance).toContain('update_skill_evidence');
      expect(saved.guidance).not.toContain('ask whether the learner wants a full course');
      expect(saved.skills[0]).toMatchObject({
        teachingMode: 'explain',
        teachingGuidance: expect.stringContaining('a few sentences'),
      });
      expect(saved.guidance).not.toMatch(/[:—–]/);

      const miss = { skillIds: ['threads'], demonstrates: 2, result, help: 'none' };
      for (const probes of [[miss], [miss, miss]]) {
        const practiced = await data(client, 'update_skill_evidence', {
          diagnosticId: saved.diagnosticId,
          probes,
        });
        expect(practiced.guidance).toContain('a narrower question that exposes the contradiction');
        expect(practiced.guidance).toContain('retest from a different angle');
        expect(practiced.guidance).not.toContain('worked example');
        expect(practiced.guidance).not.toMatch(/[:—–]|next practice question/);
        expect(practiced.teachFirst[0]?.id).toBe('threads');
        expect(practiced.skills[1]?.teachingMode).toBe('explain');
      }
    } finally {
      await client.close();
    }
  },
);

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
