import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { AjvJsonSchemaValidator } from '@modelcontextprotocol/client/validators/ajv';
import type { EngineLearner } from '@open-academy/engine';
import { beforeEach, expect, test, vi } from 'vitest';
import { pinFilteredDiscovery } from '../../../tests/mcp/filtered-discovery.fixture.js';
import {
  guestToolNames,
  publicToolNames,
  signedInToolNames,
  studyToolNames,
} from '../../../tests/mcp/tool-names.fixture.js';
import { toolSelectionEvals } from '../../../tests/mcp/tool-selection-evals.fixture.js';
import { createApp } from '../../app.js';
import { env, envSchema } from '../../config.js';
import type { Database } from '../../db/client.js';
import * as authorization from './authorization.js';
import { createPublicLessonsMcp } from './mcp.js';

beforeEach(pinFilteredDiscovery);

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

async function unfiltered(access: 'guest' | 'signed-in', mode?: Parameters<typeof discover>[1]) {
  const previous = env.ACADEMY_MCP_FILTERED_DISCOVERY;
  try {
    env.ACADEMY_MCP_FILTERED_DISCOVERY = envSchema.shape.ACADEMY_MCP_FILTERED_DISCOVERY.parse('0');
    return await discover(access, mode);
  } finally {
    env.ACADEMY_MCP_FILTERED_DISCOVERY = previous;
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

// Keep the expected effects independent of the annotations used at registration.
const reads = new Set([
  ...publicToolNames.filter((name) => name !== 'send_feedback'),
  'review_lesson_quiz',
  'review_timed_quiz',
  'read_project',
  'read_skill_map',
  'tutoring_memory',
  'published_course_outline',
  'list_drafts',
  'open_draft',
  'course_extension_context',
  'preview_course',
  'export_course',
]);
const writes = new Set(['send_feedback', 'get_practice_hint', 'start_quiz_followups']);
const repeatableWrites = new Set([
  'hold_lesson_answer',
  'placement_question',
  'read_paper',
  'publish_course',
  'read_paper_page',
]);
const repeatableUpdates = new Set([
  'choose_active_course',
  'course_progress',
  'update_study_settings',
  'set_course_enrollment',
  'course_readiness',
  'study_progress',
  'current_lesson',
  'start_lesson_quiz',
  'start_timed_quiz',
  'timed_quiz_status',
  'finish_timed_quiz',
  'retake_timed_quiz',
  'set_quiz_time',
  'end_session',
  'start_course',
  'save_paper_notes',
  'enroll_published_course',
  'extend_course',
  'submit_course_to_catalog',
  'delete_draft',
]);

function expectedAnnotations(name: string) {
  const readOnlyHint = reads.has(name);
  return {
    readOnlyHint,
    destructiveHint: !readOnlyHint && !writes.has(name) && !repeatableWrites.has(name),
    idempotentHint: readOnlyHint || repeatableWrites.has(name) || repeatableUpdates.has(name),
    openWorldHint: ['read_paper_page', 'submit_course_to_catalog', 'delete_draft'].includes(name),
  };
}

function checkDataSchema(schema: unknown, name: string) {
  expect(schema, name).toBeTypeOf('object');
  const shape = schema as {
    type?: string;
    properties?: object;
    items?: unknown;
    anyOf?: unknown[];
  };
  if (shape.anyOf) {
    expect(shape.anyOf.length, name).toBeGreaterThan(0);
    for (const variant of shape.anyOf) checkDataSchema(variant, name);
  } else if (shape.type === 'array') {
    checkDataSchema(shape.items, name);
  } else {
    expect(shape.type, name).toBe('object');
    expect(Object.keys(shape.properties ?? {}).length, name).toBeGreaterThan(0);
  }
}

function checkDiscovery(
  { list, instructions }: Awaited<ReturnType<typeof discover>>,
  names: readonly string[],
  study: boolean,
) {
  expect(Buffer.byteLength(instructions)).toBeLessThanOrEqual(study ? 6_000 : 2_500);
  expect(instructions).toContain('Start quick Socratic tutoring');
  expect(instructions).not.toMatch(/[:—–]/);
  expect(list.tools.map(({ name }) => name).sort()).toEqual(names);
  expect(list.tools).toHaveLength(names.length);
  expect(list.tools.filter((tool) => tool._meta?.['anthropic/alwaysLoad'])).toHaveLength(
    study ? 9 : 1,
  );
  let envelopes = 0;
  for (const { name, title, description, annotations, _meta, outputSchema } of list.tools) {
    expect(annotations, name).toEqual(expectedAnnotations(name));
    expect(outputSchema, name).toMatchObject({ type: 'object', properties: expect.any(Object) });
    const properties = outputSchema?.properties as Record<string, unknown>;
    expect(Object.keys(properties).length, name).toBeGreaterThan(0);
    if ('data' in properties) {
      envelopes++;
      expect(outputSchema?.required, name).toContain('data');
      checkDataSchema(properties.data, name);
    }
    const descriptions = JSON.stringify(outputSchema).matchAll(/"description":"([^"]*)"/g);
    for (const [, copy] of descriptions) expect(copy, name).not.toMatch(/[:—–]/);
    expect(description?.trim(), name).toBeTruthy();
    expect(`${title} ${description}`, name).not.toMatch(/[:—–]/);
    expect(_meta?.['anthropic/alwaysLoad'], name).toBe(coreTools.has(name) ? true : undefined);
    expect(_meta?.securitySchemes, name).toEqual(
      study ? [{ type: 'oauth2', scopes: ['study'] }] : [{ type: 'noauth' }],
    );
    const uri = widgets.get(name);
    expect(_meta?.ui, name).toEqual(uri ? { resourceUri: uri } : undefined);
    expect(_meta?.['ui/resourceUri'], name).toBe(uri);
  }
  expect(envelopes).toBe(names.length - publicToolNames.length);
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
  '/api/mcp/study filters SDK descriptors and supports full rollback (%j)',
  async (mode) => {
    const full = await unfiltered('guest', mode);
    expect(await unfiltered('signed-in', mode)).toEqual(full);
    expect(full.list.tools).toHaveLength(65);
    expect(checkDiscovery(full, studyToolNames, true)).toEqual({
      result: mode === 'legacy' ? 322_796 : 322_941,
      tools: 322_786,
      instructions: 5_988,
    });
    for (const [access, names, count, bytes] of [
      ['guest', guestToolNames, 53, 289_740],
      ['signed-in', signedInToolNames, 56, 296_458],
    ] as const) {
      const filtered = await discover(access, mode);
      expect(filtered.list.tools).toHaveLength(count);
      const visible = new Set<string>(names);
      expect(filtered.list.tools).toStrictEqual(
        full.list.tools.filter(({ name }) => visible.has(name)),
      );
      expect(checkDiscovery(filtered, names, true)).toEqual({
        result: bytes + (mode === 'legacy' ? 10 : 155),
        tools: bytes,
        instructions: 5_988,
      });
    }
  },
);

test('study filtering defaults on and accepts only the documented switch values', () => {
  const flag = envSchema.shape.ACADEMY_MCP_FILTERED_DISCOVERY;
  expect(flag.parse(undefined)).toBe(true);
  expect(flag.parse('1')).toBe(true);
  expect(flag.parse('0')).toBe(false);
  expect(flag.safeParse('false').success).toBe(false);
});

test('the SDK validates hidden tool inputs and rejects malformed learner output', async () => {
  const saveSettings = vi.fn(async () => ({ status: 200, body: { unrelated: true } }));
  const server = createPublicLessonsMcp(
    async () => {
      throw new Error('Unexpected library lookup');
    },
    {
      study: {
        learner: () => ({ saveSettings }) as unknown as EngineLearner,
        activeQuiz: async () => undefined,
        readPaperPage: async () => {
          throw new Error('Unexpected paper lookup');
        },
      },
    },
  );
  const client = new Client({ name: 'validation-test', version: '1.0' });
  try {
    await client.connect(
      new StreamableHTTPClientTransport(new URL('http://localhost/api/mcp/study'), {
        fetch: (input, init) => server.fetch(new Request(input, init)),
      }),
    );
    const name = 'set_quiz_time';
    expect((await client.listTools()).tools.some((tool) => tool.name === name)).toBe(false);
    const call = (multiplier: number) => client.callTool({ name, arguments: { multiplier } });
    expect(await call(6)).toMatchObject({
      isError: true,
      content: [{ text: expect.stringContaining('Invalid arguments for tool set_quiz_time') }],
    });
    expect(saveSettings).not.toHaveBeenCalled();
    expect(await call(2)).toMatchObject({
      isError: true,
      content: [
        { text: expect.stringContaining('Invalid structured content for tool set_quiz_time') },
      ],
    });
    expect(saveSettings).toHaveBeenCalledOnce();
  } finally {
    await client.close();
  }
});

test.each(['guest', 'signed-in'] as const)(
  '%s study instructions and tool descriptions reference only visible tools',
  async (access) => {
    const { list, instructions } = await discover(access);
    const visible = new Set<string>(access === 'guest' ? guestToolNames : signedInToolNames);
    const hidden = studyToolNames.filter((name) => !visible.has(name));
    const references = new RegExp(`\\b(${hidden.join('|')})\\b`);
    expect(instructions).not.toMatch(references);
    for (const tool of list.tools) {
      expect(JSON.stringify(tool), tool.name).not.toMatch(references);
    }
  },
);

test('study discovery explains assessment and evidence requirements', async () => {
  const { list } = await discover('signed-in');
  const tools = new Map(list.tools.map((tool) => [tool.name, tool]));
  for (const name of ['start_timed_quiz', 'retake_timed_quiz']) {
    expect(tools.get(name)?.description, name).toContain('confirmed');
    expect(tools.get(name)?.description, name).toContain('explicitly says they are ready');
  }
  expect(tools.get('submit_answer')?.description).toContain('answer.dontKnow');
  expect(tools.get('update_study_settings')?.description).toContain(
    'running quiz deadlines stay unchanged',
  );
  expect(tools.get('course_progress')?.description).toMatch(/course.entrySkills.*demonstrated/);
  expect(tools.get('study_progress')?.description).toMatch(/course_progress.*read_skill_map/);
  expect(tools.get('update_skill_evidence')?.description).toContain('at that level or higher');
  expect(tools.get('finish_timed_quiz')?.description).toContain(
    'Before expiry, unanswered questions block finishing',
  );
});

test('offline routing cases reference only tools in the study registry', async () => {
  const { list } = await unfiltered('signed-in');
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

test('study contracts reject unrelated payloads and accept nullable grading evidence', async () => {
  const { list } = await unfiltered('guest');
  const validator = new AjvJsonSchemaValidator();
  for (const { name, outputSchema } of list.tools) {
    if (!outputSchema) throw new Error(name);
    const validate = validator.getValidator(outputSchema);
    expect(validate({ data: { unrelated: true } }).valid, name).toBe(false);
    if (name === 'submit_paper_summary') {
      const result = validate({
        data: {
          completedAt: '2026-01-08T12:00:00Z',
          judgement: {
            criteria: [{ id: 'claim', judgement: 'missing', evidence: null }],
            feedback_md: 'State the claim.',
          },
          rubric: [{ id: 'claim', criterion: 'States the claim', weight: 1, required: true }],
        },
      });
      expect(result.valid, result.errorMessage).toBe(true);
    }
  }
});
