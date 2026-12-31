import { eq, inArray } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadDecks } from '../../src/content/decks.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { reviewItems } from '../../src/db/review-item-schema.js';
import { quizItems, quizRuns, users } from '../../src/db/schema.js';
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
    expect((await data(client, 'list_lessons', { query: 'Chinese' })).decks).toEqual([]);
    expect(await data(client, 'save_review_items', { deckTitle: 'Mine', items })).toMatchObject({
      saved: 1,
    });
    for (const extra of [{ reading: 'hi' }, { level: 'A1' }, { cardType: 'recognition' }]) {
      const result = await call(client, 'save_review_items', {
        items: [{ ...items[0], ...extra }],
      });
      expect(JSON.stringify(result.content)).toContain('Choose a deck for tagged cards');
    }
    expect(JSON.stringify(await call(client, 'start_deck', { deckId }))).toContain('list_decks');
    expect(JSON.stringify(await call(client, 'export_deck_anki', { deckId }))).toContain('Sign in');
  } finally {
    await client.close();
  }
});

test('one filtered subscription unlocks ten cards then advances on the final review', async () => {
  const app = server();
  const client = await signed(app);
  const other = await signed(app);
  try {
    const discovery = await data(client, 'list_lessons', { query: 'sample language' });
    expect(discovery.decks).toMatchObject([{ deckId, next: 'start_deck', arguments: { deckId } }]);
    const list = async () => (await data(client, 'list_decks')).decks;
    expect(await list()).toMatchObject([{ deckId, variant: 'en-US', total: 18, started: false }]);
    expect(JSON.stringify(await call(client, 'get_next_activity', { deckId }))).toContain(
      'start_deck',
    );
    expect(
      JSON.stringify(await call(client, 'get_next_activity', { deckId: 'klingon-999' })),
    ).toContain('Choose a deck from list_decks');
    const start = () =>
      data(client, 'start_deck', { deckId, startLevel: 'A2', situation: 'travel' });
    const [first, retry] = await Promise.all([start(), start()]);
    expect(first).toEqual({
      deckId,
      unlocked: 10,
      currentLevel: 'A2',
      startLevel: 'A2',
      situation: 'travel',
    });
    expect(retry).toEqual(first);
    const mismatch = await call(client, 'start_deck', { deckId, situation: 'shopping' });
    expect(mismatch.isError).toBe(true);
    const body = JSON.parse((mismatch.content[0] as { text: string }).text);
    expect(body).toMatchObject({ deckId, startLevel: 'A2', situation: 'travel' });
    expect(body.error).toMatch(/No cards match.*A2.*travel.*get_next_activity .*example/);
    expect(body.error).not.toMatch(/start_deck|[:—]/);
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
    expect(exported.tsv.split('\n').slice(0, 5)).toEqual([
      '#separator:tab',
      '#html:false',
      '#tags column:8',
      '#notetype column:9',
      '#columns:Front\tBack\tExplanation\tHint\tReading\tSentence\tSentenceTranslation\tTags\tNoteType',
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
        'level::A2 situation::travel type::cloze source::catalog grammar::adverb',
        'Cloze',
      ].join('\t'),
    );
    expect(exported.tsv).not.toMatch(/A1|greetings/);
    expect(exported.tsv).toContain(
      '"Say ""hi"" now"\t"Hello there"\t\t\t\t\t\tsource::custom\tBasic',
    );
    for (let i = 0; i < 10; i++) {
      const turn = await next({ deckId, level: 'A2', situation: 'travel' });
      expect(turn.question.prompt).toContain('A2');
      if (i === 9) expect(await list()).toMatchObject([{ unlocked: 11, mastered: 9 }]);
      const alternative = turn.question.hint === '(place)';
      if (alternative) expect(JSON.stringify(turn)).not.toContain('Right here');
      const grade = await data(client, 'submit_answer', {
        target: turn.target,
        answer: alternative ? ' RIGHT   here ' : 'Here',
      });
      expect(grade.correct).toBe(1);
    }
    expect(await list()).toMatchObject([
      { due: 4, currentLevel: 'B1', mastered: 10, total: 14, unlocked: 14 },
    ]);
    expect((await next({ deckId, level: 'B1' })).question.prompt).toContain('B1');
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
      { ...ref, total: 2, due: 2, source: 'custom' },
    ]);
    expect((await call(other, 'export_deck_anki', ref)).isError).toBe(true);
    expect((await call(other, 'save_review_items', { ...ref, items })).isError).toBe(true);
    const result = await data(client, 'export_deck_anki', ref);
    expect(result).toMatchObject({ title: 'My phrases', cardCount: 2 });
    expect(result.tsv.split('\n').slice(5)).toEqual(
      Array(2).fill('"Say ""hi"" now"\t"Hello there"\t\t\t\t\t\tsource::custom\tBasic'),
    );
  } finally {
    await client.close();
    await other.close();
  }
});

