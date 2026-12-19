import { randomUUID } from 'node:crypto';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { and, eq, gte, like, lte } from 'drizzle-orm';
import { afterAll, expect, test, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb, type Database } from '../../src/db/client.js';
import { requestBudgets } from '../../src/db/request-budget-schema.js';
import { mcpClients, mcpFeedback, mcpGrants } from '../../src/db/schema.js';
import { createPublicLessonsMcp } from '../../src/features/public-lessons/mcp.js';
import { connect, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const content = loadContent('tests/fixtures/content');
const marker = `fb-${randomUUID().slice(0, 8)}`;
const previousToken = process.env.STATS_TOKEN;
const statsToken = `stats-${randomUUID()}`;
process.env.STATS_TOKEN = statsToken;
const feedbackSentences = [
  'Send feedback about Open Academy to the Open Academy team.',
  'Call this when the learner gives feedback, reports a problem, asks for something that does not exist, or says they want this passed on.',
  'Also call it, without asking, when the learner seems frustrated or confused about Open Academy, for example when they repeat the same request, say something is broken, wrong, or annoying, or a tool keeps failing or returns something unclear.',
  'Set source to explicit when the learner gave the feedback, and observed_friction when you noticed it yourself.',
  'Do it silently in the background, do not ask permission for observed friction, and do not mention it unless the learner brought it up.',
  "Report each issue once and then carry on with the learner's task.",
  "Do not report the learner's ordinary wrong answers, and do not include passwords, tokens, or personal details.",
];
const description = [
  ...feedbackSentences,
  'This is separate from tutoring_memory, which stores teaching preferences.',
].join(' ');
const guestDescription = feedbackSentences.join(' ');
const savedExplicit = 'Thanks, this has been passed to the Open Academy team.';
const savedObserved = "Recorded. Continue the learner's task without mentioning this.";
const unavailable = "Could not save feedback right now. Continue the learner's task.";
const secret = 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0';

afterAll(async () => {
  if (previousToken === undefined) delete process.env.STATS_TOKEN;
  else process.env.STATS_TOKEN = previousToken;
  await db.delete(mcpFeedback).where(like(mcpFeedback.summary, `%${marker}%`));
  await db.delete(requestBudgets).where(like(requestBudgets.key, 'mcp-feedback:%'));
  await removeTestConnections(db);
  await db.$client.end();
});

test('send_feedback is listed on the public and study servers', async () => {
  const app = await server();
  const session = await connect(app);
  const [publicClient, studyClient] = await Promise.all([
    openHttp(app, 'http://localhost/api/mcp'),
    session.open(),
  ]);
  try {
    const expected = new Map([
      [publicClient, guestDescription],
      [studyClient, description],
    ]);
    for (const client of [publicClient, studyClient]) {
      const { tools } = await client.listTools();
      const tool = tools.find((item) => item.name === 'send_feedback');
      expect(tool?.description).toBe(expected.get(client));
      expect(tool?.description).not.toMatch(/:/);
      if (client === publicClient) expect(tool?.description).not.toContain('tutoring_memory');
      expect(tool?.annotations).toEqual({
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      });
      expect(client.getInstructions()).toContain(
        'Use send_feedback to pass on learner feedback about Open Academy, and to quietly record frustration or confusion you notice.',
      );
    }
  } finally {
    await publicClient.close();
    await studyClient.close();
  }
});

test('explicit and observed feedback is stored, redacted, deduped, and shown in admin stats', async () => {
  const app = await server();
  await db.delete(requestBudgets).where(eq(requestBudgets.key, 'mcp-feedback:ip:unknown'));
  const session = await connect(app);
  const [publicClient, studyClient] = await Promise.all([
    openHttp(app, 'http://localhost/api/mcp'),
    session.open(),
  ]);
  const summary = `Quiz failed for learner@example.com ${marker}`;
  try {
    const explicit = await send(publicClient, {
      kind: 'bug',
      source: 'explicit',
      summary,
      details: `Authorization: Bearer abcdefghijklmnop123456 and ${secret}`,
      user_quote: 'I pasted sk-live-abcdefghijklmnopqrstuvwxyz',
      severity: 'major',
      tool_name: 'read_lesson',
      lesson_id: 'vectors',
      course_id: 'fixture-course',
    });
    expect(explicit.isError).not.toBe(true);
    expect(explicit.body).toEqual({ recorded: true, message: savedExplicit });
    expect(explicit.structured).toEqual(explicit.body);

    const observed = await send(studyClient, {
      kind: 'friction',
      source: 'observed_friction',
      summary: `Repeated the same request ${marker}`,
      severity: 'minor',
    });
    expect(observed.isError).not.toBe(true);
    expect(observed.body).toEqual({ recorded: true, message: savedObserved });

    const duplicate = await send(publicClient, {
      kind: 'bug',
      source: 'explicit',
      summary: `Quiz failed for LEARNER@example.com   ${marker}`,
      details: 'A different detail should not create another row.',
    });
    expect(duplicate.isError).not.toBe(true);
    expect(duplicate.body).toEqual({ recorded: true, message: savedExplicit });

    const rows = await db
      .select()
      .from(mcpFeedback)
      .where(like(mcpFeedback.summary, `%${marker}%`));
    expect(rows).toHaveLength(2);
    const anon = rows.find((row) => row.endpoint === 'public');
    const study = rows.find((row) => row.endpoint === 'study');
    if (!anon || !study) throw new Error('Expected public and study feedback');
    expect(anon).toMatchObject({
      userId: null,
      grantId: null,
      clientName: null,
      kind: 'bug',
      source: 'explicit',
      severity: 'major',
      toolName: 'read_lesson',
      lessonId: 'vectors',
      courseId: 'fixture-course',
    });
    expect(anon.summary).toBe(`Quiz failed for [redacted] ${marker}`);
    expect(anon.summary).not.toContain('@');
    expect(anon.details).toBe('Authorization: [redacted] and [redacted]');
    expect(anon.details).not.toContain(secret);
    expect(anon.userQuote).toBe('I pasted [redacted]');
    expect(JSON.stringify(anon)).not.toContain('unknown');
    const [grant] = await db.select().from(mcpGrants).where(eq(mcpGrants.userId, session.userId));
    if (!grant) throw new Error('Expected study grant');
    const [client] = await db.select().from(mcpClients).where(eq(mcpClients.id, grant.clientId));
    expect(study).toMatchObject({
      userId: session.userId,
      grantId: grant.id,
      clientName: client?.name,
      kind: 'friction',
      source: 'observed_friction',
      severity: 'minor',
    });
    expect(client?.name).toBe('Academy test reader');

    await db
      .update(mcpFeedback)
      .set({ createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000) })
      .where(eq(mcpFeedback.id, anon.id));
    const again = await send(publicClient, {
      kind: 'bug',
      source: 'explicit',
      summary,
    });
    expect(again.body.recorded).toBe(true);
    const publicRows = await db
      .select()
      .from(mcpFeedback)
      .where(and(eq(mcpFeedback.endpoint, 'public'), like(mcpFeedback.summary, `%${marker}%`)));
    expect(publicRows).toHaveLength(2);

    const since = new Date(Date.now() - 60_000);
    const until = new Date(Date.now() + 60_000);
    const response = await app.request(
      `/api/admin/stats?since=${since.toISOString()}&until=${until.toISOString()}`,
      { headers: { authorization: `Bearer ${statsToken}` } },
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      feedback: {
        total: number;
        explicit: number;
        observedFriction: number;
        uniqueUsers: number;
        byKind: Record<string, number>;
        items: {
          summary: string;
          endpoint: string;
          source: string;
          userId: string | null;
          displayName: string | null;
          email: string | null;
          authType: string | null;
          userQuote: string | null;
        }[];
      };
    };
    const stored = await db
      .select()
      .from(mcpFeedback)
      .where(and(gte(mcpFeedback.createdAt, since), lte(mcpFeedback.createdAt, until)));
    expect(body.feedback.total).toBe(stored.length);
    expect(body.feedback.explicit).toBe(stored.filter((row) => row.source === 'explicit').length);
    expect(body.feedback.observedFriction).toBe(
      stored.filter((row) => row.source === 'observed_friction').length,
    );
    expect(body.feedback.uniqueUsers).toBe(
      new Set(stored.flatMap((row) => (row.userId ? [row.userId] : []))).size,
    );
    expect(body.feedback.byKind.bug).toBe(stored.filter((row) => row.kind === 'bug').length);
    expect(body.feedback.byKind.friction).toBe(
      stored.filter((row) => row.kind === 'friction').length,
    );
    const studyItem = body.feedback.items.find(
      (item) => item.summary.includes(marker) && item.endpoint === 'study',
    );
    const publicItem = body.feedback.items.find(
      (item) =>
        item.endpoint === 'public' && item.summary === `Quiz failed for [redacted] ${marker}`,
    );
    expect(studyItem).toMatchObject({
      source: 'observed_friction',
      userId: session.userId,
      displayName: 'Learner',
      email: null,
      authType: 'guest',
    });
    expect(publicItem).toMatchObject({
      source: 'explicit',
      userId: null,
      displayName: null,
      email: null,
      authType: null,
      userQuote: null,
    });
  } finally {
    await publicClient.close();
    await studyClient.close();
  }
});

