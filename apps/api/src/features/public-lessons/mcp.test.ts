import { cursorInstallUrl, vscodeInstallUrl } from '@academy/shared/mcp-install';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { expect, test, vi } from 'vitest';
import { publicToolNames } from '../../../tests/mcp/tool-names.fixture.js';
import { createApp } from '../../app.js';
import { loadDecks } from '../../content/decks.js';
import { loadContent } from '../../content/load.js';
import type { Database } from '../../db/client.js';
import { createPublicLessonsMcp } from './mcp.js';
import type { StudyAccess } from './study-activity.js';

const endpoint = new URL('http://localhost/api/mcp');
const fixture = loadContent('tests/fixtures/content');
// Any access to learner storage fails this test.
const db = {} as Database;

test.each(['legacy', { pin: '2026-07-28' }] as const)(
  'the MCP server advertises the same-origin Open Academy logo (%j)',
  async (mode) => {
    const origin = 'https://academy.example';
    const server = createPublicLessonsMcp(() => fixture, { origin });
    const client = new Client(
      { name: 'academy-logo-test', version: '1.0' },
      { versionNegotiation: { mode } },
    );
    const transport = new StreamableHTTPClientTransport(new URL('/api/mcp', origin), {
      fetch: (input, init) => server.fetch(new Request(input, init)),
    });

    try {
      await client.connect(transport);
      await client.listTools();
      expect(client.getServerVersion()?.icons).toEqual([
        { src: `${origin}/mcp-icon.png`, mimeType: 'image/png', sizes: ['120x120'] },
      ]);
    } finally {
      await client.close();
    }
  },
);

