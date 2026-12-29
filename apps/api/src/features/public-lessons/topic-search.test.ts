import { expect, test } from 'vitest';
import { defaultDeckMetadata } from '../../content/decks.js';
import { loadContent } from '../../content/load.js';
import { searchTopics } from './topic-search.js';

const index = await loadContent('tests/fixtures/content');
const catalog = defaultDeckMetadata();
const search = (query: string) => searchTopics(index, catalog, query, 0, true, false);

test.each([
  ['arabic', 'العربية'],
  ['brazilian-portuguese', 'português'],
  ['dutch', 'Nederlands'],
  ['english', 'American English'],
  ['french', 'français'],
  ['german', 'Deutsch'],
  ['greek', 'ελληνικά'],
  ['hebrew', 'עברית'],
  ['hindi', 'हिन्दी'],
  ['indonesian', 'Bahasa Indonesia'],
  ['italian', 'italiano'],
  ['japanese', '日本語'],
  ['korean', '한국어'],
  ['mandarin-chinese', '中文'],
  ['norwegian', 'norsk'],
  ['polish', 'polski'],
  ['russian', 'русский'],
  ['spanish', 'español'],
  ['swahili', 'Kiswahili'],
  ['swedish', 'svenska'],
  ['tagalog', 'Filipino'],
  ['thai', 'ภาษาไทย'],
  ['turkish', 'Türkçe'],
  ['ukrainian', 'українська'],
  ['vietnamese', 'tiếng Việt'],
])('discovers %s by slug, English name and native name', (id, native) => {
  for (const query of [id, id.replaceAll('-', ' '), native]) {
    expect(
      search(query).decks.map((deck) => deck.deckId),
      query,
    ).toEqual([id]);
  }
});
test('all catalog aliases resolve to one deck without fallback advice', () => {
  for (const deck of catalog) {
    for (const name of deck.aliases) {
      const result = search(name);
      expect(
        result.decks.map((item) => item.deckId),
        name,
      ).toEqual([deck.id]);
      expect(result.hint).not.toMatch(/Socratic|custom course|save_review_items/);
    }
  }
});

test('folds accents and whitespace and requires whole language names', () => {
  for (const query of ['  eSpAnOl  ', ' ESPAÑOL ', 'espan\u0303ol', 'learn   castellano'])
    expect(search(query).decks[0].deckId).toBe('spanish');
  expect(search(' BRAZILIAN \t  PorTUguésE ').decks[0].deckId).toBe('brazilian-portuguese');
  expect(search('learn    CHINESE').decks[0].deckId).toBe('mandarin-chinese');
  expect(search('ThaiLand').decks).toEqual([]);
  expect(search('English and German').decks.map((deck) => deck.deckId)).toEqual([
    'english',
    'german',
  ]);
});

test.each([
  ['เรียนภาษาไทย', 'thai'],
  ['อยากเรียนภาษาไทยครับ', 'thai'],
  ['学习中文', 'mandarin-chinese'],
  ['日本語を学ぶ', 'japanese'],
])('recognizes language names without surrounding spaces in %s', (query, deckId) => {
  expect(search(query).decks.map((deck) => deck.deckId)).toEqual([deckId]);
});

test('does not infer Thai from the country name', () => {
  expect(search('ประเทศไทย').decks).toEqual([]);
});
