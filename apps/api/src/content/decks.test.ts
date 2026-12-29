import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, test, vi } from 'vitest';
import { stringify } from 'yaml';
import { repositoryPath } from '../paths.js';
import { lazyDecks, loadDecks } from './decks.js';

const fixture = repositoryPath('apps/api/tests/fixtures');
const roots: string[] = [];
function temp() {
  const root = mkdtempSync(join(tmpdir(), 'academy-decks-'));
  roots.push(root);
  return root;
}
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

test('missing and empty catalogs both pass', () => {
  const root = temp();
  expect(loadDecks(root)).toEqual([]);
  mkdirSync(join(root, 'decks'));
  expect(loadDecks(root)).toEqual([]);
});
test('one language combines its levels in rank order', () => {
  const catalog = loadDecks(fixture);
  expect(catalog).toHaveLength(1);
  expect(catalog[0].cards).toHaveLength(18);
  expect(catalog[0].cards[0]).toMatchObject({ level: 'A1', frequencyRank: 1 });
  expect(catalog[0].cards[3]).toMatchObject({ level: 'A2', frequencyRank: 1 });
});
test.each([
  ['deck', 'id: example', 'id: mismatch'],
  ['deck', 'title: Example language', 'title: ""'],
  ['deck', 'sourceLanguage: en', 'unknown: en'],
  ['deck', 'A1, A2, B1', 'A1, A1, B1'],
  ['deck', 'A1, A2, B1', 'A1, B1'],
  ['deck', 'A1, A2, B1', 'A1, B2'],
  ['a1', 'example-A1-3', 'example-A2-1'],
  ['a1', 'Where is stop A1 number 3?', 'WHERE   is stop a2 number 1?'],
  ['a1', 'level: A1', 'level: A2'],
  ['a1', 'level: A1', 'level: C2'],
  ['a1', 'travel', 'holiday'],
  ['a1', 'cloze', 'writing'],
  ['a1', 'cloze', 'production'],
  ['a1', 'frequencyRank: 3', 'frequencyRank: 0'],
  ['a1', 'Where is stop A1 number 3?', '" "'],
  ['a1', 'answer: Here', 'answer: ""'],
  ['a1', 'Point to the stop.', '""'],
])('rejects invalid %s content replacing %s with %s', (name, before, after) => {
  const root = temp();
  cpSync(join(fixture, 'decks'), join(root, 'decks'), { recursive: true });
  const path = join(root, 'decks/example', `${name}.yaml`);
  const input = readFileSync(path, 'utf8');
  expect(input).toContain(before);
  writeFileSync(path, input.replace(before, after));
  expect(() => loadDecks(root)).toThrow(/example/);
});

test('rejects missing declared files and duplicate languages', () => {
  const root = temp();
  const original = join(root, 'decks/example');
  cpSync(join(fixture, 'decks/example'), original, { recursive: true });
  const second = join(root, 'decks/second');
  cpSync(original, second, { recursive: true });
  const path = join(second, 'deck.yaml');
  writeFileSync(path, readFileSync(path, 'utf8').replace('id: example', 'id: second'));
  expect(() => loadDecks(root)).toThrow(/duplicate example/);
  rmSync(second, { recursive: true });
  rmSync(join(original, 'b1.yaml'));
  expect(() => loadDecks(root)).toThrow(/b1.yaml/);
});

const windowCard = {
  id: 'window',
  level: 'A1',
  frequencyRank: 1,
  situation: 'daily-routine',
  cardType: 'production',
  prompt: 'window',
  answer: 'a janela',
  explanation: 'Use the feminine article.',
};
function loadExample(cards: Record<string, unknown>[], meta: Record<string, unknown> = {}) {
  const root = temp();
  const dir = join(root, 'decks', 'example');
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, 'deck.yaml'),
    stringify({
      id: 'example',
      title: 'Example',
      aliases: ['example'],
      language: 'pt',
      sourceLanguage: 'en',
      levels: ['A1'],
      description: 'Everyday words',
      ...meta,
    }),
  );
  writeFileSync(join(dir, 'a1.yaml'), stringify(cards));
  return loadDecks(root)[0];
}

