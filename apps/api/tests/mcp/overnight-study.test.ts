import {
  activityRow,
  sessionRow,
} from '@open-academy/engine/internal/store/learner-store.contract';
import { eq } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { attempts, sessionActivities, studySessions } from '../../src/db/schema.js';
import { connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const content = await loadContent('tests/fixtures/content');
afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

const ids = ['sl-check-target', 'vectors-fixture-1-basics', 'sl-classify-vs-regress'];
async function review(days: number, invalid = false, savedTarget?: 'second' | 'third') {
  let now = new Date('2026-06-01T22:59:00Z');
  const app = createApp({
    db,
    content,
    authClock: () => now,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const owner = await connect(app);
  const client = await owner.open();
  const start = new Date(+now - (days - 1) * 86_400_000);
  const [{ id: sessionId }] = await db
    .insert(studySessions)
    .values({
      ...sessionRow(start),
      userId: owner.userId,
      channel: 'mcp',
    })
    .returning();
  const [{ id: activityId }] = await db
    .insert(sessionActivities)
    .values({
      ...activityRow(0, {
        kind: 'review',
        status: 'in_progress',
        conceptId: null,
        exerciseIds: ids,
      }),
      sessionId,
    })
    .returning();
  const first = await data(client, 'get_next_activity', { sessionId });
  const tomorrow = new Date('2026-06-01T23:01:00Z');
  if (savedTarget) now = new Date(+now + 15_000);
  const second = await data(client, 'submit_answer', { target: first.target, answer: 'a' });
  if (savedTarget === 'second') now = tomorrow;
  const third = await data(client, 'submit_answer', { target: second.target, answer: 'a' });
  expect(third.questionNumber).toBe(3);
  if (invalid)
    await db
      .update(sessionActivities)
      .set({ exerciseIds: [...ids, 'retired'] })
      .where(eq(sessionActivities.id, activityId));
  now = tomorrow;
  return { client, sessionId, activityId, third };
}

test.each([1, 7, 8])(
  'implicit review after %i local days keeps the first unanswered question',
  async (days) => {
    const { client, sessionId, activityId, third } = await review(days);
    try {
      const turn = await data(client, 'get_next_activity');
      expect(turn).toMatchObject({
        questionNumber: 3,
        activityId,
        question: third.question,
        target: { exerciseId: ids[2] },
      });
      if (days <= 7) {
        expect(turn.sessionId).toBe(sessionId);
        expect(turn.resumeMessage).toBe(
          days === 1
            ? 'Picking up your unfinished review from yesterday.'
            : 'Picking up your unfinished review.',
        );
      } else {
        expect(turn.sessionId).not.toBe(sessionId);
        expect(turn.resumeMessage).toContain('new session');
        expect(await data(client, 'get_next_activity', { sessionId })).toMatchObject({
          stage: 'session_ended',
          status: 'abandoned',
        });
      }
      const again = await data(client, 'get_next_activity');
      expect(again.target).toEqual(turn.target);
      expect(again.resumeMessage).toBeUndefined();
      await data(client, 'submit_answer', { target: turn.target, answer: ['a', 'c'] });
      if (days === 1) {
        await data(client, 'get_next_activity');
        expect(
          await db.select().from(studySessions).where(eq(studySessions.id, sessionId)),
        ).toMatchObject([{ status: 'completed', activeSeconds: 0 }]);
      }
      expect(
        await db.select().from(attempts).where(eq(attempts.activityId, activityId)),
      ).toHaveLength(3);
    } finally {
      await client.close();
    }
  },
);

test('retired content carries surviving unanswered questions into a new session', async () => {
  const { client, sessionId, third } = await review(1, true);
  try {
    const turn = await data(client, 'get_next_activity');
    expect(turn.sessionId).not.toBe(sessionId);
    expect(turn.question).toEqual(third.question);
    expect(turn.resumeMessage).toContain('new session');
    expect((await data(client, 'get_next_activity')).sessionId).toBe(turn.sessionId);
  } finally {
    await client.close();
  }
});

test('explicit session and deck requests bypass overnight selection', async () => {
  const { client, sessionId, third } = await review(8);
  try {
    expect(await data(client, 'get_next_activity', { sessionId })).toMatchObject({
      sessionId,
      target: third.target,
    });
    const { deckId } = await data(client, 'save_review_items', {
      deckTitle: 'Arithmetic',
      items: [{ prompt: 'Two plus three', answer: '5' }],
    });
    const deck = await data(client, 'get_next_activity', { deckId });
    expect(deck.question.prompt).toBe('Two plus three');
    expect(deck.sessionId).not.toBe(sessionId);
    expect(deck.resumeMessage).toBeUndefined();
  } finally {
    await client.close();
  }
});

test('a newly selected course takes precedence over the previous review', async () => {
  const { client, sessionId } = await review(1);
  try {
    await data(client, 'start_course', { courseId: 'fixture-course' });
    const turn = await data(client, 'get_next_activity');
    expect(turn.sessionId).not.toBe(sessionId);
    expect(turn.activityId).toEqual(expect.any(String));
    expect(
      await db.select().from(studySessions).where(eq(studySessions.id, sessionId)),
    ).toMatchObject([{ status: 'abandoned' }]);
    expect(turn.resumeMessage).toBeUndefined();
  } finally {
    await client.close();
  }
});

test.each(['second', 'third'] as const)(
  'a saved %s answer before implicit resume excludes the overnight gap',
  async (savedTarget) => {
    const { client, sessionId, third } = await review(1, false, savedTarget);
    try {
      if (savedTarget === 'third')
        await data(client, 'submit_answer', { target: third.target, answer: ['a', 'c'] });
      const turn = await data(client, 'get_next_activity');
      if (savedTarget === 'second') expect(turn.target).toEqual(third.target);
      else expect(turn.stage).toBe('session_complete');
      expect(
        await db.select().from(studySessions).where(eq(studySessions.id, sessionId)),
      ).toMatchObject([
        { activeSeconds: 15, status: savedTarget === 'second' ? 'active' : 'completed' },
      ]);
    } finally {
      await client.close();
    }
  },
);