test.each(['legacy', { pin: '2026-07-28' }] as const)(
  'an MCP client discovers and reads public lessons (%j)',
  async (mode) => {
    const content = await fixture;
    const app = createApp({
      db,
      content,
      decks: loadDecks('apps/api/tests/fixtures'),
      demo: { ttlHours: 24 },
      tutorProvider: null,
    });
    const client = new Client(
      { name: 'academy-reader-test', version: '1.0' },
      { versionNegotiation: { mode } },
    );
    const transport = new StreamableHTTPClientTransport(endpoint, {
      fetch: async (input, init) => {
        const res = await app.fetch(new Request(input, init));
        expect(res.headers.get('set-cookie')).toBeNull();
        return res;
      },
    });
    try {
      await client.connect(transport);
      expect(client.getInstructions()).toContain('answer immediately without tools');
      expect(client.getInstructions()).toContain(
        'Narrow only huge fields like math or computer science with one question.',
      );
      expect(client.getInstructions()).toContain('Keep quick sessions in chat by default');
      expect(client.getInstructions()).toContain('guest study connection can save course drafts');
      expect(client.getInstructions()).toContain('Reading does not save progress');
      expect(client.getInstructions()).toContain(
        'Deck progress is saved only if your app keeps the session cookie',
      );
      expect(client.getInstructions()).toContain('explain this codebase');
      expect(client.getInstructions()).toContain('turn these notes into a lesson');
      expect(client.getInstructions()).toContain('turn this video into a lesson');
      expect(client.getInstructions()).not.toContain('save_skill_diagnostic');
      expect(client.getInstructions()).not.toContain('submit_answer');
      expect(client.getInstructions()).not.toContain('update_skill_evidence');
      expect(client.getInstructions()?.length ?? 0).toBeLessThan(2500);
      expect(client.getInstructions()).toContain(
        'Use send_feedback when the learner asks to pass on feedback about Open Academy.',
      );
      expect(client.getInstructions()).not.toContain(
        'only if the answer would change what you teach',
      );
      const { tools } = await client.listTools();
      expect(tools.map((tool) => tool.name).sort()).toEqual(publicToolNames);
      expect(
        tools
          .filter(
            (tool) =>
              !['start_deck', 'save_review_items', 'submit_answer', 'send_feedback'].includes(
                tool.name,
              ),
          )
          .every((tool) => tool.annotations?.readOnlyHint),
      ).toBe(true);
      expect(tools.find((tool) => tool.name === 'send_feedback')?.annotations).toMatchObject({
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      });
      const catalog = await client.callTool({ name: 'list_decks', arguments: {} });
      expect(catalog.structuredContent).toMatchObject({
        decks: [{ deckId: 'example', source: 'catalog', started: false, due: 0, total: 18 }],
      });
      expect(JSON.stringify(catalog)).not.toContain('Where is stop');
      const { resources } = await client.listResources();
      expect(resources).toMatchObject([
        { uri: 'academy://guides/build-a-course', mimeType: 'text/markdown' },
      ]);
      const guide = await client.readResource({ uri: resources[0].uri });
      expect(guide.contents[0]).toMatchObject({ text: expect.stringContaining('academy init') });
      expect(guide.contents[0]).toMatchObject({
        text: expect.stringContaining('Extend an existing course through MCP'),
      });
      const guideTool = await client.callTool({
        name: 'read_course_authoring_guide',
        arguments: {},
      });
      expect(await client.callTool({ name: 'course_authoring_guide', arguments: {} })).toEqual(
        guideTool,
      );
      expect(guideTool.isError).not.toBe(true);
      expect(JSON.stringify(guideTool.content)).toContain(
        'independent review before saving or previewing',
      );
      expect(JSON.stringify(guideTool.structuredContent)).toContain(
        'academy://guides/build-a-course',
      );
      expect(JSON.stringify(guideTool.content)).toContain('academy init');
      expect(JSON.stringify(guideTool.content)).toContain(
        'related` is an array of concept ID strings (`string[]`)',
      );
      expect(client.getInstructions()).toContain('read_course_authoring_guide');
      const signup = await client.callTool({ name: 'sign_up', arguments: {} });
      const links = JSON.parse((signup.content as { text: string }[])[0]?.text ?? '{}') as {
        studyUrl: string;
        cursorInstallUrl: string;
        vscodeInstallUrl: string;
        signUpUrl: string;
        instructions: string;
      };
      expect(new URL(links.studyUrl).pathname).toBe('/api/mcp/study');
      expect(links.signUpUrl).toBe(new URL('/login', links.studyUrl).href);
      expect(new URL(links.signUpUrl).search).toBe('');
      expect(links.cursorInstallUrl).toBe(cursorInstallUrl(links.studyUrl));
      expect(links.vscodeInstallUrl).toBe(vscodeInstallUrl(links.studyUrl));
      expect(links.instructions).toContain('create an account immediately');
      expect(links.instructions).toContain('connect as a guest');
      const courses = await client.callTool({ name: 'list_courses', arguments: {} });
      const listed = JSON.parse((courses.content as { text: string }[])[0]?.text ?? '[]') as Array<{
        courseId: string;
        lessonCount: number;
        firstLessonId: string | null;
        order: number;
      }>;
      const fixtureCourse = listed.find((course) => course.courseId === 'fixture-course');
      expect(fixtureCourse?.lessonCount).toBeGreaterThan(0);
      expect(fixtureCourse?.firstLessonId).toBe('vectors');
      expect(listed.map((course) => course.order)).toEqual(listed.map((_, index) => index + 1));
      expect(tools.find((tool) => tool.name === 'list_courses')?.description).toContain(
        'Browse the public catalog',
      );
      expect(tools.find((tool) => tool.name === 'list_courses')?.description).toContain(
        'learn a topic from a ready-made course',
      );
      expect(tools.find((tool) => tool.name === 'list_lessons')?.description).toContain(
        'learn a topic',
      );
      expect(
        tools.find((tool) => tool.name === 'read_course_authoring_guide')?.description,
      ).toContain('turn notes, a video, or a codebase into a course');
      const matches = await client.callTool({
        name: 'list_lessons',
        arguments: { query: 'VECT', courseId: 'fixture-course' },
      });
      expect(matches.content).toMatchObject([
        { text: expect.stringContaining('"lessonId":"vectors"') },
      ]);
      const page = await client.callTool({
        name: 'read_lesson',
        arguments: { lessonId: 'vectors', step: 1 },
      });
      expect(page.content).toMatchObject([{ text: expect.stringContaining('Vector magnitude') }]);
      expect(JSON.stringify(page.content)).not.toMatch(
        /fixture-notes|vectors-fixture|Vector operations/,
      );
      for (const args of [{}, { lessonId: null }, { lessonId: '' }, { lessonId: '   ' }]) {
        const missing = await client.callTool({ name: 'read_lesson', arguments: args });
        expect(missing.isError).toBe(true);
        expect(missing.content).toMatchObject([
          {
            type: 'text',
            text: 'Pass lessonId to read_lesson. Use list_lessons to find a lesson ID.',
          },
        ]);
      }
      for (const args of [
        { id: ' VECTORS ' },
        { lessonId: null, id: 'vectors' },
        { lessonId: ' ', id: 'vectors' },
        { lessonId: 'vectors'.padEnd(161), id: null },
        { lessonId: 'vectors', id: 'unknown' },
      ]) {
        const aliased = await client.callTool({
          name: 'read_lesson',
          arguments: { ...args, courseId: 'FIXTURE-COURSE', step: 1 },
        });
        expect(aliased.structuredContent).toEqual(page.structuredContent);
      }
      const wrongStep = await client.callTool({
        name: 'read_lesson',
        arguments: { lessonId: 'vectors', step: 999 },
      });
      expect(wrongStep.isError).toBe(true);
    } finally {
      await client.close();
    }
  },
);

