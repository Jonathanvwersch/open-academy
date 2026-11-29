import { and, desc, eq, sql } from 'drizzle-orm';
import type { Hono } from 'hono';
import { z } from 'zod';
import { tutorMessages, tutorThreads } from '../../db/schema.js';
import type { ApiEnv, ApiServices } from '../../http/context.js';
import { registerTutorMessageRoutes } from './message-routes.js';

function threadTitleFromMessages() {
  const firstUserMessage = sql<
    string | null
  >`(array_agg(${tutorMessages.content} order by ${tutorMessages.seq}) filter (where ${tutorMessages.role} = 'user'))[1]`;
  const normalizedContent = sql<string | null>`nullif(
    btrim(regexp_replace(${firstUserMessage}, '[[:space:]]+', ' ', 'g')),
    ''
  )`;
  return sql<string>`coalesce(
    case
      when char_length(${normalizedContent}) > 80
        then left(${normalizedContent}, 79) || '…'
      else ${normalizedContent}
    end,
    'New chat'
  )`;
}

export function registerTutorThreadRoutes(
  api: Hono<ApiEnv>,
  deps: Pick<ApiServices, 'db' | 'content' | 'tutor' | 'requestNow' | 'learner'>,
) {
  const { db } = deps;
  api.get('/tutor/status', (context) =>
    context.json({ tutorEnabled: deps.tutor(context) !== null }),
  );
  api.get('/tutor/threads', async (c) => {
    const rows = await db
      .select({
        id: tutorThreads.id,
        conceptId: tutorThreads.conceptId,
        title: threadTitleFromMessages(),
        updatedAt: tutorThreads.updatedAt,
        messageCount: sql<number>`count(${tutorMessages.id})::int`,
        lastMessagePreview: sql<
          string | null
        >`(array_agg(${tutorMessages.content} order by ${tutorMessages.seq}) filter (where ${tutorMessages.role} = 'user'))[1]`,
      })
      .from(tutorThreads)
      .leftJoin(tutorMessages, eq(tutorMessages.threadId, tutorThreads.id))
      .where(eq(tutorThreads.userId, c.get('userId')))
      .groupBy(tutorThreads.id)
      .orderBy(desc(tutorThreads.updatedAt), desc(tutorThreads.createdAt));
    const index = await deps.content();
    return c.json(
      rows.map((thread) => ({
        id: thread.id,
        conceptId: thread.conceptId,
        conceptTitle: thread.conceptId
          ? (index.conceptsById.get(thread.conceptId)?.title ?? thread.conceptId)
          : null,
        title: thread.title,
        updatedAt: thread.updatedAt,
        messageCount: thread.messageCount,
        lastMessagePreview: thread.lastMessagePreview?.slice(0, 140) ?? '',
      })),
    );
  });
  api.get('/tutor/threads/:id', async (c) => {
    if (!z.string().uuid().safeParse(c.req.param('id')).success)
      return c.json({ error: 'Thread not found' }, 404);
    const [thread] = await db
      .select({
        id: tutorThreads.id,
        userId: tutorThreads.userId,
        conceptId: tutorThreads.conceptId,
        title: threadTitleFromMessages(),
        createdAt: tutorThreads.createdAt,
        updatedAt: tutorThreads.updatedAt,
      })
      .from(tutorThreads)
      .leftJoin(tutorMessages, eq(tutorMessages.threadId, tutorThreads.id))
      .where(and(eq(tutorThreads.id, c.req.param('id')), eq(tutorThreads.userId, c.get('userId'))))
      .groupBy(tutorThreads.id)
      .limit(1);
    if (!thread) return c.json({ error: 'Thread not found' }, 404);
    const messages = await db
      .select({
        id: tutorMessages.id,
        clientId: tutorMessages.clientId,
        role: tutorMessages.role,
        content: tutorMessages.content,
        createdAt: tutorMessages.createdAt,
      })
      .from(tutorMessages)
      .where(eq(tutorMessages.threadId, thread.id))
      .orderBy(tutorMessages.seq);
    return c.json({ thread, messages });
  });
  registerTutorMessageRoutes(api, deps);
}
