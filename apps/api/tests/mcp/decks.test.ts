import { eq, inArray } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadDecks } from '../../src/content/decks.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { reviewItems } from '../../src/db/review-item-schema.js';
import { quizItems, quizRuns, reviewCards, users } from '../../src/db/schema.js';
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
async function signed(app: ReturnType<typeof server>, subject = crypto.randomUUID()) {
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
    expect(await list()).toMatchObject([{ deckId, variant: 'en-US', total: 18, started: false }]);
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
    expect(exported.tsv.split('\n').slice(0, 4)).toEqual([
      '#separator:tab',
      '#html:false',
      '#tags column:8',
      '#columns:Front\tBack\tExplanation\tHint\tReading\tSentence\tSentenceTranslation\tTags',
    ]);
    expect(exported.tsv).toContain('level::B1 situation::travel type::cloze source::catalog');
    expect(exported.tsv).toContain('{{c1::Here}} Where is stop B1 number 2?');
    expect(exported.tsv).toContain(
      [
        '"{{c1::Here::(place)}} Where is stop A2 number 2?"',
        '"Here"',
        '"Point to the stop."',
        '"(place)"',
        '"heer"',
        '"Here is the right stop."',
        '"This is the right stop."',
        'level::A2 situation::travel type::cloze source::catalog',
      ].join('\t'),
    );
    expect(exported.tsv).not.toMatch(/A1|greetings/);
    expect(exported.tsv).toContain('"Say ""hi"" now"\t"Hello there"\t\t\t\t\t\tsource::custom');
    for (let i = 0; i < 10; i++) {
      const turn = await next({ deckId, level: 'A2', situation: 'travel' });
      expect(turn.question.prompt).toContain('A2');
      if (i === 9) expect(await list()).toMatchObject([{ unlocked: 11, mastered: 9 }]);
      const alternative = turn.question.prompt.includes('(place)');
      if (alternative) expect(JSON.stringify(turn)).not.toContain('Right here');
      const grade = await data(client, 'submit_answer', {
        target: turn.target,
        answer: alternative ? ' RIGHT   here ' : 'Here',
      });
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
      Array(2).fill('"Say ""hi"" now"\t"Hello there"\t\t\t\t\t\tsource::custom'),
    );
  } finally {
    await client.close();
    await other.close();
  }
});

test('custom cards persist details for grading and safe eight-column export', async () => {
  const client = await signed(server([]));
  try {
    const card = {
      prompt: 'Open ___',
      answer: 'the window',
      cardType: 'cloze',
      level: 'A1',
      situation: 'daily-routine',
      lemma: 'window',
      target: 'the window',
      acceptedAnswers: ['a window'],
      grammarTags: ['noun'],
      hint: '(noun)',
      reading: 'win\tdow',
      sentence: 'Please open the window.',
      sentenceTranslation: 'Abra a janela,\npor favor.',
      explanation: 'Use "the"\r\nhere.',
    };
    const { deckId } = await data(client, 'save_review_items', {
      deckTitle: 'Practice',
      items: [card],
    });
    const [saved] = await db.select().from(reviewItems).where(eq(reviewItems.deckId, deckId));
    expect(saved).toMatchObject(card);
    const result = await data(client, 'export_deck_anki', { deckId });
    expect(result.tsv.split('\n').slice(4)).toEqual([
      [
        '"Open {{c1::the window::(noun)}}"',
        '"the window"',
        '"Use ""the"" here."',
        '"(noun)"',
        '"win dow"',
        '"Please open the window."',
        '"Abra a janela, por favor."',
        'level::A1 situation::daily-routine type::cloze source::custom',
      ].join('\t'),
    ]);
    await db.update(reviewCards).set({ dueAt: new Date() }).where(eq(reviewCards.id, saved.cardId));
    const turn = await data(client, 'get_next_activity', { deckId });
    expect(turn.question.prompt).toBe('Open ___ (noun)');
    expect(JSON.stringify(turn)).not.toContain('window');
    expect(
      await data(client, 'submit_answer', { target: turn.target, answer: 'A WINDOW' }),
    ).toMatchObject({ correct: 1, correctAnswer: 'the window' });
  } finally {
    await client.close();
  }
});

test('explicit review filters leave an active timed quiz available for unfiltered study', async () => {
  const subject = crypto.randomUUID();
  const client = await signed(server(), subject);
  try {
    const [user] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.googleSubject, subject));
    const exercise = content.exercises.find((item) => item.type === 'mc');
    if (exercise?.type !== 'mc') throw new Error('Missing quiz exercise');
    const startedAt = new Date();
    const [run] = await db
      .insert(quizRuns)
      .values({
        userId: user.id,
        seed: 0,
        difficulty: 2,
        plannedMinutes: 5,
        startedAt,
        deadline: new Date(+startedAt + 300_000),
      })
      .returning();
    await db.insert(quizItems).values({
      runId: run.id,
      position: 0,
      conceptId: exercise.concept,
      question: { exercise, seed: 0, key: exercise.prompt },
    });
    await data(client, 'start_deck', { deckId, startLevel: 'B1' });
    for (const filter of [{ deckId }, { level: 'B1' }, { situation: 'travel' }]) {
      expect(await data(client, 'get_next_activity', filter)).toMatchObject({
        stage: 'question',
        kind: 'review',
      });
    }
    expect(await data(client, 'get_next_activity', { deckId, level: 'A1' })).toEqual({
      stage: 'no_due_cards',
      next: 'list_decks',
    });
    expect(await data(client, 'get_next_activity')).toMatchObject({
      stage: 'timed_quiz',
      quizId: run.id,
      quiz: { deadline: run.deadline.toISOString() },
    });
  } finally {
    await client.close();
  }
});
