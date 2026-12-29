import { randomUUID } from 'node:crypto';
import type { Client } from '@modelcontextprotocol/client';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { reviewCards, topicInterests, users } from '../../src/db/schema.js';
import { createTestGoogle, signInWithTestGoogle } from '../auth/google-fixture.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const google = createTestGoogle();
const content = loadContent('content');
const subjects: string[] = [];

afterAll(async () => {
  await removeTestConnections(db);
  await db.delete(users).where(inArray(users.googleSubject, subjects));
  await db.$client.end();
});

async function connection(signedIn = true) {
  const app = createApp({
    db,
    auth: (await google).auth,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  if (!signedIn) return connect(app);
  const subject = randomUUID();
  subjects.push(subject);
  const cookie = await signInWithTestGoogle(app, await google, subject);
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.googleSubject, subject));
  return { ...(await connect(app, 'allow', cookie)), userId: user.id };
}

async function script(client: Client) {
  const result = await call(client, 'get_started');
  expect(result.isError).not.toBe(true);
  return (result.structuredContent as { script: string }).script;
}

function interests(userId: string) {
  return db.select().from(topicInterests).where(eq(topicInterests.userId, userId));
}

test('a returning learner gets their latest missing topic until they start a course', async () => {
  const learner = await connection();
  const client = await learner.open();
  try {
    await data(client, 'list_courses');
    await data(client, 'list_lessons');
    expect((await call(client, 'list_lessons', { query: '   ' })).isError).toBe(true);
    await data(client, 'list_lessons', { query: 'vectors', offset: 9999 });
    for (const query of ['!!!', '1234', 'test']) await data(client, 'list_lessons', { query });
    expect(await interests(learner.userId)).toEqual([]);
    const match = await data(client, 'list_lessons', { query: 'Swahili' });
    expect(match.decks).toMatchObject([{ deckId: 'swahili' }]);
    expect(await interests(learner.userId)).toEqual([]);
    const result = await data(client, 'list_lessons', { query: 'icelandic' });
    expect(result.lessons).toEqual([]);
    expect(result.hint).toMatch(
      /no ready-made course.*Socratic chat.*custom course.*flashcards.*save_review_items/,
    );
    await data(client, 'list_lessons', { query: 'Finnish grammar' });
    await data(client, 'list_lessons', { query: ' Icelandic ' });
    expect((await interests(learner.userId)).map((row) => row.topic).sort()).toEqual([
      'Finnish grammar',
      'Icelandic',
    ]);
  } finally {
    await client.close();
  }
  const returning = await learner.open();
  const other = await (await connection()).open();
  try {
    for (const view of ['progress', 'plan']) {
      const progress = await data(returning, 'get_study_progress', { view });
      expect(progress.nextStep).toMatch(/Icelandic.*list_lessons.*Socratic chat/);
      expect(progress.nextStep).not.toContain('Ask what the learner wants');
      if (view === 'plan') {
        expect(progress.courseTitle).toBe('');
        expect(progress.nextLesson).toBeUndefined();
        expect(progress.next).toBeUndefined();
      }
    }
    expect(await script(returning)).toMatch(/Icelandic.*list_lessons.*Socratic chat/);
    expect(await script(other)).not.toContain('Icelandic');
    expect((await data(other, 'get_study_progress')).nextStep).not.toContain('Icelandic');
    await data(returning, 'start_course', { courseId: 'ml-foundations' });
    expect(await script(returning)).not.toContain('Icelandic');
    expect((await data(returning, 'get_study_progress')).nextStep).not.toContain('Icelandic');
  } finally {
    await returning.close();
    await other.close();
  }
});

test('a connected guest can search without saving interests', async () => {
  const guest = await connection(false);
  const client = await guest.open();
  try {
    await data(client, 'list_lessons', { query: 'Icelandic' });
    expect(await interests(guest.userId)).toEqual([]);
    expect(await script(client)).not.toContain('Icelandic');
  } finally {
    await client.close();
  }
});

test('default progress prioritizes due flashcards over a missing topic', async () => {
  const learner = await connection();
  const client = await learner.open();
  try {
    await data(client, 'list_lessons', { query: 'Icelandic' });
    const card = {
      prompt: 'How do you say thank you?',
      answer: 'Asante',
      explanation: 'A polite expression of thanks.',
    };
    await data(client, 'save_review_items', { items: [card] });
    expect((await data(client, 'get_study_progress')).nextStep).toContain('Icelandic');
    await db
      .update(reviewCards)
      .set({ dueAt: new Date(0) })
      .where(eq(reviewCards.userId, learner.userId));
    const progress = await data(client, 'get_study_progress');
    expect(progress.nextStep).not.toContain('Icelandic');
    expect(progress).toMatchObject({
      nextStep: expect.stringContaining('saved review'),
      next: 'get_next_activity',
      arguments: { reviewNow: true, reviewTopicId: expect.any(String) },
    });
    const turn = await data(client, progress.next, progress.arguments);
    expect(turn.question.prompt).toBe(card.prompt);
  } finally {
    await client.close();
  }
});
