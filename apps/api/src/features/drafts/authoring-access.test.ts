import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { expect, test } from 'vitest';
import type { Database } from '../../db/client.js';
import { registerDraftTools } from './tools.js';

test('a guest who tries to extend or publish a course gets the sign-up link and reconnect instructions', async () => {
  const origin = 'https://academy.example';
  const handler = createMcpHandler(() => {
    const server = new McpServer({ name: 'academy-authoring-test', version: '1.0.0' });
    registerDraftTools(
      server,
      {
        db: {} as Database,
        userId: '00000000-0000-4000-8000-000000000001',
        author: false,
        now: () => new Date(),
      },
      origin,
      async () => {
        throw new Error('unused');
      },
    );
    return server;
  });
  const client = new Client({ name: 'academy-authoring-test', version: '1.0.0' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL('/api/mcp/study', origin), {
      fetch: (input, init) => handler.fetch(new Request(input, init)),
    }),
  );
  try {
    const blockedExtend = await client.callTool({
      name: 'extend_course',
      arguments: {
        courseId: 'fixture-course',
        courseVersion: 'a'.repeat(64),
        placements: [{ beforeTopicId: 'vectors', topicIds: ['added-topic'] }],
        files: {},
      },
    });
    expect(blockedExtend.isError).toBe(true);
    expect(JSON.stringify(blockedExtend.content)).toContain(`${origin}/login`);
    expect(JSON.stringify(blockedExtend.content)).not.toContain('intent=save');
    expect(JSON.stringify(blockedExtend.content)).toContain('reconnect this app');
    const blockedPublish = await client.callTool({
      name: 'publish_course',
      arguments: { id: '00000000-0000-4000-8000-000000000002', revision: 1, confirmPublish: true },
    });
    expect(blockedPublish.isError).toBe(true);
    expect(JSON.stringify(blockedPublish.content)).toContain('Your course draft is saved');
    expect(JSON.stringify(blockedPublish.content)).toContain(`${origin}/login`);
    expect(JSON.stringify(blockedPublish.content)).not.toContain('intent=save');
    expect(JSON.stringify(blockedPublish.content)).toContain('reconnect this app');
    expect(
      ((blockedPublish.content as { text: string }[])[0]?.text ?? '').replace(
        /https?:\/\/\S+/g,
        '',
      ),
    ).not.toMatch(/[:—]/);
  } finally {
    await client.close();
  }
});
