import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { expect, test } from 'vitest';
import type { Database } from '../../db/client.js';
import { registerDraftTools } from './tools.js';

test('a guest who tries to author a course gets the sign-up link and reconnect instructions', async () => {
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
    for (const name of ['save_course_draft', 'extend_course'] as const) {
      const blocked = await client.callTool({
        name,
        arguments:
          name === 'save_course_draft'
            ? { title: 'Guest draft', files: {} }
            : {
                courseId: 'fixture-course',
                courseVersion: 'a'.repeat(64),
                placements: [{ beforeTopicId: 'vectors', topicIds: ['added-topic'] }],
                files: {},
              },
      });
      expect(blocked.isError).toBe(true);
      expect(JSON.stringify(blocked.content)).toContain(`${origin}/login`);
      expect(JSON.stringify(blocked.content)).not.toContain('intent=save');
      expect(JSON.stringify(blocked.content)).toContain('reconnect this app');
    }
  } finally {
    await client.close();
  }
});
