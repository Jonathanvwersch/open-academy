import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadDecks } from '../../src/content/decks.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { reviewCards, reviewLogs, users } from '../../src/db/schema.js';
import { createTestGoogle, signInWithTestGoogle } from '../auth/google-fixture.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const google = await createTestGoogle();
const app = createApp({
  db,
  content: await loadContent('tests/fixtures/content'),
  decks: loadDecks('apps/api/tests/fixtures'),
  demo: { ttlHours: 24 },
  auth: google.auth,
  tutorProvider: null,
});
const subjects = [crypto.randomUUID(), crypto.randomUUID()];
const guests: string[] = [];
const deckId = 'example';
const items = [{ prompt: 'Hi', answer: 'Hello', level: 'A1' }];
afterAll(async () => {
  await removeTestConnections(db);
  await db.delete(users).where(inArray(users.googleSubject, subjects));
  await db.delete(users).where(inArray(users.id, guests));
  await db.$client.end();
});

async function browser() {
  let cookie = '';
  const client = new Client({ name: 'guest-decks', version: '1' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL('http://localhost/api/mcp'), {
      fetch: async (url, init) => {
        const headers = new Headers(init?.headers);
        if (cookie) headers.set('cookie', cookie);
        const response = await app.request(url, { ...init, headers });
        const issued = response.headers.getSetCookie().find((c) => c.startsWith('academy_demo='));
        if (issued) {
          expect(issued).toContain('HttpOnly');
          cookie = issued.split(';')[0];
          guests.push(cookie.split('=')[1]);
        }
        return response;
      },
    }),
  );
  await client.listTools();
  return { client, cookie: () => cookie };
}

test('public guests study only their own decks and first Google sign-in preserves the same cards', async () => {
  const a = await browser();
  const b = await browser();
  try {
    expect((await data(a.client, 'list_decks')).decks[0].started).toBe(false);
    expect(a.cookie()).toBe('');
    expect(await data(a.client, 'start_deck', { deckId, startLevel: 'A1' })).toMatchObject({
      unlocked: 10,
    });
    expect(a.cookie()).toContain('academy_demo=');
    const saved = await data(a.client, 'save_review_items', { deckId, items });
    expect(saved.saved).toBe(1);
    const custom = await data(a.client, 'save_review_items', { deckTitle: 'Mine', items });
    const { target } = await data(a.client, 'get_next_activity', { deckId });
    await data(b.client, 'start_deck', { deckId });
    expect((await call(b.client, 'submit_answer', { target, answer: 'Here' })).isError).toBe(true);
    expect(
      (await call(b.client, 'save_review_items', { deckId: custom.deckId, items })).isError,
    ).toBe(true);
    expect((await call(b.client, 'get_next_activity', { deckId: custom.deckId })).isError).toBe(
      true,
    );
    expect(await data(a.client, 'submit_answer', { target, answer: 'Here' })).toMatchObject({
      saved: true,
    });
    const cookie = await signInWithTestGoogle(app, google, subjects[0], a.cookie());
    const account = await (await connect(app, 'allow', cookie)).open();
    try {
      expect((await data(account, 'list_decks')).decks).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ deckId, unlocked: 11 }),
          expect.objectContaining({ deckId: custom.deckId, unlocked: 1 }),
        ]),
      );
      const [card] = await db
        .select()
        .from(reviewCards)
        .where(eq(reviewCards.id, target.activityId));
      expect(card).toMatchObject({ userId: a.cookie().split('=')[1], reps: 1 });
      expect(await db.select().from(reviewLogs).where(eq(reviewLogs.cardId, card.id))).toHaveLength(
        1,
      );
      expect((await data(a.client, 'list_decks')).decks).toMatchObject([{ started: false }]);
    } finally {
      await account.close();
    }
  } finally {
    await Promise.all([a.client.close(), b.client.close()]);
  }
});

test('existing Google account keeps its selection and FSRS on duplicate cards and receives guest logs and custom decks', async () => {
  const subject = subjects[1];
  const cookie = await signInWithTestGoogle(app, google, subject);
  const account = await (await connect(app, 'allow', cookie)).open();
  const connection = await connect(app);
  const guest = await connection.open();
  try {
    const selection = { deckId, startLevel: 'B1' };
    await data(account, 'start_deck', { ...selection, situation: 'travel' });
    await data(guest, 'start_deck', { deckId, startLevel: 'A2', situation: 'travel' });
    const mine = await data(account, 'save_review_items', { deckTitle: 'Mine', items });
    await data(guest, 'save_review_items', { deckTitle: 'mine', items });
    const other = await data(guest, 'save_review_items', { deckTitle: 'Other', items });
    const unique = await data(guest, 'get_next_activity', { deckId: other.deckId });
    await data(guest, 'submit_answer', { target: unique.target, answer: 'Hello' });
    const { target } = await data(account, 'get_next_activity', { deckId });
    await data(account, 'submit_answer', { target, answer: 'Here' });
    // The guest finishes ten unique A2 cards and the three shared B1 cards.
    for (let i = 0; i < 13; i++) {
      const turn = await data(guest, 'get_next_activity', { deckId });
      await data(guest, 'submit_answer', { target: turn.target, answer: 'Wrong' });
    }
    const card = async (id: string) =>
      (await db.select().from(reviewCards).where(eq(reviewCards.id, id)))[0];
    const before = await card(target.activityId);
    const custom = await card(unique.target.activityId);
    await signInWithTestGoogle(app, google, subject, connection.browser);
    expect(await card(target.activityId)).toEqual(before);
    expect(await card(custom.id)).toEqual({ ...custom, userId: before.userId });
    expect(
      await db.select().from(reviewLogs).where(eq(reviewLogs.cardId, target.activityId)),
    ).toHaveLength(2);
    expect(await db.select().from(reviewLogs).where(eq(reviewLogs.cardId, custom.id))).toHaveLength(
      1,
    );
    expect((await data(account, 'list_decks')).decks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          deckId,
          unlocked: 13,
          startLevel: 'B1',
          situation: 'travel',
          mastered: 1,
        }),
        expect.objectContaining({ deckId: mine.deckId, unlocked: 2 }),
        expect.objectContaining({ deckId: other.deckId, unlocked: 1 }),
      ]),
    );
    expect((await data(guest, 'list_decks')).decks).toMatchObject([{ started: false }]);
    expect((await call(guest, 'save_review_items', { deckId: other.deckId, items })).isError).toBe(
      true,
    );
  } finally {
    await Promise.all([account.close(), guest.close()]);
  }
});

test('public guest deck creation reports language issues before saving', async () => {
  const { client } = await browser();
  try {
    const result = await call(client, 'save_review_items', {
      deckTitle: 'Japanese',
      items: [{ prompt: 'Cat', answer: '猫' }],
    });
    expect(result.isError).toBe(true);
    expect(JSON.stringify(result.content)).toContain('Card 1 requires reading');
    expect((await data(client, 'list_decks')).decks).toHaveLength(1);
  } finally {
    await client.close();
  }
});