test('single words, small files and recognition-heavy levels pass', () => {
  expect(loadExample([{ ...windowCard, prompt: ' window ' }]).cards[0].prompt).toBe('window');
  const recognition = Array.from({ length: 8 }, (_, i) => ({
    ...windowCard,
    id: `word-${i}`,
    prompt: `word ${i}`,
    cardType: 'recognition',
  }));
  expect(loadExample(recognition.slice(0, 2)).cards).toHaveLength(2);
  expect(() => loadExample(recognition)).toThrow(/production/);
  expect(
    loadExample([
      ...recognition,
      windowCard,
      { ...windowCard, id: 'fill', prompt: 'Abra ___ por favor.', cardType: 'cloze' },
    ]).cards,
  ).toHaveLength(10);
});
test('all optional fields survive loading and lemmas may repeat across types', () => {
  const extras = {
    lemma: 'janela',
    target: 'a janela',
    sentence: 'Abra a janela agora.',
    sentenceTranslation: 'Open the window now.',
    acceptedAnswers: ['janela'],
    hint: '(noun)',
    reading: 'ja-ne-la',
    grammarTags: ['feminine', 'singular'],
  };
  const first = { ...windowCard, ...extras };
  const second = { ...first, id: 'fill', cardType: 'cloze', prompt: 'Abra ___ agora.' };
  expect(loadExample([first, second], { variant: 'pt-BR' })).toMatchObject({
    variant: 'pt-BR',
    cards: [first, second],
  });
  expect(() =>
    loadExample([first, { ...first, id: 'other', prompt: 'another', lemma: ' JANELA ' }]),
  ).toThrow(/duplicate/);
});
test.each([
  { lemma: ' ' },
  { target: '' },
  { hint: ' ' },
  { reading: 42 },
  { acceptedAnswers: [''] },
  { acceptedAnswers: 'word' },
  { grammarTags: [2] },
  { grammarTags: 'noun' },
  { sentenceTranslation: ' ' },
  { sentence: 'A short phrase.' },
  { sentence: 'one two three four five six seven eight nine ten eleven twelve thirteen' },
  { sentence: 'one two\nthree four' },
  { sentence: 'one two ___ three four' },
  { sentance: 'one two three four' },
])('rejects invalid details %j', (details) => {
  expect(() => loadExample([{ ...windowCard, ...details }])).toThrow(/a1.yaml/);
});
test('variant must be nonempty and correctly spelled', () => {
  for (const meta of [{ variant: ' ' }, { varient: 'pt-BR' }])
    expect(() => loadExample([windowCard], meta)).toThrow(/deck.yaml/);
});
test.each(['No blank', '___ and ___', '____', '__', '______'])(
  'rejects malformed cloze %s',
  (prompt) => {
    expect(() => loadExample([{ ...windowCard, prompt, cardType: 'cloze' }])).toThrow(/one ___/);
  },
);
test.each([
  { prompt: 'Translate “A JANELA” please.' },
  { prompt: 'A   janela' },
  { hint: '(a janela)' },
  { prompt: 'window', acceptedAnswers: ['Window'] },
  { prompt: 'Say μιλατε.', answer: 'μιλάτε' },
  { prompt: 'Say תּוֹדָה.', answer: 'תודה' },
  { prompt: 'Say calisir.', answer: 'çalışır' },
  { prompt: 'Say hayir.', answer: 'hayır' },
  { prompt: 'Say nasilsin.', acceptedAnswers: ['nasılsın'] },
  { prompt: '打开窗户。', answer: '窗户' },
  { prompt: 'What is (a+b)?', answer: '(a+b)' },
])('rejects answer leaks %j', (overrides) => {
  expect(() => loadExample([{ ...windowCard, ...overrides }], { language: 'example' })).toThrow(
    /reveals/,
  );
});
test.each([
  ['ja', '窓'],
  ['ko-KR', '창문'],
  ['zh-CN', '窗户'],
  ['ar', 'نافذة'],
  ['ru', 'окно'],
  ['hi-IN', 'खिड़की'],
  ['el', 'παράθυρο'],
  ['he', 'חלון'],
  ['th', 'หน้าต่าง'],
  ['uk', 'вікно'],
])('requires reading for %s', (language, answer) => {
  const item = { ...windowCard, answer };
  expect(() => loadExample([item], { language })).toThrow(/requires reading/);
  expect(loadExample([{ ...item, reading: 'sound' }], { language }).cards[0].reading).toBe('sound');
  expect(() =>
    loadExample([{ ...item, reading: 'sound', target: `${answer}x` }], { language }),
  ).toThrow(/unexpected script/);
});
test.each([
  'comboio',
  'AUTOCARRO',
  'telemóvel',
  'pequeno-almoço',
  'estou a',
  'Estou a estudar',
  'Estou a pôr',
  'Estou a...',
  'estou a comer',
  'estou a dormir',
])('flags %s only in pt-BR', (answer) => {
  const cards = [{ ...windowCard, answer }];
  expect(() => loadExample(cards, { variant: 'pt-BR' })).toThrow(/European Portuguese/);
  expect(loadExample(cards, { variant: 'pt-PT' }).cards[0].answer).toBe(answer);
});
test('Brazilian usage of estou a is allowed and sentence vocabulary is checked', () => {
  const deck = { variant: 'pt-BR' };
  expect(
    loadExample([{ ...windowCard, sentence: 'Estou a caminho de casa.' }], deck).cards,
  ).toHaveLength(1);
  for (const sentence of ['Estou a favor de mudanças.', 'Estou a par de tudo.']) {
    expect(loadExample([{ ...windowCard, sentence }], deck).cards).toHaveLength(1);
  }
  expect(() =>
    loadExample([{ ...windowCard, sentence: 'Vou de comboio para casa.' }], deck),
  ).toThrow(/comboio/);
});