test('custom cards persist details for grading and safe Anki export', async () => {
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
    expect(result.tsv.split('\n').slice(5)).toEqual([
      [
        '"Open {{c1::the window::(noun)}}"',
        '"the window"',
        '"Use ""the"" here."',
        '"(noun)"',
        '"win dow"',
        '"Please open the window."',
        '"Abra a janela, por favor."',
        'level::A1 situation::daily-routine type::cloze source::custom grammar::noun',
        'Cloze',
      ].join('\t'),
    ]);
    const turn = await data(client, 'get_next_activity', { deckId });
    expect(turn.question).toEqual({
      id: turn.target.exerciseId,
      type: 'text',
      prompt: 'Open ___ (noun)',
      hint: card.hint,
      cardType: card.cardType,
    });
    expect(await data(client, 'get_next_activity', { deckId, reviewNow: true })).toEqual(turn);
    const { sessionId, activityId, exerciseId } = turn.target;
    expect(await data(client, 'get_review_status', { sessionId, activityId })).toEqual({
      reviewStatus: turn,
    });
    const args = { activityId, exerciseId, mode: 'review', stuck: true };
    const hint = await data(client, 'get_practice_hint', args);
    expect(hint).toMatchObject({ text: card.hint, revealedSolution: false });
    expect(hint).not.toHaveProperty('reading');
    expect(JSON.stringify(hint)).not.toContain('window');
    expect((await call(client, 'get_practice_hint', { ...args, stuck: false })).isError).toBe(true);
    expect(JSON.stringify(turn)).not.toContain('window');
    expect(
      await data(client, 'submit_answer', { target: turn.target, answer: ' A  WÍNDOW！' }),
    ).toMatchObject({
      correct: 1,
      correctAnswer: 'the window',
      reading: card.reading,
      sentence: card.sentence,
      sentenceTranslation: card.sentenceTranslation,
      explanation: card.explanation,
    });
    expect((await call(client, 'get_practice_hint', args)).isError).toBe(true);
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

test('mixed exports assign the matching Anki note type to every row', async () => {
  const client = await signed(server());
  try {
    await data(client, 'start_deck', { deckId });
    const { tsv, cardCount } = await data(client, 'export_deck_anki', { deckId });
    const rows = (tsv as string).split('\n').slice(5);
    expect(rows).toHaveLength(cardCount);
    const types = new Set<string>();
    for (const row of rows) {
      const cells = row.split('\t');
      expect(cells).toHaveLength(9);
      const type = cells[7].match(/type::(\w+)/)?.[1];
      if (!type) throw new Error('Missing card type');
      types.add(type);
      expect(cells[8]).toBe(type === 'cloze' ? 'Cloze' : 'Basic');
      expect(cells[0].includes('{{c1::')).toBe(type === 'cloze');
    }
    expect(types).toEqual(new Set(['cloze', 'recognition', 'production']));
  } finally {
    await client.close();
  }
});

test('missing catalog prevents exporting only the unlocked subset', async () => {
  const catalog = [...decks];
  const client = await signed(server(catalog));
  try {
    expect((await data(client, 'start_deck', { deckId })).unlocked).toBe(10);
    catalog.length = 0;
    const result = await call(client, 'export_deck_anki', { deckId });
    expect(result.isError).toBe(true);
    expect(JSON.stringify(result.content)).toContain('catalog deck is unavailable');
    expect(JSON.stringify(result.content)).not.toContain('tsv');
  } finally {
    await client.close();
  }
});

test('racing selections report the winner and reject conflicting retries', async () => {
  const client = await signed(server());
  try {
    const selections = [
      { deckId, startLevel: 'A2', situation: 'travel' },
      { deckId, startLevel: 'B1' },
    ];
    const results = await Promise.all(selections.map((args) => call(client, 'start_deck', args)));
    expect(results.filter((result) => result.isError)).toHaveLength(1);
    const winner = results.findIndex((result) => !result.isError);
    const args = selections[winner];
    const effective = { ...args, situation: args.situation ?? null };
    const saved = await data(client, 'start_deck', args);
    expect(saved).toMatchObject(effective);
    expect(results[winner].structuredContent).toEqual({ data: saved });
    const conflict = results[1 - winner];
    expect(JSON.parse((conflict.content as { text: string }[])[0].text)).toMatchObject({
      ...effective,
      error: `This deck already uses a different selection. It starts at ${args.startLevel} and covers ${args.situation ?? 'all situations'}. The selection cannot be changed. Call get_next_activity {deckId} with deckId set to ${deckId} to continue.`,
    });
    for (const change of [
      { startLevel: 'A1' },
      { situation: args.situation ? undefined : 'travel' },
    ]) {
      expect((await call(client, 'start_deck', { ...args, ...change })).isError).toBe(true);
    }
    expect((await data(client, 'list_decks')).decks).toMatchObject([
      { ...effective, unlocked: saved.unlocked },
    ]);
  } finally {
    await client.close();
  }
});

test('recall grades variants and withholds answers and example readings from clues', async () => {
  const app = server([]);
  const client = await signed(app);
  const other = await signed(app);
  try {
    const cases = [
      ['no', 'No.', 1],
      ['где туалет?', 'где туалет', 1],
      ['a commencé', 'a commence', 1],
      ['I cannot go', 'I can’t go!', 1],
      ['لَا', 'لا', 1],
      ['help', 'helped', 0],
      ['が', 'か', 0],
      ['.5', '5', 0],
      ['-.5', '.5', 0],
      ['お願いします', 'onegai shimasu', 1],
    ] as const;
    for (const [answer, submitted, correct] of cases) {
      const reading =
        answer === 'お願いします' ? 'おねがい します (Onegai shimasu) | full example' : undefined;
      const { deckId, dueAt } = await data(client, 'save_review_items', {
        deckTitle: answer,
        items: [
          {
            prompt: 'Translate',
            answer,
            reading,
            acceptedAnswers: reading ? ['onegai shimasu'] : undefined,
          },
        ],
      });
      expect(Date.parse(dueAt)).toBeLessThanOrEqual(Date.now());
      const { target, question } = await data(client, 'get_next_activity', { deckId });
      expect(question.reading).toBeUndefined();
      const { activityId, exerciseId } = target;
      const args = { activityId, exerciseId, mode: 'review', stuck: true };
      const hint = await data(client, 'get_practice_hint', args);
      expect(hint).toMatchObject({
        guidance: expect.stringContaining('dontRemember'),
        revealedSolution: false,
      });
      expect(hint.reading).toBeUndefined();
      expect((await call(other, 'get_practice_hint', args)).isError).toBe(true);
      expect(await data(client, 'submit_answer', { target, answer: submitted })).toMatchObject({
        correct,
        ...(reading ? { reading } : {}),
        graded_by: 'exact',
      });
    }
  } finally {
    await client.close();
    await other.close();
  }
});

test('Korean readings appear before grading only for recognition prompts', async () => {
  const client = await signed(server([]));
  try {
    const reading = 'joesonghamnida';
    for (const kind of ['recognition', 'production', 'cloze', 'missing-target']) {
      const cardType = kind === 'missing-target' ? 'recognition' : kind;
      const recognition = kind === 'recognition';
      const card = {
        cardType,
        reading,
        target: kind === 'missing-target' ? undefined : '죄송합니다',
        prompt: recognition ? '죄송합니다' : cardType === 'cloze' ? '정말 ___.' : 'I am sorry',
        answer: recognition ? 'I am sorry' : '죄송합니다',
        hint: '(formal)',
      };
      const { deckId } = await data(client, 'save_review_items', {
        deckTitle: kind,
        items: [card],
      });
      const turn = await data(client, 'get_next_activity', { deckId });
      const { sessionId, activityId, exerciseId } = turn.target;
      const status = await data(client, 'get_review_status', { sessionId, activityId });
      const hint = await data(client, 'get_practice_hint', {
        activityId,
        exerciseId,
        mode: 'review',
        stuck: true,
      });
      for (const clue of [turn.question, status.reviewStatus.question, hint]) {
        expect(clue.reading).toBe(recognition ? reading : undefined);
      }
      if (!recognition) expect(JSON.stringify([turn, status, hint])).not.toContain(reading);
      expect(
        await data(client, 'submit_answer', { target: turn.target, answer: card.answer }),
      ).toMatchObject({ correct: 1, reading });
    }
  } finally {
    await client.close();
  }
});

test('submit_answer resolves a saved deck UUID to its catalog grading policy', async () => {
  const card = { ...decks[0].cards[0], prompt: 'large', answer: 'groß', hint: 'gross' };
  const german = { ...decks[0], id: 'german', language: 'de', cards: [card] };
  const client = await signed(server([german]));
  try {
    await data(client, 'start_deck', { deckId: german.id });
    const turn = await data(client, 'get_next_activity', { deckId: german.id });
    expect(turn.question.prompt).toBe('large');
    const grade = await data(client, 'submit_answer', { target: turn.target, answer: 'gross' });
    expect(grade.correct).toBe(1);
  } finally {
    await client.close();
  }
});
