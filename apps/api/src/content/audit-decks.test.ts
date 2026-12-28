import { expect, test } from 'vitest';
import { auditDecks } from './audit-decks.js';
import { loadDecks } from './decks.js';
import { languagePolicy, validTarget } from './language-policies.js';

test('all catalog cards pass grading, clue and Anki checks', () => {
  expect(auditDecks(loadDecks())).toBe(27500);
}, 180_000);

test.each([
  ['uk', 'ыэъё'],
  ['ru', 'ґєії'],
  ['ko', 'Ａ'],
  ['ja', '가'],
  ['zh', 'あ'],
  ['el', 'a'],
  ['en', 'а'],
  ['hi', 'ی'],
  ['th', 'ລ'],
  ['he', 'ب'],
  ['ar', 'א'],
])('rejects foreign letters for %s', (language, letters) => {
  const policy = languagePolicy(language);
  if (!policy) throw new Error(language);
  for (const letter of letters) expect(validTarget(letter, policy)).toBe(false);
});
