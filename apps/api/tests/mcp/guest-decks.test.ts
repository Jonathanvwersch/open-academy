import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadDecks } from '../../src/content/decks.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { reviewItems } from '../../src/db/review-item-schema.js';
import { lessonRuns, reviewCards, reviewLogs, users } from '../../src/db/schema.js';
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
const subjects = Array.from({ length: 3 }, () => crypto.randomUUID());
const guests: string[] = [];
const deckId = 'example';
const items = [{ prompt: 'Hi', answer: 'Hello', level: 'A1' }];
afterAll(async () => {
  await removeTestConnections(db);
  await db.delete(users).where(inArray(users.googleSubject, subjects));
  await db.delete(users).where(inArray(users.id, guests));
  await db.$client.end();
});

async function browser(cookie = '') {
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
  return {
    client,
    cookie: () => cookie,
    setCookie: (value: string) => {
      cookie = value;
    },
  };
}

test('invalid guest cards explain field corrections before creating a session', async () => {
  const guest = await browser();
  try {
    const result = await call(guest.client, 'save_review_items', {
      deckTitle: 'Mine',
      items: [
        { prompt: 'Hello', answer: 'Hi', skillId: 'greet', cardType: 'cloze', sentence: 'Hi' },
      ],
    });
    expect(result.isError).toBe(true);
    for (const hint of [
      'skillId',
      'diagnosticId',
      '___ blank',
      '4 to 12 words',
      'save_review_items {deckTitle, items}',
    ]) {
      expect(result.content[0]).toMatchObject({ text: expect.stringContaining(hint) });
    }
    const forgotten = await call(guest.client, 'submit_answer', {
      target: { kind: 'starter_card', deckId, cardId: 'first' },
      dontRemember: true,
      answer: '',
    });
    expect(forgotten.isError).toBe(true);
    expect(forgotten.content[0]).toMatchObject({
      text: expect.stringMatching(
        /submit_answer \{target, answer\}.*dontRemember.*true.*omit answer/,
      ),
    });
    expect(guest.cookie()).toBe('');
  } finally {
    await guest.client.close();
  }
});

test('empty public activity calls resume only a single owned deck', async () => {
  const guest = await browser();
  const { client } = guest;
  async function expectChoice() {
    const result = await call(client, 'get_next_activity', {});
    expect(result.isError).toBe(true);
    expect(result.content[0]).toMatchObject({
      text: expect.stringMatching(
        /list_decks .*get_next_activity \{deckId\}.*start_deck \{deckId\}.*get_started \{topic\}/,
      ),
    });
  }
  try {
    const tool = (await client.listTools()).tools.find(({ name }) => name === 'get_next_activity');
    expect(tool?.inputSchema.required ?? []).not.toContain('deckId');
    await expectChoice();
    for (const [name, args] of [
      ['get_next_activity', { deckId: 123 }],
      ['start_deck', {}],
      ['update_study_settings', {}],
      ['save_review_items', { items }],
      ['submit_answer', { target: { kind: 'starter_card', deckId, cardId: 'first' } }],
      ['send_feedback', {}],
    ] as const) {
      const result = await call(client, name, args);
      expect(result.isError, name).toBe(true);
      expect(result.content[0]).toMatchObject({ text: expect.stringContaining(`${name} {`) });
      expect(result.content[0]).toMatchObject({
        text: expect.not.stringMatching(/[:—]|validation error|Invalid arguments/),
      });
    }
    expect(guest.cookie()).toBe('');
    await data(client, 'update_study_settings', { reviewsEnabled: true });
    await expectChoice();
    await data(client, 'start_deck', { deckId });
    const { target } = await data(client, 'get_next_activity', { deckId });
    expect((await data(client, 'get_next_activity')).target).toEqual(target);
    await data(client, 'save_review_items', { deckTitle: 'Mine', items });
    await expectChoice();
  } finally {
    await client.close();
  }
});

