import { and, desc, eq, lt, sql } from 'drizzle-orm';
import type { Hono } from 'hono';
import { z } from 'zod';
import { tutorMessages, tutorThreads } from '../../db/schema.js';
import type { ApiEnv, ApiServices } from '../../http/context.js';
import { registerTutorMessageRoutes } from './message-routes.js';
import { formatThreadTitle } from './thread-title.js';

const pageSize = z.coerce.number().int().min(1).max(100).optional();
const threadCursor = z.object({
  updated: z.iso.datetime(),
  created: z.iso.datetime(),
  id: z.uuid(),
});

function parseThreadCursor(before: string) {
  try {
    return threadCursor.parse(JSON.parse(Buffer.from(before, 'base64url').toString()));
  } catch {
    return undefined;
  }
}

export function registerTutorThreadRoutes(
  api: Hono<ApiEnv>,
  deps: Pick<ApiServices, 'db' | 'content' | 'tutor' | 'requestNow' | 'learner'> & {
    publicLessonsMcp?: string;
  },
) {
  const { db } = deps;
  const messageInThread = eq(tutorMessages.threadId, tutorThreads.id);
  const firstQuestion = () =>
    db
      .select({ content: tutorMessages.content })
      .from(tutorMessages)
      .where(and(messageInThread, eq(tutorMessages.role, 'user')))
      .orderBy(tutorMessages.seq)
      .limit(1);

  api.get('/tutor/status', (context) =>
    context.json({
      tutorEnabled: deps.tutor(context) !== null,
      publicLessonsMcp: deps.publicLessonsMcp,
    }),
  );
  api.get('/tutor/threads', async (c) => {
    const limit = pageSize.safeParse(c.req.header('X-History-Limit'));
    const before = c.req.query('before');
    const cursor = before && before.length <= 512 ? parseThreadCursor(before) : undefined;
    if (!limit.success || (before !== undefined && (!cursor || !limit.data)))
      return c.json({ error: 'Invalid history page' }, 400);
    c.header('Vary', 'X-History-Limit', { append: true });
    const query = db
      .select({
        id: tutorThreads.id,
        conceptId: tutorThreads.conceptId,
        updatedAt: tutorThreads.updatedAt,
        ...(limit.data
          ? {
              updated: sql<string>`to_char(${tutorThreads.updatedAt} at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
              created: sql<string>`to_char(${tutorThreads.createdAt} at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
            }
          : {}),
        messageCount: db.$count(tutorMessages, messageInThread),
        firstUserMessage: sql<string | null>`(${firstQuestion()})`,
      })
      .from(tutorThreads)
      .where(
        and(
          eq(tutorThreads.userId, c.get('userId')),
          cursor
            ? sql`(${tutorThreads.updatedAt}, ${tutorThreads.createdAt}, ${tutorThreads.id}) < (${cursor.updated}::timestamptz, ${cursor.created}::timestamptz, ${cursor.id}::uuid)`
            : undefined,
        ),
      )
      .orderBy(desc(tutorThreads.updatedAt), desc(tutorThreads.createdAt), desc(tutorThreads.id));
    const rows = await (limit.data ? query.limit(limit.data + 1) : query);
    if (limit.data && rows.length > limit.data) {
      rows.pop();
      const { updated, created, id } = rows[limit.data - 1];
      c.header(
        'X-Next-Cursor',
        Buffer.from(JSON.stringify({ updated, created, id })).toString('base64url'),
      );
    }
    const index = await deps.content(c);
    return c.json(
      rows.map((thread) => ({
        id: thread.id,
        conceptId: thread.conceptId,
        conceptTitle: thread.conceptId
          ? (index.conceptsById.get(thread.conceptId)?.title ?? thread.conceptId)
          : null,
        title: formatThreadTitle(thread.firstUserMessage),
        updatedAt: thread.updatedAt,
        messageCount: thread.messageCount,
        lastMessagePreview: thread.firstUserMessage?.slice(0, 140) ?? '',
      })),
    );
  });
  api.get('/tutor/threads/:id', async (c) => {
    if (!z.string().uuid().safeParse(c.req.param('id')).success)
      return c.json({ error: 'Thread not found' }, 404);
    const limit = pageSize.safeParse(c.req.header('X-History-Limit'));
    const before = c.req.query('before');
    if (
      !limit.success ||
      (before !== undefined &&
        (!limit.data || !/^\d{1,16}$/.test(before) || !Number.isSafeInteger(Number(before))))
    )
      return c.json({ error: 'Invalid history page' }, 400);
    c.header('Vary', 'X-History-Limit', { append: true });
    const [thread] = await db
      .select({
        id: tutorThreads.id,
        userId: tutorThreads.userId,
        conceptId: tutorThreads.conceptId,
        firstQuestion: sql<string | null>`(${firstQuestion()})`,
        createdAt: tutorThreads.createdAt,
        updatedAt: tutorThreads.updatedAt,
      })
      .from(tutorThreads)
      .where(and(eq(tutorThreads.id, c.req.param('id')), eq(tutorThreads.userId, c.get('userId'))))
      .limit(1);
    if (!thread) return c.json({ error: 'Thread not found' }, 404);
    const query = db
      .select({
        seq: tutorMessages.seq,
        id: tutorMessages.id,
        clientId: tutorMessages.clientId,
        role: tutorMessages.role,
        content: tutorMessages.content,
        createdAt: tutorMessages.createdAt,
      })
      .from(tutorMessages)
      .where(
        and(
          eq(tutorMessages.threadId, thread.id),
          before ? lt(tutorMessages.seq, Number(before)) : undefined,
        ),
      );
    const rows = limit.data
      ? await query.orderBy(desc(tutorMessages.seq)).limit(limit.data + 1)
      : await query.orderBy(tutorMessages.seq);
    if (limit.data && rows.length > limit.data) {
      rows.pop();
      c.header('X-Next-Cursor', String(rows[limit.data - 1].seq));
    }
    if (limit.data) rows.reverse();
    const { firstQuestion: titleSource, ...detail } = thread;
    return c.json({
      thread: {
        ...detail,
        title: formatThreadTitle(titleSource),
      },
      messages: rows.map(({ seq: _seq, ...message }) => message),
    });
  });
  registerTutorMessageRoutes(api, deps);
}
