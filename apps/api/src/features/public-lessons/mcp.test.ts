import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { expect, test, vi } from 'vitest';
import { createApp } from '../../app.js';
import { loadContent } from '../../content/load.js';
import type { Database } from '../../db/client.js';
import { createPublicLessonsMcp } from './mcp.js';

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
    const app = createApp({ db, content, demo: { ttlHours: 24 }, tutorProvider: null });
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
      expect(client.getInstructions()).toContain('Answer a specific question directly');
      expect(client.getInstructions()).toContain('with no clear time horizon');
      expect(client.getInstructions()).toContain('Keep quick sessions in chat by default');
      expect(client.getInstructions()).toContain(
        'activation functions [██░░░░░░░░] 1/5 heard of it',
      );
      expect(client.getInstructions()).not.toContain(
        'only if the answer would change what you teach',
      );
      const { tools } = await client.listTools();
      expect(tools.map((tool) => tool.name).sort()).toEqual([
        'list_courses',
        'list_lessons',
        'read_lesson',
      ]);
      expect(tools.every((tool) => tool.annotations?.readOnlyHint)).toBe(true);
      const { resources } = await client.listResources();
      expect(resources).toMatchObject([
        { uri: 'academy://guides/build-a-course', mimeType: 'text/markdown' },
      ]);
      const guide = await client.readResource({ uri: resources[0].uri });
      expect(guide.contents[0]).toMatchObject({ text: expect.stringContaining('academy init') });
      expect(guide.contents[0]).toMatchObject({
        text: expect.stringContaining('Extend an existing course through MCP'),
      });
      const courses = await client.callTool({ name: 'list_courses', arguments: {} });
      expect(courses.content).toMatchObject([
        { type: 'text', text: expect.stringContaining('fixture-course') },
      ]);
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

test('public request quotas recover after the retry interval and cross-origin requests never reach learner storage', async () => {
  let now = Date.now();
  const app = createApp({
    db,
    content: await fixture,
    demo: { ttlHours: 24 },
    authClock: () => new Date(now),
  });
  const rejected = await app.request(endpoint, {
    method: 'POST',
    headers: { Origin: 'https://other.example' },
  });
  expect(rejected.status).toBe(403);
  for (let i = 0; i < 180; i++) await app.request(endpoint);
  const limited = await app.request(endpoint);
  expect(limited.status).toBe(429);
  expect(limited.headers.get('Retry-After')).toBe('60');
  now += 60_000;
  expect((await app.request(endpoint)).status).not.toBe(429);
});
