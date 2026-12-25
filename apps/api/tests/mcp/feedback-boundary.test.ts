import { randomUUID } from 'node:crypto';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { and, eq, inArray, like } from 'drizzle-orm';
import { afterAll, expect, test, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { requestBudgets } from '../../src/db/request-budget-schema.js';
import { mcpEvents, mcpFeedback } from '../../src/db/schema.js';

const db = createDb(env.TEST_DATABASE_URL);
const marker = `fb-${randomUUID().slice(0, 8)}`;
const content = await loadContent('tests/fixtures/content');
const ips = [1, 2, 3].map((id) => `2001:db8:${marker.slice(3, 7)}:${marker.slice(7)}::${id}`);
const keys = ips.map((ip) => `mcp-feedback:ip:${ip}`);

afterAll(async () => {
  await db.delete(mcpFeedback).where(like(mcpFeedback.summary, `${marker}%`));
  await db.delete(mcpEvents).where(like(mcpEvents.userAgent, `${marker}%`));
  await db.delete(requestBudgets).where(inArray(requestBudgets.key, keys));
  await db.$client.end();
});

async function submit(ip: string, index: number, summary: string) {
  const app = createApp({ db, content, demo: { ttlHours: 24 }, tutorProvider: null });
  const client = new Client({ name: marker + index, version: '1' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL('http://localhost/api/mcp'), {
      fetch: async (input, init) => {
        const headers = new Headers(init?.headers);
        headers.set('user-agent', marker + index);
        headers.set('x-vercel-forwarded-for', ip);
        headers.set('x-forwarded-for', `192.0.2.${index}, ${ip}`);
        headers.set('x-real-ip', `192.0.2.${index}`);
        return app.request(input, { ...init, headers });
      },
    }),
  );
  try {
    const result = await client.callTool({
      name: 'send_feedback',
      arguments: { kind: 'bug', source: 'explicit', summary: marker + summary },
      _meta: { nested: [{ 'k\0\u202e\ud800': 'v\0\u202e\udfff' }] },
    });
    return (result.structuredContent as { recorded: boolean }).recorded;
  } finally {
    await client.close();
  }
}

test('public feedback and its telemetry survive unsafe text and nested JSON keys', async () => {
  vi.stubEnv('VERCEL', '1');
  try {
    const summary = `${marker} fuzz  unicode 843557`;
    expect(await submit(ips[0], 0, ' fuzz \0\u202e unicode 843557')).toBe(true);
    expect(await submit(ips[0], 1, ' fuzz  unicode 843557')).toBe(true);
    const feedback = await db.select().from(mcpFeedback).where(eq(mcpFeedback.summary, summary));
    expect(feedback).toHaveLength(1);
    const events = await db
      .select()
      .from(mcpEvents)
      .where(and(eq(mcpEvents.userAgent, `${marker}0`), eq(mcpEvents.toolName, 'send_feedback')));
    expect(events).toMatchObject([
      {
        requestParams: { arguments: { summary }, _meta: { nested: [{ k: 'v' }] } },
        responseBody: { result: { structuredContent: { recorded: true } } },
      },
    ]);
  } finally {
    vi.unstubAllEnvs();
  }
});

test('one Vercel IP shares five slots across concurrent instances and spoofed headers', async () => {
  vi.stubEnv('VERCEL', '1');
  try {
    const results = await Promise.all(
      Array.from({ length: 7 }, (_, i) => submit(ips[1], i + 2, ` burst ${i}`)),
    );
    expect(results.filter((value) => value === true)).toHaveLength(5);
    expect(results.filter((value) => value === false)).toHaveLength(2);
    expect(await submit(ips[2], 9, ' separate')).toBe(true);
    const feedback = await db
      .select()
      .from(mcpFeedback)
      .where(like(mcpFeedback.summary, `${marker} burst %`));
    expect(feedback).toHaveLength(5);
  } finally {
    vi.unstubAllEnvs();
  }
});
