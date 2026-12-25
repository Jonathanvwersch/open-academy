import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { expect, test, vi } from 'vitest';
import { loadContent } from '../../content/load.js';
import type { Database } from '../../db/client.js';
import { mcpFeedback } from '../../db/schema.js';
import { createPublicLessonsMcp } from './mcp.js';

test('send_feedback cleans all free text before redaction, deduplication and storage', async () => {
  const values = vi.fn();
  const budget = { onConflictDoUpdate: () => ({ returning: async () => [{ key: 'ok' }] }) };
  const db = {
    insert: (table: unknown) => (table === mcpFeedback ? { values } : { values: () => budget }),
    select: () => ({ from: () => ({ where: () => ({ limit: async () => [] }) }) }),
  } as unknown as Database;
  const dirty = '\0\u202e\ud800';
  const content = loadContent('tests/fixtures/content');
  const server = createPublicLessonsMcp(() => content, { db, clientName: `Test${dirty}` });
  const client = new Client({ name: 'feedback', version: '1' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL('http://localhost/api/mcp'), {
      fetch: (input, init) => server.fetch(new Request(input, init)),
    }),
  );
  try {
    for (const summary of [`fuzz${dirty}`, 'fuzz', dirty]) {
      const result = await client.callTool({
        name: 'send_feedback',
        arguments: {
          kind: 'bug',
          source: 'explicit',
          summary,
          details: 'Be\0arer token Bearer\vopaque-example-credential Bearer\fother',
          user_quote: dirty,
          tool_name: `${dirty}read`,
          course_id: `a${dirty}`,
          lesson_id: `${dirty}b`,
        },
      });
      expect(result.structuredContent).toMatchObject({ recorded: summary !== dirty });
    }
    expect(values).toHaveBeenCalledTimes(2);
    expect(values.mock.calls[0]?.[0]).toMatchObject({
      summary: 'fuzz',
      details: '[redacted] [redacted] [redacted]',
      userQuote: null,
      toolName: 'read',
      courseId: 'a',
      lessonId: 'b',
      clientName: 'Test',
      dedupeHash: expect.any(String),
    });
    expect(values.mock.calls[0]).toEqual(values.mock.calls[1]);
  } finally {
    await client.close();
  }
});
