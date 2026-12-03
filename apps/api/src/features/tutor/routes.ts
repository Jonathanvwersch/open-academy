import { and, desc, eq, sql } from 'drizzle-orm';
import type { Hono } from 'hono';
import { z } from 'zod';
import { tutorMessages, tutorThreads } from '../../db/schema.js';
import type { ApiEnv, ApiServices } from '../../http/context.js';
import { registerTutorMessageRoutes } from './message-routes.js';
import { formatThreadTitle } from './thread-title.js';

export function registerTutorThreadRoutes(
  api: Hono<ApiEnv>,
  deps: Pick<ApiServices, 'db' | 'content' | 'tutor' | 'requestNow' | 'learner'>,
) {
  const { db } = deps;
  api.get('/tutor/status', (context) =>
    context.json({ tutorEnabled: deps.tutor(context) !== null }),
  );
  api.get('/tutor/threads', async (c) => {
    const messageInThread = eq(tutorMessages.threadId, tutorThreads.id);
    const firstQuestion = db
      .select({ content: tutorMessages.content })
      .from(tutorMessages)
      .where(and(messageInThread, eq(tutorMessages.role, 'user')))
      .orderBy(tutorMessages.seq)
      .limit(1);
    const rows = await db
      .select({
        id: tutorThreads.id,
        conceptId: tutorThreads.conceptId,
        updatedAt: tutorThreads.updatedAt,
        messageCount: db.$count(tutorMessages, messageInThread),
        firstUserMessage: sql<string | null>`(${firstQuestion})`,
      })
      .from(tutorThreads)
      .where(eq(tutorThreads.userId, c.get('userId')))
      .orderBy(desc(tutorThreads.updatedAt), desc(tutorThreads.createdAt));
    const index = await deps.content();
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
    const [thread] = await db
      .select({
        id: tutorThreads.id,
        userId: tutorThreads.userId,
        conceptId: tutorThreads.conceptId,
        createdAt: tutorThreads.createdAt,
        updatedAt: tutorThreads.updatedAt,
      })
      .from(tutorThreads)
      .where(and(eq(tutorThreads.id, c.req.param('id')), eq(tutorThreads.userId, c.get('userId'))))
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
    return c.json({
      thread: {
        ...thread,
        title: formatThreadTitle(messages.find((message) => message.role === 'user')?.content),
      },
      messages,
    });
  });
  registerTutorMessageRoutes(api, deps);
}