test('only authored topics on the public outline are readable, including legacy text-only blocks', async () => {
  const content = await fixture;
  const lesson = content.lessonsByConcept.get('vectors');
  const course = content.courses[0];
  if (!lesson || !course) throw new Error('Missing fixture course or lesson');
  const app = createApp({
    db,
    demo: { ttlHours: 24 },
    tutorProvider: null,
    content: {
      ...content,
      courses: [
        { ...course, units: [{ title: 'Public unit', concepts: ['vectors', 'matrix-products'] }] },
      ],
      lessonsByConcept: new Map(content.lessonsByConcept).set('vectors', {
        ...lesson,
        knowledge_points: undefined,
        blocks: [
          { kind: 'intuition', md: 'Published teaching text' },
          { kind: 'faded', exercise: 'fixture-practice', md: 'Private exercise material' },
        ],
      }),
    },
  });
  const client = new Client({ name: 'academy-visibility-test', version: '1.0' });
  try {
    await client.connect(
      new StreamableHTTPClientTransport(endpoint, {
        fetch: async (input, init) => app.request(input, init),
      }),
    );
    const legacy = await client.callTool({
      name: 'read_lesson',
      arguments: { lessonId: 'vectors' },
    });
    expect(legacy.content).toMatchObject([
      { text: expect.stringContaining('Published teaching text') },
    ]);
    expect(JSON.stringify(legacy.content)).not.toContain('Private exercise material');
    for (const lessonId of ['matrix-products', 'derivatives', 'unknown']) {
      expect(
        (await client.callTool({ name: 'read_lesson', arguments: { lessonId } })).isError,
      ).toBe(true);
    }
  } finally {
    await client.close();
  }
});

test('a private installation has no public connector', async () => {
  const privateApp = createApp({ db, content: await fixture, tutorProvider: null });
  expect((await privateApp.request('/api/mcp', { method: 'POST' })).status).toBe(404);
});

test('a library outage is recoverable without returning loader diagnostics to the client', async () => {
  const load = vi.fn(() => fixture).mockRejectedValueOnce(new Error('internal loader diagnostic'));
  const server = createPublicLessonsMcp(load);
  const client = new Client({ name: 'academy-recovery-test', version: '1.0' });
  try {
    await client.connect(
      new StreamableHTTPClientTransport(endpoint, {
        fetch: async (url, init) => server.fetch(new Request(url, init)),
      }),
    );
    const failed = await client.callTool({ name: 'list_courses', arguments: {} });
    expect(failed.isError).toBe(true);
    expect(failed.content).toMatchObject([
      { text: expect.stringContaining('temporarily unavailable') },
    ]);
    expect(JSON.stringify(failed)).not.toContain('internal loader diagnostic');
    const retry = await client.callTool({ name: 'list_courses', arguments: {} });
    expect(retry.structuredContent).toMatchObject({
      courses: expect.arrayContaining([expect.objectContaining({ courseId: 'fixture-course' })]),
    });
  } finally {
    await client.close();
  }
});

const studyAccess = {
  learner: () => {
    throw new Error('unused');
  },
  activeQuiz: async () => undefined,
  readPaperPage: async () => {
    throw new Error('unused');
  },
} satisfies StudyAccess;

test.each(['public', 'study'] as const)(
  '%s MCP acknowledges no change notifications and closes the subscription immediately',
  async (kind) => {
    const study = kind === 'study' ? studyAccess : undefined;
    const server = createPublicLessonsMcp(() => fixture, { study });
    const client = new Client(
      { name: 'academy-listen-test', version: '1.0' },
      { versionNegotiation: { mode: { pin: '2026-07-28' } } },
    );
    try {
      await client.connect(
        new StreamableHTTPClientTransport(study ? new URL('/api/mcp/study', endpoint) : endpoint, {
          fetch: (input, init) => server.fetch(new Request(input, init)),
        }),
      );
      const subscription = await client.listen(
        { toolsListChanged: true, resourcesListChanged: true },
        { signal: AbortSignal.timeout(1_000) },
      );
      expect(subscription.honoredFilter).toEqual({});
      await expect(subscription.closed).resolves.toBe('graceful');
      expect(client.getServerCapabilities()).toMatchObject({
        tools: { listChanged: false },
        resources: { listChanged: false, subscribe: false },
        prompts: { listChanged: false },
      });
    } finally {
      await client.close();
      await server.close();
    }
  },
);

async function openDirect(server: ReturnType<typeof createPublicLessonsMcp>, url: string) {
  const client = new Client({ name: 'academy-signup-test', version: '1.0' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(url), {
      fetch: (input, init) => server.fetch(new Request(input, init)),
    }),
  );
  return client;
}

