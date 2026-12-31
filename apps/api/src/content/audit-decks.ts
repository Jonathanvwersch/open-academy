import { anki, deckOutputs } from '../features/public-lessons/decks.js';
import { clues, gradesCorrectly, recallGrader } from '../features/public-lessons/recall-answer.js';
import {
  type AuthoredCard,
  type CardIssue,
  type CatalogDeck,
  type DeckMetadata,
  leaks,
  validateCard,
} from './decks.js';
import { type LanguagePolicy, languagePolicy, policies, validTarget } from './language-policies.js';
import { recallKey } from './recall-key.js';

type Card = AuthoredCard & { id: string };

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function auditExport(deck: CatalogDeck) {
  const { tsv, cardCount } = deckOutputs.export_deck_anki.parse(
    anki(
      deck.title,
      deck.cards.map((card) => ({ ...card, source: 'catalog' })),
    ).body,
  );
  check(typeof tsv === 'string' && cardCount === deck.cards.length, deck.id);
  const rows = tsv.split('\n');
  check(
    rows.length === deck.cards.length + 5 &&
      rows[0] === '#separator:tab' &&
      rows[2] === '#tags column:8' &&
      rows[3] === '#notetype column:9',
    deck.id,
  );
  for (const [index, c] of deck.cards.entries()) {
    const fields = rows[index + 5].split('\t');
    const cloze = c.cardType === 'cloze';
    check(
      fields.length === 9 &&
        fields[8] === (cloze ? 'Cloze' : 'Basic') &&
        fields[7].includes('source::catalog'),
      c.id,
    );
    const front = fields[0].slice(1, -1).replaceAll('""', '"');
    const blanks = front.match(/\{\{c\d+::/gu) ?? [];
    check(blanks.length === (cloze ? 1 : 0) && !front.includes('___'), c.id);
    const filled = cloze
      ? c.prompt.replace('___', () => `{{c1::${c.answer}${c.hint ? `::${c.hint}` : ''}}}`)
      : c.prompt;
    const expected = [
      filled,
      c.answer,
      c.explanation,
      c.hint,
      c.reading,
      c.sentence,
      c.sentenceTranslation,
    ];
    for (const [i, value] of expected.entries()) {
      check(
        fields[i] === (value ? `"${value.replaceAll('"', '""')}"` : ''),
        `${c.id} invalid export field ${i}`,
      );
    }
  }
}

function auditGrades(c: Card, policy: LanguagePolicy, report: CardIssue) {
  const grade = recallGrader(c, policy.id);
  const answers = [c.answer, ...(c.acceptedAnswers ?? [])];
  for (const [index, answer] of answers.entries()) {
    const decorated = `  「${answer.normalize('NFD').replace(/\s+/gu, '   ').replaceAll("'", '’')}！」  `;
    if (!grade(answer) || !grade(decorated))
      report(
        index ? `acceptedAnswers.${index - 1}` : 'answer',
        'Use an answer that grades consistently with surrounding punctuation.',
      );
  }
  const folded = Array.from(
    c.answer.toLowerCase(),
    (letter) => policy.folds?.[letter] ?? letter,
  ).join('');
  if (!grade(folded))
    report('answer', 'Use a spelling that grades consistently after letter folding.');
  const wrong = ['', '？！', `${c.answer}x`, `x${c.answer}`];
  const stripped = policy.requiredMarks
    ? c.answer
        .normalize('NFD')
        .replace(new RegExp(`[${policy.requiredMarks}]`, 'gu'), '')
        .normalize('NFC')
    : policy.preserve
      ? c.answer.replace(/ñ/giu, 'n')
      : c.answer;
  if (stripped !== c.answer && !c.acceptedAnswers?.includes(stripped)) wrong.push(stripped);
  for (const value of wrong) {
    if (!grade(value)) continue;
    const index = answers.findIndex(
      (answer) => recallKey(answer, policy.id) === recallKey(value, policy.id),
    );
    report(
      index > 0 ? `acceptedAnswers.${index - 1}` : 'answer',
      value === stripped
        ? 'Preserve required spelling marks or explicitly list the unmarked spelling.'
        : 'Remove spellings that accept an extra x before or after the answer.',
    );
  }
}

function auditCard(c: Card, policy: LanguagePolicy, report: CardIssue) {
  const key = (value: string) => recallKey(value, policy.id);
  if (c.cardType === 'cloze') {
    if (c.target && key(c.target) !== key(c.answer))
      report('target', 'Match the cloze answer or omit target.');
    for (const field of ['prompt', 'answer', 'hint'] as const)
      if (/[{}]|::/u.test(c[field] ?? ''))
        report(field, 'Remove braces and double colons from cloze text.');
  }
  const { hint, reading } = clues(c, policy.id);
  if (reading !== undefined) {
    if (
      c.cardType !== 'recognition' ||
      !c.target ||
      !leaks(c.prompt, c.target) ||
      /[|]| · /u.test(reading)
    )
      report('reading', 'Show only the pronunciation of the recognition target in the prompt.');
  }
  // validateCard already checks the prompt and hint together.
  if (reading) {
    const before = [c.prompt, hint].filter(Boolean).join(' ');
    for (const [i, answer] of [c.answer, ...(c.acceptedAnswers ?? [])].entries()) {
      if (leaks(`${before} ${reading}`, answer, key) && !leaks(before, answer, key))
        report(
          'reading',
          `The displayed clues reveal ${i ? `acceptedAnswers.${i - 1}` : 'answer'}. Rewrite the reading.`,
        );
    }
  }
  auditGrades(c, policy, report);
}

// Only inspect the incoming batch. Learner cards may omit catalog examples and targets.
export function learnerCardIssues(items: AuthoredCard[], name: string, metadata?: DeckMetadata) {
  // Match language names at the start of custom titles, but avoid treating
  // ordinary words like "It" in "It works" as language codes.
  const slug = name.normalize('NFKC').toLowerCase().replace(/\s+/gu, '-');
  const policy =
    languagePolicy(metadata?.language) ??
    policies.find((p) => slug === p.id || slug.startsWith(`${p.id}-`)) ??
    (/^[a-z]{2}(-[a-z]{2})?$/u.test(slug) ? languagePolicy(slug) : undefined);
  if (!policy) return [];
  const variant = metadata?.variant ?? (policy.id === 'brazilian-portuguese' ? 'pt-br' : undefined);
  const pairs = new Map<string, number>();
  const issues: string[] = [];
  for (const [index, item] of items.entries()) {
    const id = `items.${index}`;
    const cardType =
      item.cardType ??
      (validTarget(item.prompt, policy) && !validTarget(item.answer, policy)
        ? 'recognition'
        : 'production');
    const card = { ...item, id, cardType };
    const report: CardIssue = (field, rule) => {
      issues.push(`Check ${id}.${field}. ${rule}`);
    };
    validateCard(card, { language: policy.language, variant }, report);
    const pair = JSON.stringify([
      recallKey(card.prompt, policy.id),
      recallKey(card.answer, policy.id),
    ]);
    const first = pairs.get(pair);
    if (first !== undefined)
      report(
        'prompt',
        `This prompt and answer duplicate items.${first}. Remove the duplicate card.`,
      );
    else pairs.set(pair, index);
    auditCard(card, policy, report);
  }
  return issues;
}

// loadDecks has already checked schemas, scripts, IDs, prompts, blanks and readings.
// Keep exhaustive grading and serialization out of the lazy request path.
export function auditDecks(decks: CatalogDeck[]) {
  check(decks.length === 25 && policies.length === 25, 'Expected 25 catalog languages');
  check(new Set(policies.map((p) => p.id)).size === 25, 'Expected unique catalog policies');
  const thanks = decks
    .find((d) => d.id === 'japanese')
    ?.cards.find((c) => c.prompt === 'ありがとうございます');
  check(
    thanks && gradesCorrectly(thanks, 'Thank you very much', 'ja'),
    'Missing polite Japanese translation',
  );
  let count = 0;
  for (const policy of policies) {
    const deck = decks.find((d) => d.id === policy.id);
    check(
      deck?.language === policy.language && deck.cards.length === 1100,
      `Incomplete catalog for ${policy.id}`,
    );
    const pairs = new Set<string>();
    for (const c of deck.cards) {
      const pair = JSON.stringify([recallKey(c.prompt, deck.id), recallKey(c.answer, deck.id)]);
      check(!pairs.has(pair), `${c.id} duplicate prompt and answer`);
      pairs.add(pair);
      check(c.target && c.sentence && c.sentenceTranslation, `${c.id} missing target or example`);
      auditCard(c, policy, (field, rule) => {
        throw new Error(`${c.id} ${field} ${rule}`);
      });
      count++;
    }
    auditExport(deck);
  }
  return count;
}
