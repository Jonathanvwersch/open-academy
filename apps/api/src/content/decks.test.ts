import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { repositoryPath } from '../paths.js';
import { loadDecks } from './decks.js';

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
  ['a1', 'Where is stop A1 number 3?', 'Word'],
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
  rmSync(join(original, 'b1.yaml'));
  expect(() => loadDecks(root)).toThrow(/b1.yaml/);
});