test('the catalog is loaded once on first access, including an empty catalog', () => {
  let calls = 0;
  const catalog = lazyDecks(() => {
    calls++;
    return [];
  });
  expect(calls).toBe(0);
  expect(catalog()).toBe(catalog());
  expect(calls).toBe(1);
});

test('catalog failures back off before retrying and caching a recovered load', () => {
  const now = vi.spyOn(Date, 'now').mockReturnValue(1000);
  try {
    const load = vi
      .fn(() => [])
      .mockImplementationOnce(() => {
        throw new Error('Invalid catalog');
      });
    const read = lazyDecks(load);
    expect(read).toThrow('Invalid catalog');
    expect(read).toThrow('unavailable');
    expect(load).toHaveBeenCalledTimes(1);
    now.mockReturnValue(61000);
    expect(read()).toBe(read());
    expect(load).toHaveBeenCalledTimes(2);
  } finally {
    now.mockRestore();
  }
});

test.each([
  ['de', 'gross', 'groß'],
  ['el', 'κοσμοσ', 'κόσμος'],
  ['vi', 'duong', 'đường'],
  ['ar', 'ه', 'ة'],
  ['tr', 'hayir', 'hayır'],
])('rejects %s grading equivalents in clues', (language, hint, answer) => {
  expect(() => loadExample([{ ...windowCard, hint, answer }], { language })).toThrow(/reveals/);
});
test('rejects duplicate or ungradable answers', () => {
  expect(() => loadExample([{ ...windowCard, acceptedAnswers: [windowCard.answer] }])).toThrow(
    /duplicate/,
  );
  expect(() => loadExample([{ ...windowCard, answer: '?!' }])).toThrow(/gradable/);
});

test('aliases require a nonempty list of searchable names and reject unknown keys', () => {
  for (const meta of [
    { aliases: [] },
    { aliases: ['  '] },
    { aliases: ['!!!'] },
    { aliases: [2] },
    { aliases: 'name' },
    { alias: ['name'] },
  ])
    expect(() => loadExample([windowCard], meta)).toThrow(/deck.yaml/);
});

test('aliases cannot overlap another deck after search normalization', () => {
  const root = temp();
  for (const [id, alias] of [
    ['first', 'ESPAÑOL   Latino'],
    ['second', 'espanol latino'],
  ]) {
    const dir = join(root, 'decks', id);
    cpSync(join(fixture, 'decks/example'), dir, { recursive: true });
    writeFileSync(
      join(dir, 'deck.yaml'),
      stringify({
        id,
        title: id,
        aliases: [alias],
        language: id,
        sourceLanguage: 'en',
        levels: ['A1', 'A2', 'B1'],
        description: 'Example',
      }),
    );
  }
  expect(() => loadDecks(root)).toThrow(/duplicate espanol latino/);
});
