import { expect, test } from 'vitest';
import { loadDecks } from '../../content/decks.js';
import type { Database } from '../../db/client.js';
import { anki, catalogListing } from './decks.js';
import { firstReviewDue, learnerReviewItems } from './review-items.js';

const now = new Date('2026-12-28T15:00:00Z');
const catalog = () => loadDecks('apps/api/tests/fixtures');
const reviews = (signedIn: boolean) =>
  learnerReviewItems({} as Database, 'learner', () => now, 'Europe/Amsterdam', catalog, signedIn);

test('deck cards are due immediately while standalone recall waits for local midnight', () => {
  expect(firstReviewDue(now, 'Europe/Amsterdam', true)).toEqual(now);
  expect(firstReviewDue(now, 'Europe/Amsterdam', false)).toEqual(new Date('2026-12-28T23:00:00Z'));
});

test('public decks include only catalog metadata and empty progress', () => {
  const [deck] = catalogListing(catalog());
  expect(deck).toMatchObject({ deckId: 'example', total: 18, due: 0, mastered: 0, started: false });
  expect(deck).not.toHaveProperty('cards');
});

test('only known catalog slugs direct learners to start a deck', () => {
  const { decks } = reviews(true);
  expect(decks.notStarted('example').body.error).toContain('start_deck');
  expect(decks.notStarted('klingon-999').body.error).toContain('list_decks');
});

test('tagged cards require a deck for guests and accounts', async () => {
  const items = [{ prompt: 'Hello', answer: 'hi', reading: 'hello' }];
  expect(await reviews(false).save({ items })).toMatchObject({
    status: 400,
    body: { error: expect.stringContaining('Choose a deck') },
  });
  expect(await reviews(true).save({ items })).toMatchObject({
    status: 400,
    body: { error: expect.stringContaining('Choose a deck') },
  });
});

test('Anki grammar tags keep their own field and do not split notes', () => {
  const result = anki('Custom', [
    {
      prompt: 'Hi',
      answer: 'Hello',
      source: 'custom',
      grammarTags: ['noun', 'past\tperfect\ntense'],
    },
  ]);
  expect(result.body).toMatchObject({
    cardCount: 1,
    tsv: expect.stringContaining(
      '\tsource::custom grammar::noun grammar::past_perfect_tense\tBasic',
    ),
  });
});