test('sign_up confirms a Google account and sends a guest to create one', async () => {
  const origin = 'https://academy.example';
  const guest = await openDirect(
    createPublicLessonsMcp(() => fixture, { origin, signedIn: false, study: studyAccess }),
    `${origin}/api/mcp/study`,
  );
  const account = await openDirect(
    createPublicLessonsMcp(() => fixture, { origin, signedIn: true, study: studyAccess }),
    `${origin}/api/mcp/study`,
  );
  try {
    expect(guest.getInstructions()).toContain('Call sign_up when the learner wants an account');
    expect(guest.getInstructions()).toContain(
      'Use send_feedback when the learner asks to pass on feedback about Open Academy.',
    );
    const guestSignup = JSON.parse(
      ((await guest.callTool({ name: 'sign_up', arguments: {} })).content as { text: string }[])[0]
        ?.text ?? '',
    ) as { signUpUrl: string; instructions: string };
    expect(new URL(guestSignup.signUpUrl).pathname).toBe('/login');
    expect(new URL(guestSignup.signUpUrl).search).toBe('');
    expect(guestSignup.instructions).toContain('save private lessons and course drafts');
    expect(guestSignup.instructions).toContain('first sign-in keeps this guest profile');
    expect(guestSignup.instructions).not.toContain('stops working');
    expect(guestSignup.instructions).not.toMatch(/[:—]/);
    const saved = JSON.parse(
      (
        (await account.callTool({ name: 'sign_up', arguments: {} })).content as { text: string }[]
      )[0]?.text ?? '',
    );
    expect(saved).toMatchObject({
      signedIn: true,
      instructions: expect.stringContaining('already signed in'),
    });
    expect(saved.signUpUrl).toBeUndefined();
  } finally {
    await guest.close();
    await account.close();
  }
});

test('sign_up reports a missing study origin instead of inventing links', async () => {
  const client = await openDirect(
    createPublicLessonsMcp(() => fixture),
    endpoint.href,
  );
  try {
    const missing = await client.callTool({ name: 'sign_up', arguments: {} });
    expect(missing.isError).toBe(true);
    expect(JSON.stringify(missing.content)).toContain('not configured');
    expect(JSON.stringify(missing)).not.toContain('cursor.com');
  } finally {
    await client.close();
  }
});

test('public request quotas recover after the retry interval and cross-origin requests never reach learner storage', async () => {
  let now = Date.now();
  const app = createApp({
    db,
    content: await fixture,
    demo: { ttlHours: 24 },
    authClock: () => new Date(now),
  });
  const crossOrigin = await app.request(endpoint, {
    method: 'POST',
    headers: {
      Origin: 'https://claude.ai',
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-06-18',
        capabilities: {},
        clientInfo: { name: 'cors-test', version: '1.0' },
      },
    }),
  });
  expect(crossOrigin.status).toBe(200);
  expect(crossOrigin.headers.get('access-control-allow-origin')).toBe('*');
  expect(crossOrigin.headers.get('set-cookie')).toBeNull();
  for (let i = 0; i < 179; i++) await app.request(endpoint);
  const limited = await app.request(endpoint);
  expect(limited.status).toBe(429);
  expect(limited.headers.get('Retry-After')).toBe('60');
  expect(limited.headers.get('access-control-allow-origin')).toBe('*');
  now += 60_000;
  expect((await app.request(endpoint)).status).not.toBe(429);
});

test('a public MCP POST closes the response body instead of leaving a stream open', async () => {
  const server = createPublicLessonsMcp(() => fixture);
  const response = await server.fetch(
    new Request(endpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/list',
        params: {},
      }),
    }),
  );
  const started = Date.now();
  const body = await response.text();
  expect(Date.now() - started).toBeLessThan(1_000);
  expect(response.status).toBe(200);
  expect(body.length).toBeGreaterThan(0);
});

test('public catalog failures never disclose file paths or card text', async () => {
  const server = createPublicLessonsMcp(() => fixture, {
    decks: () => {
      throw new Error('/private/decks/a1.yaml has duplicate secret prompt');
    },
  });
  const client = new Client({ name: 'catalog-test', version: '1.0' });
  try {
    await client.connect(
      new StreamableHTTPClientTransport(endpoint, {
        fetch: (input, init) => server.fetch(new Request(input, init)),
      }),
    );
    for (const name of ['list_decks', 'list_courses', 'list_lessons']) {
      const args = name === 'list_decks' ? {} : { query: 'chinese' };
      const result = await client.callTool({ name, arguments: args });
      expect(result.isError).toBe(true);
      expect(JSON.stringify(result)).toContain('temporarily unavailable');
      expect(JSON.stringify(result)).not.toMatch(/private|yaml|secret prompt/);
    }
  } finally {
    await client.close();
  }
});
