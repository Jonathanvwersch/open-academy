import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { eq } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadDecks } from '../../src/content/decks.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { users } from '../../src/db/schema.js';
import { repositoryPath } from '../../src/paths.js';
import { createTestGoogle, signInWithTestGoogle } from '../auth/google-fixture.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const google = await createTestGoogle();
const subject = crypto.randomUUID();
const dir = repositoryPath('tests', 'fixtures', 'content');
const app = createApp({
  db,
  auth: google.auth,
  content: await loadContent(dir),
  decks: loadDecks('apps/api/tests/fixtures').map((deck) => ({ ...deck, language: 'ja' })),
  demo: { ttlHours: 24 },
  tutorProvider: null,
});
afterAll(async () => {
  await removeTestConnections(db);
  await db.delete(users).where(eq(users.googleSubject, subject));
  await db.$client.end();
});

test.each(['guest', 'signed-in'])(
  '%s can repair saved answer issues and retry rejected cards',
  async (access) => {
    const cookie =
      access === 'guest' ? undefined : await signInWithTestGoogle(app, google, subject);
    const client = await (await connect(app, 'allow', cookie)).open();
    try {
      const { tools } = await client.listTools();
      for (const name of [
        'save_private_lesson',
        'save_course_draft',
        'preview_course',
        'save_review_items',
      ]) {
        const description = tools.find((tool) => tool.name === name)?.description;
        expect(description, name).toContain('independent reviewer subagent if available');
        expect(description, name).toContain('separate review yourself');
        if (name === 'save_private_lesson' || name === 'save_course_draft') {
          expect(description).toContain('ask once before building unless already chosen');
          expect(description).toContain('one priority course');
        }
        expect(description?.length, name).toBeLessThanOrEqual(1024);
      }
      const files: Record<string, string> = {};
      for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
        if (!entry.isFile() || !entry.name.endsWith('.yaml')) continue;
        const path = join(entry.parentPath, entry.name);
        files[relative(dir, path)] = await readFile(path, 'utf8');
      }
      const key = 'exercises/supervised-learning.yaml';
      const title = 'Check answers';
      const broken = files[key].replace(
        'answer: 4',
        'answer: 4\n    common_wrong: [{answer: 4, category: math_error, feedback: "Try again."}]',
      );
      const saved = await data(client, 'save_course_draft', {
        title,
        files: { ...files, [key]: broken },
      });
      expect(saved.issues).toEqual([
        expect.stringMatching(/supervised-learning-fixture-review.*authored answer/),
      ]);
      expect(saved.nextStep).toContain('reviewer subagent');
      const fixed = await data(client, 'save_course_draft', {
        title,
        existing: saved,
        files: { [key]: files[key] },
      });
      expect(fixed.issues).toEqual([]);
      expect(fixed.revision).toBe(saved.revision + 1);
      expect(fixed.nextStep).toContain('separate review yourself');

      const args = { deckTitle: 'Japanese', creationId: crypto.randomUUID() };
      const card = { prompt: 'Cat', answer: '猫' };
      const rejected = await call(client, 'save_review_items', { ...args, items: [card] });
      expect(rejected.isError).toBe(true);
      expect(JSON.parse((rejected.content[0] as { text: string }).text).error).toMatch(
        /Check items.0.reading.*save_review_items \{deckTitle, items\}/,
      );
      const { deckId } = await data(client, 'save_review_items', {
        ...args,
        items: [{ ...card, reading: 'neko' }],
      });
      await data(client, 'start_deck', { deckId: 'example' });
      for (const id of [deckId, 'example']) {
        const bad = await call(client, 'save_review_items', {
          deckId: id,
          items: [
            { ...card, reading: 'neko', prompt: '猫' },
            { ...card, reading: 'neko', answer: 'кот', cardType: 'production' },
          ],
        });
        expect(bad.isError).toBe(true);
        const { error } = JSON.parse((bad.content[0] as { text: string }).text);
        expect(error).toMatch(
          /Check items.0.prompt.*reveals.*Check items.1.answer.*unexpected script/,
        );
        expect(error).toContain('save_review_items {deckId, items}');
      }
      expect(
        await data(client, 'save_review_items', { deckTitle: 'Misc', items: [card] }),
      ).toMatchObject({ saved: 1 });
    } finally {
      await client.close();
    }
  },
);
