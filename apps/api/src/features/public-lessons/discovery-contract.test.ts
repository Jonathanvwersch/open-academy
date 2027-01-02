import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { AjvJsonSchemaValidator } from '@modelcontextprotocol/client/validators/ajv';
import { McpServer } from '@modelcontextprotocol/server';
import type { EngineLearner } from '@open-academy/engine';
import { studyDays } from '@open-academy/engine/api';
import { beforeEach, expect, test, vi } from 'vitest';
import { pinFilteredDiscovery } from '../../../tests/mcp/filtered-discovery.fixture.js';
import {
  guestToolNames,
  legacyPublicToolNames,
  legacyStudyToolNames,
  publicToolNames,
  signedInToolNames,
  studyToolNames,
} from '../../../tests/mcp/tool-names.fixture.js';
import { toolSelectionEvals } from '../../../tests/mcp/tool-selection-evals.fixture.js';
import { createApp } from '../../app.js';
import { env, envSchema } from '../../config.js';
import type { Database } from '../../db/client.js';
import { publishingGuidance } from '../mcp-publishing.js';
import * as authorization from './authorization.js';
import { createPublicLessonsMcp } from './mcp.js';

beforeEach(pinFilteredDiscovery);

async function discover(
  access: 'public' | 'guest' | 'signed-in',
  mode: 'legacy' | { pin: '2026-07-28' } = 'legacy',
) {
  const path = access === 'public' ? '/api/mcp' : '/api/mcp/study';
  // Only the identity lookup needs PostgreSQL. Let the route assemble the whole registry.
  const identity = vi.spyOn(authorization, 'createStudyIdentity').mockReturnValue(async () => ({
    accessUntil: new Date(Date.now() + 60000),
    enabled: true,
    id: 'learner',
    timeZone: 'UTC',
    author: access === 'signed-in',
    grant: 'grant',
    clientName: 'discovery-test',
    publishedCourseIds: [],
  }));
  const app = createApp({ db: {} as Database, demo: { ttlHours: 24 }, tutorProvider: null });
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

test.each(['public', 'guest', 'signed-in'] as const)(
  '%s registers every canonical and historical tool',
  async (access) => {
    const register = vi.spyOn(McpServer.prototype, 'registerTool');
    try {
      await discover(access);
      const registered = new Set(register.mock.calls.map(([name]) => name));
      const expected =
        access === 'public'
          ? [...publicToolNames, ...legacyPublicToolNames]
          : [...studyToolNames, ...legacyStudyToolNames];
      expect(registered).toEqual(new Set(expected));
      expect(registered.size).toBe(access === 'public' ? 16 : 83);
    } finally {
      register.mockRestore();
    }
  },
);

const coreTools = new Set([
  'get_current_lesson',
  'get_started',
  'get_next_activity',
  'read_skill_map',
  'save_skill_diagnostic',
  'get_study_progress',
  'submit_answer',
  'read_tutoring_memory',
  'update_skill_evidence',
]);

const widgets = new Map([
  ['start_quiz', 'ui://open-academy/quiz.html'],
  ['get_next_activity', 'ui://open-academy/review.html'],
  ['submit_answer', 'ui://open-academy/review.html'],
  ['get_study_progress', 'ui://open-academy/progress.html'],
]);

// Keep the expected effects independent of the annotations used at registration.
const reads = new Set([
  'list_decks',
  'export_deck_anki',
  'read_course_authoring_guide',
  'get_started',
  'list_courses',
  'list_lessons',
  'read_lesson',
  'sign_up',
  'get_review_status',
  'review_quiz',
  'read_project',
  'read_skill_map',
  'read_tutoring_memory',
  'get_published_course_outline',
  'list_drafts',
  'open_draft',
  'get_course_extension_context',
  'preview_course',
  'export_course',
]);
const writes = new Set([
  'save_review_items',
  'send_feedback',
  'get_practice_hint',
  'start_quiz_followups',
]);
const repeatableWrites = new Set([
  'start_deck',
  'hold_lesson_answer',
  'get_placement_question',
  'read_paper',
  'publish_course',
  'read_paper_page',
]);
const repeatableUpdates = new Set([
  'choose_active_course',
  'get_course_progress',
  'update_study_settings',
  'set_course_enrollment',
  'course_readiness',
  'get_study_progress',
  'get_current_lesson',
  'start_quiz',
  'get_quiz_status',
  'set_quiz_time',
  'end_session',
  'save_paper_notes',
  'extend_course',
  'submit_course_to_catalog',
  'delete_draft',
]);

function expectedAnnotations(name: string, signedIn: boolean, study: boolean) {
  const savesInterest = signedIn && name === 'list_lessons';
  const readOnlyHint =
    (reads.has(name) && !savesInterest) ||
    (!study && ['get_next_activity', 'get_study_progress'].includes(name));
  return {
    readOnlyHint,
    destructiveHint:
      !readOnlyHint && !savesInterest && !writes.has(name) && !repeatableWrites.has(name),
    idempotentHint: readOnlyHint || repeatableWrites.has(name) || repeatableUpdates.has(name),
    openWorldHint: [
      'read_paper_page',
      'publish_course',
      'submit_course_to_catalog',
      'delete_draft',
    ].includes(name),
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
  signedIn = false,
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
  for (const {
    name,
    title,
    description,
    annotations,
    _meta,
    inputSchema,
    outputSchema,
  } of list.tools) {
    if (!study || signedInToolNames.some((visible) => visible === name)) {
      expect(name).toMatch(
        /^(advance|answer|build|choose|delete|end|enroll|explain|export|extend|finish|get|hold|list|open|practice|preview|publish|read|replan|review|save|send|set|sign|start|study|submit|update)(_[a-z]+)+$/,
      );
      for (const token of ['Use when', 'Do not use when', 'Returns'])
        expect(description, name).toContain(token);
      for (const [key, field] of Object.entries(inputSchema.properties ?? {})) {
        expect(
          (field as { description?: string }).description?.trim(),
          `${name}.${key}`,
        ).toBeTruthy();
      }
      for (const [, copy] of JSON.stringify(inputSchema).matchAll(/"description":"([^"]*)"/g))
        expect(copy, name).not.toMatch(/[:—–]/);
    }
    expect(annotations, name).toEqual(expectedAnnotations(name, signedIn, study));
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
    expect(_meta?.['anthropic/alwaysLoad'], name).toBe(
      coreTools.has(name) && (study || name === 'get_started') ? true : undefined,
    );
    expect(_meta?.securitySchemes, name).toEqual(
      study ? [{ type: 'oauth2', scopes: ['study'] }] : [{ type: 'noauth' }],
    );
    const uri = study ? widgets.get(name) : undefined;
    expect(_meta?.ui, name).toEqual(
      name === 'get_review_status'
        ? { visibility: ['model', 'app'] }
        : uri
          ? { resourceUri: uri }
          : undefined,
    );
    expect(_meta?.['ui/resourceUri'], name).toBe(uri);
  }
  // The original public tools retain their flat output on both endpoints.
  expect(envelopes).toBe(study ? names.length - legacyPublicToolNames.length : 0);
  // Compact UTF-8 bytes without JSON-RPC framing.
  return {
    result: Buffer.byteLength(JSON.stringify(list)),
    tools: Buffer.byteLength(JSON.stringify(list.tools)),
    instructions: Buffer.byteLength(instructions),
  };
}

test.each(['legacy', { pin: '2026-07-28' }] as const)(
  '/api/mcp keeps all public tools and hints only get_started (%j)',
  async (mode) => {
    expect(checkDiscovery(await discover('public', mode), publicToolNames, false)).toEqual({
      result: mode === 'legacy' ? 31_208 : 31_353,
      tools: 31_198,
      instructions: 2_482,
    });
  },
);

test.each(['legacy', { pin: '2026-07-28' }] as const)(
  '/api/mcp/study filters SDK descriptors and keeps aliases hidden during discovery rollback (%j)',
  async (mode) => {
    const full = await unfiltered('guest', mode);
    const signedIn = await unfiltered('signed-in', mode);
    const withoutSearch = (registry: typeof full) =>
      registry.list.tools.filter((tool) => tool.name !== 'list_lessons');
    expect(withoutSearch(signedIn)).toEqual(withoutSearch(full));
    expect(signedIn.instructions).toEqual(full.instructions);
    expect(full.list.tools).toHaveLength(66);
    expect(checkDiscovery(full, studyToolNames, true)).toEqual({
      result: mode === 'legacy' ? 412_909 : 413_054,
      tools: 412_899,
      instructions: 5_968,
    });
    for (const [access, names, count, bytes] of [
      ['guest', guestToolNames, 53, 374_740],
      ['signed-in', signedInToolNames, 57, 386_478],
    ] as const) {
      const filtered = await discover(access, mode);
      expect(filtered.list.tools).toHaveLength(count);
      const visible = new Set<string>(names);
      expect(filtered.list.tools).toStrictEqual(
        (access === 'signed-in' ? signedIn : full).list.tools.filter(({ name }) =>
          visible.has(name),
        ),
      );
      expect(checkDiscovery(filtered, names, true, access === 'signed-in')).toEqual({
        result: bytes + (mode === 'legacy' ? 10 : 155),
        tools: bytes,
        instructions: 5_968,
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
    const invalid = await call(6);
    expect(invalid.content).toMatchObject([{ text: expect.not.stringMatching(/[:—]/) }]);
    expect(invalid).toMatchObject({
      isError: true,
      content: [{ text: expect.stringContaining('Call set_quiz_time {multiplier}') }],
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
  '%s study instructions and tool descriptions limit hidden references to the sign-in explanation',
  async (access) => {
    const { list, instructions } = await discover(access);
    const visible = new Set<string>(access === 'guest' ? guestToolNames : signedInToolNames);
    const hidden = legacyStudyToolNames.filter((name) => !visible.has(name));
    const references = new RegExp(`\\b(${hidden.join('|')})\\b`);
    expect(instructions).toContain(publishingGuidance);
    expect(instructions.replace(publishingGuidance, '')).not.toMatch(references);
    for (const tool of list.tools) {
      const explainsSignIn = ['sign_up', 'save_course_draft', 'preview_course'].includes(tool.name);
      if (explainsSignIn) expect(tool.description).toContain(publishingGuidance);
      const copy = JSON.stringify(tool);
      expect(explainsSignIn ? copy.replace(publishingGuidance, '') : copy, tool.name).not.toMatch(
        references,
      );
    }
  },
);

test('study discovery explains assessment and evidence requirements', async () => {
  const { list, instructions } = await discover('signed-in');
  expect(instructions).toContain('at most one short sentence');
  expect(instructions).toContain('For timed quizzes, placeholders or no card');
  expect(instructions).toContain('Only if a chat clarification scrolls the card away');
  const tools = new Map(list.tools.map((tool) => [tool.name, tool]));
  const quiz = tools.get('start_quiz')?.description;
  expect(quiz).toContain('confirmed');
  expect(quiz).toContain('explicitly says they are ready');
  const submit = tools.get('submit_answer');
  expect(submit?.description).toContain('answer.dontKnow');
  const next = tools.get('get_next_activity');
  for (const copy of [instructions, next?.description, submit?.description]) {
    expect(copy).toContain('question.rubric');
    expect(copy).toContain('On the first submit_answer call');
    expect(copy).toContain('answer.metCriteria or [] if none match');
    expect(copy).toContain('Never ask the learner to check off rubric items on a card');
  }
  const answer = submit?.inputSchema.properties?.answer as {
    description: string;
    anyOf: { properties?: { metCriteria?: { description: string } } }[];
  };
  expect(answer.description).toContain('{text,metCriteria}');
  const criteria = answer.anyOf.find((item) => item.properties?.metCriteria);
  expect(criteria?.properties?.metCriteria?.description).toContain(
    'Send matched rubric IDs on the first submit_answer call or [] if none match',
  );
  for (const name of widgets.keys()) {
    const description = tools.get(name)?.description;
    expect(description, name).toContain('at most one short sentence');
    expect(description, name).toContain('Skip stats, timing');
    expect(description, name).toContain('instructions for clicking or replying');
    expect(description, name).toContain(
      'When an interactive card is shown, never repeat the question prompt, choices, feedback, or progress in chat.',
    );
  }
  for (const name of ['get_next_activity', 'submit_answer', 'start_quiz']) {
    const description = tools.get(name)?.description;
    expect(description).toContain('timed quizzes, chat-only stages, placeholders or no card');
    expect(description).toContain('full current question in chat with all A/B/C/D choices');
    expect(description).toContain('Never ask the learner to scroll back');
    expect(description).toContain('call submit_answer for the current target');
  }
  const settings = tools.get('update_study_settings');
  expect(settings?.description).toContain('running quiz deadlines stay unchanged');
  expect(settings?.inputSchema.properties).toMatchObject({
    dailyMinutes: { propertyNames: { enum: studyDays } },
  });
  expect(tools.get('get_course_progress')?.description).toMatch(/course.entrySkills.*demonstrated/);
  expect(tools.get('get_study_progress')?.description).toMatch(
    /get_course_progress.*read_skill_map/,
  );
  expect(tools.get('update_skill_evidence')?.description).toContain('at that level or higher');
  expect(tools.get('get_quiz_status')?.description).toContain('quizAttemptId');
  expect(tools.get('finish_quiz')?.description).toMatch(
    /latest lesson attempt.*activityCompleted.*original activity/,
  );
  expect(tools.get('finish_quiz')?.description).toContain(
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