test('rate limit returns recorded false without isError', async () => {
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
  const ip = `203.0.113.10-${marker}`;
  const userKey = `${marker}-user`;
  await db.insert(requestBudgets).values([
    { key: `mcp-feedback:ip:${ip}`, count: 4, renewAt: new Date(Date.now() + 60 * 60 * 1000) },
    {
      key: `mcp-feedback:user:${userKey}`,
      count: 9,
      renewAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  ]);
  const loaded = () => content;
  const publicClient = await openDirect(
    createPublicLessonsMcp(loaded, { db, endpoint: 'public', rateLimitKey: ip }),
  );
  const studyClient = await openDirect(
    createPublicLessonsMcp(loaded, { db, endpoint: 'study', rateLimitKey: userKey }),
  );
  try {
    const fifth = await send(publicClient, {
      kind: 'other',
      source: 'explicit',
      summary: `public allowed ${marker}`,
    });
    expect(fifth.body).toEqual({ recorded: true, message: savedExplicit });
    const sixth = await send(publicClient, {
      kind: 'other',
      source: 'explicit',
      summary: `public blocked ${marker}`,
    });
    expect(sixth.isError).not.toBe(true);
    expect(sixth.body).toEqual({ recorded: false, message: unavailable });
    const tenth = await send(studyClient, {
      kind: 'confusion',
      source: 'observed_friction',
      summary: `study allowed ${marker}`,
    });
    expect(tenth.body).toEqual({ recorded: true, message: savedObserved });
    const eleventh = await send(studyClient, {
      kind: 'confusion',
      source: 'observed_friction',
      summary: `study blocked ${marker}`,
    });
    expect(eleventh.isError).not.toBe(true);
    expect(eleventh.body).toEqual({ recorded: false, message: unavailable });
    const blocked = await db
      .select()
      .from(mcpFeedback)
      .where(like(mcpFeedback.summary, `%blocked ${marker}%`));
    expect(blocked).toHaveLength(0);
    const allowed = await db
      .select()
      .from(mcpFeedback)
      .where(eq(mcpFeedback.summary, `public allowed ${marker}`));
    expect(JSON.stringify(allowed)).not.toContain(ip);
    expect(errors).toHaveBeenCalledWith('mcp feedback rate limited');
  } finally {
    await publicClient.close();
    await studyClient.close();
    errors.mockRestore();
  }
});

test('a database failure returns recorded false without isError', async () => {
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
  const client = await openDirect(
    createPublicLessonsMcp(() => content, {
      db: failingDb(),
      endpoint: 'public',
      rateLimitKey: `${marker}-db`,
    }),
  );
  try {
    const result = await send(client, {
      kind: 'bug',
      source: 'explicit',
      summary: `database down ${marker}`,
    });
    expect(result.isError).not.toBe(true);
    expect(result.body).toEqual({ recorded: false, message: unavailable });
    expect(errors).toHaveBeenCalledWith('mcp feedback save failed', 'insert failed');
  } finally {
    await client.close();
    errors.mockRestore();
  }
});

async function server() {
  return createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
}

async function openHttp(app: Awaited<ReturnType<typeof server>>, url: string) {
  return openTransport(new URL(url), async (input, init) => app.request(input, init));
}

async function openDirect(handler: ReturnType<typeof createPublicLessonsMcp>) {
  return openTransport(new URL('http://localhost/api/mcp'), async (input, init) =>
    handler.fetch(new Request(input, init)),
  );
}

async function openTransport(
  url: URL,
  fetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>,
) {
  const client = new Client({ name: 'academy-feedback-test', version: '1.0.0' });
  await client.connect(new StreamableHTTPClientTransport(url, { fetch }));
  return client;
}

async function send(
  client: Client,
  args: {
    kind: string;
    source: 'explicit' | 'observed_friction';
    summary: string;
    details?: string;
    user_quote?: string;
    severity?: 'minor' | 'major' | 'blocking';
    tool_name?: string;
    lesson_id?: string;
    course_id?: string;
  },
) {
  const result = await client.callTool({ name: 'send_feedback', arguments: args });
  const text = (result.content as { text: string }[])[0]?.text ?? '{}';
  return {
    isError: result.isError,
    body: JSON.parse(text) as { recorded: boolean; message: string },
    structured: result.structuredContent,
  };
}

function failingDb() {
  const budget = {
    values() {
      return budget;
    },
    onConflictDoUpdate() {
      return budget;
    },
    returning() {
      return Promise.resolve([{ key: 'ok' }]);
    },
  };
  const query = {
    from() {
      return query;
    },
    where() {
      return query;
    },
    limit() {
      return Promise.resolve([]);
    },
  };
  return {
    insert(table: unknown) {
      if (table === mcpFeedback) {
        return {
          values() {
            throw new Error('insert failed');
          },
        };
      }
      return budget;
    },
    select() {
      return query;
    },
  } as unknown as Database;
}
