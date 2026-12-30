import { inArray } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { users } from '../../src/db/schema.js';
import { createTestGoogle, signInWithTestGoogle } from '../auth/google-fixture.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const google = await createTestGoogle();
const content = await loadContent('tests/fixtures/content');
const subjects: string[] = [];
afterAll(async () => {
  await removeTestConnections(db);
  await db.delete(users).where(inArray(users.googleSubject, subjects));
  await db.$client.end();
});
const lesson = {
  title: 'Map scales',
  objective: 'Read scales',
  explanation: 'Compare distances.',
  workedExample: 'One centimetre represents one metre.',
  questions: [
    {
      prompt: 'What does two represent?',
      options: ['Two metres', 'Ten metres'],
      correctIndex: 0,
      feedback: 'Use the ratio.',
    },
  ],
};
function setup(utc = false) {
  let now = new Date(utc ? '2026-06-01T23:59:00Z' : '2026-06-01T22:59:00Z');
  const app = createApp({
    db,
    content,
    auth: google.auth,
    authClock: () => now,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const subject = crypto.randomUUID();
  subjects.push(subject);
  return {
    app,
    login: (cookie = '') => signInWithTestGoogle(app, google, subject, cookie),
    tomorrow: () => {
      now = new Date(+now + 120000);
    },
  };
}

test.each([false, true])(
  'parallel saves give one usable offer and a next-day reminder with Google %s',
  async (signedIn) => {
    const { app, login, tomorrow } = setup(signedIn);
    const connection = await connect(app, 'allow', signedIn ? await login() : '');
    const client = await connection.open();
    try {
      const responses = await Promise.all(
        [3, 1, 2].map((position) =>
          call(client, 'save_private_lesson', {
            lesson: {
              ...lesson,
              series: { id: 'maps', title: 'Maps — Scale: practice', position },
            },
          }),
        ),
      );
      for (const response of responses) expect(response.isError).not.toBe(true);
      const offers = responses.filter(
        (r) => (r.structuredContent as { nextStep?: string }).nextStep,
      );
      expect(offers).toHaveLength(1);
      const first = offers[0].structuredContent as {
        nextStep: string;
        data: { id: string; revision: number };
      };
      const saved = first.data;
      expect(first).toMatchObject({
        next: 'read_lesson',
        arguments: { lessonId: saved.id },
        nextStep: expect.stringContaining('Want to try the first lesson now?'),
      });
      expect(first.nextStep).toContain(saved.id);
      expect(first.nextStep).not.toMatch(/[:—]/);
      expect(JSON.stringify(offers[0].content)).toContain('After the final save');
      expect((await call(client, 'read_lesson', { lessonId: saved.id })).isError).not.toBe(true);
      tomorrow();
      const back = await connection.open();
      try {
        expect(back.getInstructions()).toContain('3 new lessons ready in "Maps');
        for (const name of ['get_started', 'get_study_progress', 'list_courses']) {
          const result = await call(back, name);
          const body =
            name === 'get_study_progress'
              ? (result.structuredContent as { data: unknown }).data
              : result.structuredContent;
          expect(body).toMatchObject({
            next: 'read_lesson',
            arguments: { lessonId: saved.id },
            reviewSummary: {
              count: 0,
              due: false,
              message: expect.stringContaining('3 new lessons ready'),
            },
          });
        }
        expect(await data(back, 'get_started', { intent: 'create' })).not.toHaveProperty(
          'reviewSummary',
        );
        await data(back, 'update_study_settings', { reviewsEnabled: false });
        expect((await call(back, 'get_started')).structuredContent).not.toHaveProperty(
          'reviewSummary',
        );
        await data(back, 'update_study_settings', { reviewsEnabled: true });
        await data(back, 'answer_private_lesson', { ...saved, attempt: 1, option: 'A' });
        expect((await data(back, 'get_started')).reviewSummary).not.toHaveProperty('ready');
      } finally {
        await back.close();
      }
    } finally {
      await client.close();
    }
  },
);

test('authoring only suppresses saves and reconnect while a custom deck can start immediately', async () => {
  const { app, login } = setup(true);
  const client = await (await connect(app, 'allow', await login())).open();
  try {
    const items = [{ prompt: 'Hi', answer: 'Hello' }];
    const saved = await call(client, 'save_private_lesson', { lesson, authoringOnly: true });
    expect(saved.isError).not.toBe(true);
    expect(saved.structuredContent).not.toHaveProperty('nextStep');
    expect(
      await data(client, 'save_review_items', {
        items,
        deckTitle: 'For others',
        authoringOnly: true,
      }),
    ).not.toHaveProperty('nextStep');
    expect((await call(client, 'get_started')).structuredContent).not.toHaveProperty(
      'reviewSummary',
    );
    const deck = await data(client, 'save_review_items', { items, deckTitle: 'Greetings' });
    expect(deck.nextStep).toContain(deck.deckId);
    expect(deck.nextStep).toContain('Want to try the first card now?');
    expect(await data(client, 'get_started')).toMatchObject({
      next: 'get_next_activity',
      arguments: { deckId: deck.deckId },
    });
    expect(await data(client, deck.next, deck.arguments)).toHaveProperty('target');
  } finally {
    await client.close();
  }
});

test('due reviews keep priority and a failed first answer counts as started', async () => {
  const { app, tomorrow } = setup();
  const client = await (await connect(app)).open();
  try {
    const saved = await data(client, 'save_private_lesson', { lesson });
    await data(client, 'answer_private_lesson', { ...saved, attempt: 1, option: 'B' });
    tomorrow();
    expect((await data(client, 'get_started')).reviewSummary).not.toHaveProperty('ready');
    const other = await data(client, 'save_private_lesson', {
      lesson: { ...lesson, title: 'Contour lines' },
    });
    expect(await data(client, 'get_started')).toMatchObject({
      next: 'open_draft',
      arguments: { id: saved.id },
      reviewSummary: {
        count: 1,
        due: true,
        message: expect.stringContaining('Contour lines'),
        ready: { next: 'read_lesson', arguments: { lessonId: other.id } },
      },
    });
  } finally {
    await client.close();
  }
});

test('editing after an incorrect answer with reviews disabled preserves the cleared marker', async () => {
  const { app } = setup();
  const client = await (await connect(app)).open();
  try {
    await data(client, 'update_study_settings', { reviewsEnabled: false });
    let existing = await data(client, 'save_private_lesson', { lesson });
    await data(client, 'answer_private_lesson', { ...existing, attempt: 1, option: 'B' });
    await data(client, 'update_study_settings', { reviewsEnabled: true });
    for (const series of [undefined, { id: 'maps', position: 1, title: 'Maps' }]) {
      existing = await data(client, 'save_private_lesson', {
        existing,
        lesson: { ...lesson, series },
        authoringOnly: false,
      });
      expect((await call(client, 'get_started')).structuredContent).not.toHaveProperty(
        'reviewSummary.ready',
      );
    }
  } finally {
    await client.close();
  }
});

test.each([true, false])(
  'custom deck replays use the stored authoringOnly value of %s',
  async (authoringOnly) => {
    const { app } = setup();
    const client = await (await connect(app)).open();
    try {
      const args = {
        creationId: crypto.randomUUID(),
        deckTitle: 'Maps',
        items: [{ prompt: 'Hi', answer: 'Hello' }],
      };
      const original = await data(client, 'save_review_items', { ...args, authoringOnly });
      expect(Boolean(original.nextStep)).toBe(!authoringOnly);
      expect(
        await data(client, 'save_review_items', { ...args, authoringOnly: !authoringOnly }),
      ).toEqual(original);
    } finally {
      await client.close();
    }
  },
);

test('unstarted lesson edits retain omitted preferences and refresh series metadata', async () => {
  const { app } = setup();
  const client = await (await connect(app)).open();
  try {
    let existing = await data(client, 'save_private_lesson', { lesson });
    const edit = async (title: string, authoringOnly?: boolean) => {
      existing = await data(client, 'save_private_lesson', {
        existing,
        authoringOnly,
        lesson: { ...lesson, series: { id: 'maps', title, position: 1 } },
      });
      return (await call(client, 'get_started')).structuredContent;
    };
    expect(await edit('Maps', true)).not.toHaveProperty('reviewSummary.ready');
    expect(await edit('Atlas')).not.toHaveProperty('reviewSummary.ready');
    expect(await edit('Atlas', false)).toHaveProperty(
      'reviewSummary.ready.message',
      expect.stringContaining('Atlas'),
    );
    expect(await edit('Cartography')).toHaveProperty(
      'reviewSummary.ready.message',
      expect.stringContaining('Cartography'),
    );
  } finally {
    await client.close();
  }
});
