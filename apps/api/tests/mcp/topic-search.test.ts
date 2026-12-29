import { randomUUID } from 'node:crypto';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { eq } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { users } from '../../src/db/schema.js';
import { createTestGoogle, signInWithTestGoogle } from '../auth/google-fixture.js';
import { connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const subject = randomUUID();
afterAll(async () => {
  await removeTestConnections(db);
  await db.delete(users).where(eq(users.googleSubject, subject));
  await db.$client.end();
});

test('public and study searches share the catalog and recommend only available actions', async () => {
  const google = await createTestGoogle();
  const content = await loadContent('tests/fixtures/content');
  const course = content.courses[0];
  course.title = 'Chinese conversation';
  course.description = 'Calligraphy';
  const app = createApp({
    db,
    content,
    auth: google.auth,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const browser = new Client({ name: 'topic-test', version: '1' });
  await browser.connect(
    new StreamableHTTPClientTransport(new URL('http://localhost/api/mcp'), {
      fetch: async (input, init) => app.request(input, init),
    }),
  );
  await browser.listTools();
  const guest = await (await connect(app)).open();
  const cookie = await signInWithTestGoogle(app, google, subject);
  const account = await (await connect(app, 'allow', cookie)).open();
  try {
    await data(account, 'save_course_draft', { title: 'Secret Chinese course', files: {} });
    for (const tool of ['list_courses', 'list_lessons', 'list_decks']) {
      for (const query of [
        '中文',
        'learn Chinese',
        'mandarin',
        'español',
        'calligraphy',
        'underwater basket weaving',
      ]) {
        const [publicPage, guestPage, signedPage] = await Promise.all(
          [browser, guest, account].map((client) => data(client, tool, { query })),
        );
        const mixed = ['中文', 'learn Chinese', 'mandarin'].includes(query);
        const deckId = mixed ? 'mandarin-chinese' : query === 'español' ? 'spanish' : undefined;
        const hasCourse = mixed || query === 'calligraphy';
        for (const page of [publicPage, guestPage, signedPage]) {
          const study = page !== publicPage;
          const signed = page === signedPage;
          expect(JSON.stringify(page)).not.toContain('Secret');
          expect(page.courses).toHaveLength(hasCourse ? 1 : 0);
          if (hasCourse)
            expect(page.courses[0]).toMatchObject({
              courseId: course.id,
              next: study ? 'start_course' : 'list_lessons',
              arguments: { courseId: course.id },
            });
          if (mixed)
            expect(page.lessons[0]).toMatchObject({
              lessonId: 'vectors',
              next: study ? 'study_topic' : 'read_lesson',
              arguments: study
                ? { topicId: 'vectors' }
                : { lessonId: 'vectors', courseId: course.id },
            });
          else expect(page.lessons).toEqual([]);
          expect(page.decks).toEqual(
            deckId
              ? [
                  {
                    deckId,
                    title: mixed ? 'Mandarin Chinese' : 'Spanish',
                    levels: ['A1', 'A2', 'B1'],
                    next: signed ? 'start_deck' : 'sign_up',
                    arguments: signed ? { deckId } : {},
                  },
                ]
              : [],
          );
          if (!hasCourse && !deckId) expect(page.hint).toMatch(/Socratic.*custom course/);
          else expect(page.hint ?? '').not.toMatch(/Socratic|custom course|save_review_items|[:—]/);
        }
        expect(guestPage.lessons).toEqual(signedPage.lessons);
        expect(guestPage.courses).toEqual(signedPage.courses);
        if (!deckId) expect(guestPage).toEqual(signedPage);
      }
    }
  } finally {
    await Promise.all([browser.close(), guest.close(), account.close()]);
  }
});
