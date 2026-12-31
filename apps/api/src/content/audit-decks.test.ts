import { expect, test } from 'vitest';
import { auditDecks, learnerCardIssues } from './audit-decks.js';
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

test('learner audits check alternate answers, clozes and duplicate pairs within the batch', () => {
  const card = { prompt: 'Say hello', answer: 'hola' };
  expect(learnerCardIssues([card], 'Spanish basics')).toEqual([]);
  expect(learnerCardIssues([card, card], 'es')).toEqual([
    expect.stringContaining('Check items.1.prompt. This prompt and answer duplicate items.0'),
  ]);
  expect(learnerCardIssues([{ ...card, acceptedAnswers: ['hello'] }], 'Spanish')).toEqual([
    expect.stringContaining('reveals'),
  ]);
  expect(
    learnerCardIssues(
      [{ ...card, cardType: 'cloze', prompt: '___ amigo', target: 'adiós' }],
      'Spanish',
    ),
  ).toEqual([expect.stringContaining('Check items.0.target. Match the cloze answer')]);
  expect(learnerCardIssues([{ ...card, hint: 'Hola!' }], 'It works')).toEqual([]);
});

test('audit reports every affected field without copying free text', () => {
  const issues = learnerCardIssues(
    [
      {
        prompt: 'Say hello',
        answer: 'hola',
        acceptedAnswers: ['hola', 'holax', 'hello'],
        hint: 'hola',
        sentence: '秘密'.repeat(500),
      },
      { prompt: '___ amigo', cardType: 'cloze', answer: 'hola', target: 'adiós', hint: '{secret}' },
    ],
    'Spanish',
  ).join(' ');
  for (const field of [
    '0.hint',
    '0.prompt',
    '0.sentence',
    '0.acceptedAnswers.0',
    '0.acceptedAnswers.1',
    '1.target',
    '1.hint',
  ])
    expect(issues).toContain(`Check items.${field}.`);
  expect(issues).toContain('extra x');
  expect(issues).not.toMatch(/秘密|secret|[:—]/);
  expect(learnerCardIssues([{ prompt: 'Train', answer: 'comboio' }], 'pt-br')).toEqual([
    expect.stringContaining('Check items.0.answer. Replace the European Portuguese form “comboio”'),
  ]);
});
