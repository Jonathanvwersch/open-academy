import { inArray } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadDecks } from '../../src/content/decks.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { users } from '../../src/db/schema.js';
import { createTestGoogle, signInWithTestGoogle } from '../auth/google-fixture.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const google = await createTestGoogle();
const content = await loadContent('tests/fixtures/content');
const decks = loadDecks('apps/api/tests/fixtures');
const subjects: string[] = [];
const server = (catalog = decks) =>
  createApp({
    db,
    content,
    decks: catalog,
    demo: { ttlHours: 24 },
    auth: google.auth,
    tutorProvider: null,
  });
async function signed(app: ReturnType<typeof server>) {
  const subject = crypto.randomUUID();
  subjects.push(subject);
  const cookie = await signInWithTestGoogle(app, google, subject);
  return (await connect(app, 'allow', cookie)).open();
}
afterAll(async () => {
  await removeTestConnections(db);
  await db.delete(users).where(inArray(users.googleSubject, subjects));
  await db.$client.end();
});
const deckId = 'example';
const items = [{ prompt: 'Say\t"hi"\nnow', answer: 'Hello\r\nthere' }];

test('empty catalogs and signed-in boundaries', async () => {
  const client = await (await connect(server([]))).open();
  try {
    expect(await data(client, 'list_decks')).toEqual({ decks: [] });
    expect((await call(client, 'save_review_items', { deckTitle: 'Mine', items })).isError).toBe(
      true,
    );
    for (const tool of ['start_deck', 'export_deck_anki']) {
      expect(JSON.stringify(await call(client, tool, { deckId }))).toContain('Sign in');
    }
  } finally {
    await client.close();
  }
});

test('one filtered subscription unlocks ten cards then advances on the final review', async () => {
  const app = server();
  const client = await signed(app);
  const other = await signed(app);
  try {
    const list = async () => (await data(client, 'list_decks')).decks;
    expect(await list()).toMatchObject([{ deckId, total: 18, started: false }]);
    const start = () =>
      data(client, 'start_deck', { deckId, startLevel: 'A2', situation: 'travel' });
    const [first, retry] = await Promise.all([start(), start()]);
    expect(first).toEqual({ deckId, unlocked: 10, currentLevel: 'A2' });
    expect(retry).toEqual(first);
    expect(await list()).toMatchObject([
      { started: true, unlocked: 10, total: 13, due: 10, mastered: 0 },
    ]);
    expect((await data(client, 'get_study_progress', { view: 'reviews' })).dueNow).toBe(10);
    const next = (args: Record<string, unknown>) => data(client, 'get_next_activity', args);
    for (const args of [{ level: 'A1' }, { level: 'B1' }, { situation: 'greetings' }]) {
      expect(await next({ deckId, ...args })).toMatchObject({ stage: 'no_due_cards' });
    }
    expect((await call(other, 'export_deck_anki', { deckId })).isError).toBe(true);
    expect((await call(other, 'save_review_items', { deckId, items })).isError).toBe(true);
    expect(await data(other, 'start_deck', { deckId, startLevel: 'B1' })).toMatchObject({
      unlocked: 3,
      currentLevel: 'B1',
    });
    expect((await data(other, 'export_deck_anki', { deckId })).cardCount).toBe(3);
    await data(client, 'save_review_items', { deckId, items });
    const exported = await data(client, 'export_deck_anki', { deckId });
    expect(exported.cardCount).toBe(14);
    expect(exported.tsv).toContain('B1 travel');
    expect(exported.tsv).not.toMatch(/A1|greetings/);
    expect(exported.tsv).toContain('"Say ""hi"" now"\t"Hello there"\tcustom');
    for (let i = 0; i < 10; i++) {
      const turn = await next({ deckId, level: 'A2', situation: 'travel' });
      expect(turn.question.prompt).toContain('A2');
      if (i === 9) expect(await list()).toMatchObject([{ unlocked: 11, mastered: 9 }]);
      const grade = await data(client, 'submit_answer', { target: turn.target, answer: 'Here' });
      expect(grade.correct).toBe(1);
    }
    expect(await list()).toMatchObject([
      { due: 3, currentLevel: 'B1', mastered: 10, total: 14, unlocked: 14 },
    ]);
    expect((await next({ deckId })).question.prompt).toContain('B1');
  } finally {
    await client.close();
    await other.close();
  }
});

test('custom decks reuse titles, isolate receipts and export only owned cards', async () => {
  const app = server([]);
  const client = await signed(app);
  const other = await signed(app);
  try {
    const args = { deckTitle: 'My phrases', creationId: crypto.randomUUID(), items };
    const saved = await data(client, 'save_review_items', args);
    expect(await data(client, 'save_review_items', args)).toEqual(saved);
    expect(
      (await call(client, 'save_review_items', { ...args, deckTitle: 'Different' })).isError,
    ).toBe(true);
    const ref = { deckId: saved.deckId };
    expect(
      await data(client, 'save_review_items', { deckTitle: 'my phrases', items }),
    ).toMatchObject(ref);
    expect((await data(client, 'list_decks')).decks).toMatchObject([
      { ...ref, total: 2, due: 0, source: 'custom' },
    ]);
    expect((await call(other, 'export_deck_anki', ref)).isError).toBe(true);
    expect((await call(other, 'save_review_items', { ...ref, items })).isError).toBe(true);
    const result = await data(client, 'export_deck_anki', ref);
    expect(result).toMatchObject({ title: 'My phrases', cardCount: 2 });
    expect(result.tsv.split('\n').slice(4)).toEqual(
      Array(2).fill('"Say ""hi"" now"\t"Hello there"\tcustom'),
    );
  } finally {
    await client.close();
    await other.close();
  }
});
