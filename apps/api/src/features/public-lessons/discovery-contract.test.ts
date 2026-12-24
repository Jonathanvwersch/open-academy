import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { expect, test, vi } from 'vitest';
import { publicToolNames, studyToolNames } from '../../../tests/mcp/tool-names.fixture.js';
import { toolSelectionEvals } from '../../../tests/mcp/tool-selection-evals.fixture.js';
import { createApp } from '../../app.js';
import type { Database } from '../../db/client.js';
import * as authorization from './authorization.js';

async function discover(
  access: 'public' | 'guest' | 'signed-in',
  mode: 'legacy' | { pin: '2026-07-28' } = 'legacy',
) {
  const study = access !== 'public';
  const path = study ? '/api/mcp/study' : '/api/mcp';
  const app = createApp({ db: {} as Database, demo: { ttlHours: 24 }, tutorProvider: null });
  // Only the identity lookup needs PostgreSQL. Let the route assemble the whole registry.
  const identity = vi.spyOn(authorization, 'studyIdentity').mockResolvedValue({
    id: 'learner',
    timeZone: 'UTC',
    author: access === 'signed-in',
    grant: 'grant',
    clientName: 'discovery-test',
    publishedCourseIds: [],
  });
  const client = new Client(
    { name: 'discovery-test', version: '1.0' },
    { versionNegotiation: { mode } },
  );
  try {
    await client.connect(
      new StreamableHTTPClientTransport(new URL(path, 'http://localhost'), {
        fetch: async (input, init) => app.fetch(new Request(input, init)),
      }),
    );
    const list = await client.listTools();
    return { list, instructions: client.getInstructions() ?? '' };
  } finally {
    identity.mockRestore();
    await client.close();
  }
}

const coreTools = new Set([
  'current_lesson',
  'get_started',
  'next_activity',
  'read_skill_map',
  'save_skill_diagnostic',
  'study_progress',
  'submit_answer',
  'tutoring_memory',
  'update_skill_evidence',
]);

const widgets = new Map([
  ['start_lesson_quiz', 'ui://open-academy/quiz.html'],
  ['next_activity', 'ui://open-academy/review.html'],
  ['study_progress', 'ui://open-academy/progress.html'],
]);

function checkDiscovery(
  { list, instructions }: Awaited<ReturnType<typeof discover>>,
  names: readonly string[],
  study: boolean,
) {
  expect(Buffer.byteLength(instructions)).toBeLessThanOrEqual(study ? 6_000 : 2_500);
  expect(instructions).toContain('Start quick Socratic tutoring');
  expect(instructions).not.toMatch(/[:—–]/);
  expect(list.tools.map(({ name }) => name).sort()).toEqual(names);
  for (const { name, title, description, annotations, _meta } of list.tools) {
    expect(description?.trim(), name).toBeTruthy();
    expect(`${title} ${description}`, name).not.toMatch(/[:—–]/);
    expect(_meta?.['anthropic/alwaysLoad'], name).toBe(coreTools.has(name) ? true : undefined);
    if (annotations?.readOnlyHint) {
      expect(annotations, name).toMatchObject({
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      });
    }
    expect(_meta?.securitySchemes, name).toEqual(
      study ? [{ type: 'oauth2', scopes: ['study'] }] : [{ type: 'noauth' }],
    );
    const uri = widgets.get(name);
    expect(_meta?.ui, name).toEqual(uri ? { resourceUri: uri } : undefined);
    expect(_meta?.['ui/resourceUri'], name).toBe(uri);
  }
  // UTF-8 bytes of the compact tools/list result (excluding JSON-RPC framing),
  // the tools array alone for comparison with audit dumps, and the raw instructions.
  return {
    result: Buffer.byteLength(JSON.stringify(list)),
    tools: Buffer.byteLength(JSON.stringify(list.tools)),
    instructions: Buffer.byteLength(instructions),
  };
}

test.each(['legacy', { pin: '2026-07-28' }] as const)(
  '/api/mcp keeps all seven public tools and hints only get_started (%j)',
  async (mode) => {
    expect(checkDiscovery(await discover('public', mode), publicToolNames, false)).toEqual({
      result: mode === 'legacy' ? 10_810 : 10_955,
      tools: 10_800,
      instructions: 2_269,
    });
  },
);

test.each(['legacy', { pin: '2026-07-28' }] as const)(
  '/api/mcp/study preserves all 65 tools, OAuth and widgets with nine preload hints (%j)',
  async (mode) => {
    const guest = await discover('guest', mode);
    const account = await discover('signed-in', mode);
    expect(account).toEqual(guest);
    expect(checkDiscovery(guest, studyToolNames, true)).toEqual({
      result: mode === 'legacy' ? 104_720 : 104_865,
      tools: 104_710,
      instructions: 5_826,
    });
  },
);

test('study discovery flags conditional writes and irreversible actions', async () => {
  const { list } = await discover('signed-in');
  const tools = new Map(list.tools.map((tool) => [tool.name, tool]));
  for (const name of [
    'study_progress',
    'course_progress',
    'course_readiness',
    'current_lesson',
    'timed_quiz_status',
    'start_course',
    'finish_timed_quiz',
  ]) {
    expect(tools.get(name)?.annotations, name).toEqual({
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: false,
    });
  }
  // A delayed retry can replace another point’s question or start a new session after closure.
  for (const name of ['practice_lesson_step', 'start_quiz_followups']) {
    expect(tools.get(name)?.annotations, name).toEqual({
      readOnlyHint: false,
      destructiveHint: name === 'practice_lesson_step',
      idempotentHint: false,
      openWorldHint: false,
    });
  }
  for (const name of ['placement_question', 'publish_course', 'read_paper', 'read_paper_page']) {
    expect(tools.get(name)?.annotations, name).toEqual({
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: name === 'read_paper_page',
    });
  }
  for (const name of ['delete_draft', 'submit_course_to_catalog']) {
    expect(tools.get(name)?.annotations, name).toEqual({
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: true,
    });
  }
  for (const name of ['start_timed_quiz', 'retake_timed_quiz']) {
    expect(tools.get(name)?.description, name).toContain('confirmed');
    expect(tools.get(name)?.description, name).toContain('explicitly says they are ready');
  }
  expect(tools.get('update_skill_evidence')?.description).toContain('at that level or higher');
  expect(tools.get('finish_timed_quiz')?.description).toContain(
    'Before expiry, unanswered questions block finishing',
  );
});

test('offline routing cases reference only tools in the study registry', async () => {
  const { list } = await discover('signed-in');
  const names = new Set(list.tools.map(({ name }) => name));
  const ids = new Set<string>();
  expect(toolSelectionEvals.length).toBeGreaterThan(0);
  for (const { id, prompt, expectedTools, forbiddenTools = [], note } of toolSelectionEvals) {
    expect(id.trim()).toBeTruthy();
    expect(ids.has(id), id).toBe(false);
    ids.add(id);
    expect(prompt.trim(), id).toBeTruthy();
    expect(note.trim(), id).toBeTruthy();
    const references = [...expectedTools, ...forbiddenTools];
    expect(new Set(references).size, id).toBe(references.length);
    for (const name of references) expect(names, id).toContain(name);
  }
});