test('public guests study only their own decks and first Google sign-in preserves the same cards', async () => {
  const a = await browser();
  const b = await browser();
  try {
    expect((await data(a.client, 'list_decks')).decks[0].started).toBe(false);
    const empty = await call(a.client, 'start_deck', { deckId, situation: 'shopping' });
    expect(empty.isError).toBe(true);
    expect(JSON.stringify(empty.content)).toContain('Call start_deck {deckId}');
    expect((await data(a.client, 'list_decks')).decks[0].started).toBe(false);
    expect(a.cookie()).toBe('');
    expect(await data(a.client, 'start_deck', { deckId, startLevel: 'A1' })).toMatchObject({
      unlocked: 10,
    });
    expect(a.cookie()).toContain('academy_demo=');
    const conflict = await call(a.client, 'start_deck', { deckId, startLevel: 'A2' });
    expect(conflict.isError).toBe(true);
    const message = JSON.parse((conflict.content[0] as { text: string }).text).error;
    expect(message).toMatch(/A1.*all situations.*get_next_activity \{deckId\}.*example/);
    expect(message).not.toMatch(/[:—]/);
    const saved = await data(a.client, 'save_review_items', { deckId, items });
    expect(saved.saved).toBe(1);
    const custom = await data(a.client, 'save_review_items', { deckTitle: 'Mine', items });
    expect(custom.nextStep).toContain(`get_next_activity with deckId ${custom.deckId}`);
    expect(await data(a.client, custom.next, custom.arguments)).toHaveProperty('target');
    const { target } = await data(a.client, 'get_next_activity', { deckId });
    await data(b.client, 'start_deck', { deckId });
    expect((await call(b.client, 'submit_answer', { target, answer: 'Here' })).isError).toBe(true);
    expect(
      (await call(b.client, 'save_review_items', { deckId: custom.deckId, items })).isError,
    ).toBe(true);
    expect((await call(b.client, 'get_next_activity', { deckId: custom.deckId })).isError).toBe(
      true,
    );
    const grade = await data(a.client, 'submit_answer', { target, answer: 'Here' });
    expect(grade).toMatchObject({
      saved: true,
      reviewDisclosure: expect.stringContaining('stop reviews'),
      reviewSummary: { dueAt: grade.nextReviewAt, count: 1 },
    });
    expect(await data(a.client, 'end_session')).toMatchObject({
      reviewSummary: grade.reviewSummary,
      reviewInstruction: expect.stringContaining('Tell the learner'),
    });
    const returning = await browser(a.cookie());
    try {
      expect(returning.client.getInstructions()).toContain(grade.reviewSummary.message);
      expect((await data(returning.client, 'get_study_progress')).reviewSummary).toMatchObject({
        ...grade.reviewSummary,
        message: expect.stringContaining('1 new card ready in "Mine"'),
        ready: { next: 'get_next_activity', arguments: { deckId: custom.deckId } },
      });
    } finally {
      await returning.client.close();
    }
    const cookie = await signInWithTestGoogle(app, google, subjects[0], a.cookie());
    const account = await (await connect(app, 'allow', cookie)).open();
    try {
      expect((await data(account, 'end_session')).reviewSummary).toEqual(grade.reviewSummary);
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

test('public deck hints distinguish new sessions from returning cookies and reject lost sessions', async () => {
  const a = await browser();
  const hint =
    'Deck progress is saved only if your app keeps the session cookie. To keep it reliably, connect to the study server or sign in.';
  try {
    expect((await data(a.client, 'list_decks')).hint).toBe(hint);
    expect((await data(a.client, 'list_decks', { query: 'example' })).hint).toContain(hint);
    expect(a.cookie()).toBe('');
    const started = await call(a.client, 'start_deck', { deckId });
    expect(started.structuredContent).toMatchObject({ hint, unlocked: 10 });
    expect(JSON.stringify(started.content)).toContain(hint);
    const cookie = a.cookie();
    expect(await data(a.client, 'start_deck', { deckId })).not.toHaveProperty('hint');
    const { target } = await data(a.client, 'get_next_activity', { deckId });
    for (const lost of ['', 'academy_demo=invalid', `academy_demo=${crypto.randomUUID()}`]) {
      a.setCookie(lost);
      for (const [name, args] of [
        ['get_next_activity', { deckId }],
        ['submit_answer', { target, answer: 'Here' }],
        ['save_review_items', { deckId, items }],
      ] as const) {
        const failed = await call(a.client, name, args);
        expect(failed.isError).toBe(true);
        expect(failed.content).toEqual([
          {
            type: 'text',
            text: expect.stringContaining(
              'No guest session was found. Progress won’t be saved on this connection. Connect to the study server or sign in to keep it.',
            ),
          },
        ]);
        expect(failed.structuredContent).toBeUndefined();
        expect(a.cookie()).toBe(lost);
      }
    }
    expect(
      await db.select().from(reviewLogs).where(eq(reviewLogs.cardId, target.activityId)),
    ).toHaveLength(0);
    expect(await data(a.client, 'start_deck', { deckId })).toMatchObject({ hint });
    expect(a.cookie()).not.toBe(cookie);
    a.setCookie(cookie);
    expect((await data(a.client, 'get_next_activity', { deckId })).target).toEqual(target);
    const grade = await data(a.client, 'submit_answer', { target, answer: 'Here' });
    expect(grade).toMatchObject({
      saved: true,
      reviewDisclosure: expect.stringContaining('stop reviews'),
      reviewSummary: { dueAt: grade.nextReviewAt, count: 1 },
    });
    expect(await data(a.client, 'end_session')).toMatchObject({
      reviewSummary: grade.reviewSummary,
      reviewInstruction: expect.stringContaining('Tell the learner'),
    });
  } finally {
    await a.client.close();
  }
});

test.each(['signin', 'explicit switch'])(
  '%s keeps account selection and FSRS on duplicate cards and receives guest logs and custom decks',
  async (mode) => {
    const subject = subjects[mode === 'signin' ? 1 : 2];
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
      const { diagnosticId } = await data(guest, 'save_skill_diagnostic', {
        topic: 'Greetings',
        skills: ['greet', 'ask', 'reply', 'thank'].map((id) => ({ id, label: id })),
        probes: [{ skillIds: ['greet'], demonstrates: 1, result: 'unknown', help: 'none' }],
      });
      const other = await data(guest, 'save_review_items', {
        deckTitle: 'Other',
        items: [{ ...items[0], topic: 'Greetings', diagnosticId, skillId: 'greet' }],
      });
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
      const diagnostic = async () =>
        (await db.select().from(reviewItems).where(eq(reviewItems.cardId, custom.id)))[0];
      expect(await diagnostic()).toMatchObject({ diagnosticId, skillId: 'greet' });
      if (mode === 'signin') {
        await signInWithTestGoogle(app, google, subject, connection.browser);
      } else {
        const [lesson] = await db
          .insert(lessonRuns)
          .values({
            userId: custom.userId,
            conceptId: 'what-is-ml',
            status: 'completed',
            completedAt: new Date(),
          })
          .returning();
        const challenge = await app.request('/api/auth/google/challenge', { method: 'POST' });
        const { nonce } = await challenge.json();
        const credential = await google.token(nonce, subject);
        const submit = (intent: 'save' | 'signin') =>
          app.request('/api/auth/google', {
            method: 'POST',
            headers: {
              cookie: [challenge.headers.getSetCookie()[0].split(';')[0], connection.browser].join(
                '; ',
              ),
              'content-type': 'application/json',
            },
            body: JSON.stringify({
              nonce,
              credential,
              intent,
              lessonId: intent === 'save' ? lesson.id : undefined,
            }),
          });
        const conflict = await submit('save');
        expect(conflict.status).toBe(409);
        expect(await conflict.json()).toMatchObject({ code: 'existing_account' });
        expect(await card(custom.id)).toEqual(custom);
        expect(
          await db.select().from(reviewLogs).where(eq(reviewLogs.cardId, target.activityId)),
        ).toHaveLength(1);
        const switched = await submit('signin');
        expect(await switched.json()).toEqual({ ok: true, switchedLearner: true });
        expect(
          (await db.select().from(lessonRuns).where(eq(lessonRuns.id, lesson.id)))[0].userId,
        ).toBe(custom.userId);
      }
      expect(await diagnostic()).toMatchObject({ diagnosticId: null, skillId: null });
      expect(await card(target.activityId)).toEqual(before);
      expect(await card(custom.id)).toEqual({ ...custom, userId: before.userId });
      expect(
        await db.select().from(reviewLogs).where(eq(reviewLogs.cardId, target.activityId)),
      ).toHaveLength(2);
      expect(
        await db.select().from(reviewLogs).where(eq(reviewLogs.cardId, custom.id)),
      ).toHaveLength(1);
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
      expect(
        (await call(guest, 'save_review_items', { deckId: other.deckId, items })).isError,
      ).toBe(true);
    } finally {
      await Promise.all([account.close(), guest.close()]);
    }
  },
);

test('public retries identify new errors in the main message before saving once', async () => {
  const guest = await browser();
  const { client } = guest;
  const args = { deckTitle: 'Japanese', creationId: crypto.randomUUID() };
  const cat = { prompt: 'Cat', answer: '猫', reading: 'neko' };
  const dog = { prompt: 'Dog', answer: '犬', reading: 'inu' };
  async function reject(items: object[]) {
    const result = await call(client, 'save_review_items', { ...args, items });
    expect(result.isError).toBe(true);
    const text = (result.content[0] as { text: string }).text;
    const message = text.startsWith('{') ? JSON.parse(text).error : text;
    expect(message).toContain('save_review_items {deckTitle, items}');
    expect(message).toContain('Reuse creationId');
    expect(message).not.toMatch(/[:—]|sensitive|Fix these cards/);
    return message;
  }
  try {
    const schema = await reject([
      { ...cat, sentence: '短い' },
      { ...dog, level: 'C2' },
    ]);
    expect(schema).toContain(
      'Check items.0.sentence. Use a complete sentence of 4 to 12 words on one line.',
    );
    expect(schema).toContain('Check items.1.level. “C2”');
    expect(guest.cookie()).toBe('');
    expect(
      await reject([cat, { ...dog, reading: undefined, hint: 'sensitive@example.com ж' }]),
    ).toMatch(/Check items.1.reading.*Check items.1.hint/);
    expect(await reject([{ ...cat, hint: '猫' }, dog])).toContain('Check items.0.hint.');
    expect(await reject([cat, cat])).toContain('Check items.1.prompt.');
    expect((await data(client, 'list_decks')).decks).toHaveLength(1);
    expect(await data(client, 'save_review_items', { ...args, items: [cat, dog] })).toMatchObject({
      saved: 2,
    });
  } finally {
    await client.close();
  }
});

test('public onboarding previews lessons and deck aliases without creating a guest until a card is answered', async () => {
  const guest = await browser();
  const start = async (topic: string, intent = 'learn') => {
    const result = await call(guest.client, 'get_started', { topic, intent });
    expect(result.isError).not.toBe(true);
    return result.structuredContent as Record<string, unknown>;
  };
  try {
    expect(await start('vectors')).toMatchObject({
      explanation: expect.stringContaining('ordered list'),
      question: expect.objectContaining({ prompt: expect.any(String) }),
      script: expect.stringContaining('not saved'),
    });
    expect(await start('ROS 2')).toMatchObject({
      script: expect.stringMatching(/one easy question.*ROS 2.*not saved/),
    });
    const browse = await start('sample language', 'browse');
    expect(browse.decks).toMatchObject([{ deckId }]);
    expect(browse).not.toHaveProperty('target');
    const card = await start('sample language');
    expect(card.target).toMatchObject({ kind: 'starter_card', deckId });
    expect(guest.cookie()).toBe('');
    expect(
      await data(guest.client, 'submit_answer', { target: card.target, answer: 'Here' }),
    ).toMatchObject({
      saved: true,
      status: 'graded',
      hint: expect.stringContaining('session cookie'),
    });
    expect(await start('sample language')).toMatchObject({
      next: 'get_next_activity',
      arguments: { deckId },
    });
    expect(guest.cookie()).toContain('academy_demo=');
    expect(
      (await call(guest.client, 'submit_answer', { target: card.target, answer: 'Here' })).isError,
    ).toBe(true);
  } finally {
    await guest.client.close();
  }
});

test.each([{ startLevel: 'A2' }, { situation: 'travel' }])(
  'onboarding resumes a saved deck selection %o',
  async (selection) => {
    const { client } = await browser();
    try {
      await data(client, 'start_deck', { deckId, ...selection });
      const result = await call(client, 'get_started', { topic: 'sample language' });
      expect(result.structuredContent).toMatchObject({
        next: 'get_next_activity',
        arguments: { deckId },
      });
      expect(result.structuredContent).not.toHaveProperty('target');
      expect((await data(client, 'list_decks')).decks).toMatchObject([{ ...selection }]);
    } finally {
      await client.close();
    }
  },
);
