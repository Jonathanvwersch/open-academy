import { anki, deckOutputs } from '../features/public-lessons/decks.js';
import { clues, gradesCorrectly, recallGrader } from '../features/public-lessons/recall-answer.js';
import {
  type AuthoredCard,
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

function auditGrades(c: Card, policy: LanguagePolicy) {
  const grade = recallGrader(c, policy.id);
  for (const answer of [c.answer, ...(c.acceptedAnswers ?? [])]) {
    const decorated = `  「${answer.normalize('NFD').replace(/\s+/gu, '   ').replaceAll("'", '’')}！」  `;
    check(grade(answer) && grade(decorated), `${c.id} rejected ${answer}`);
  }
  const folded = Array.from(
    c.answer.toLowerCase(),
    (letter) => policy.folds?.[letter] ?? letter,
  ).join('');
  check(grade(folded), `${c.id} rejected ${folded}`);
  for (const wrong of ['', '？！', `${c.answer}x`, `x${c.answer}`]) {
    check(!grade(wrong), `${c.id} accepted ${wrong}`);
  }
  const stripped = policy.requiredMarks
    ? c.answer
        .normalize('NFD')
        .replace(new RegExp(`[${policy.requiredMarks}]`, 'gu'), '')
        .normalize('NFC')
    : policy.preserve
      ? c.answer.replace(/ñ/giu, 'n')
      : c.answer;
  if (stripped !== c.answer && !c.acceptedAnswers?.includes(stripped))
    check(!grade(stripped), `${c.id} accepted ${stripped}`);
}

function auditCard(c: Card, policy: LanguagePolicy) {
  const key = (value: string) => recallKey(value, policy.id);
  if (c.cardType === 'cloze') {
    check(
      (!c.target || key(c.target) === key(c.answer)) &&
        !/[{}]|::/u.test([c.prompt, c.answer, c.hint].join(' ')),
      `${c.id} invalid cloze`,
    );
  }
  const { hint, reading } = clues(c, policy.id);
  if (reading !== undefined) {
    check(
      c.cardType === 'recognition' &&
        c.target &&
        leaks(c.prompt, c.target) &&
        !/[|]| · /u.test(reading),
      `${c.id} exposed reading`,
    );
  }
  const shown = [c.prompt, hint, reading].filter(Boolean).join(' ');
  for (const answer of [c.answer, ...(c.acceptedAnswers ?? [])]) {
    check(!leaks(shown, answer, key), `${c.id} reveals ${answer}`);
  }
  auditGrades(c, policy);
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
  const pairs = new Set<string>();
  const issues: string[] = [];
  for (const [index, item] of items.entries()) {
    const id = `Card ${index + 1}`;
    const cardType =
      item.cardType ??
      (validTarget(item.prompt, policy) && !validTarget(item.answer, policy)
        ? 'recognition'
        : 'production');
    const card = { ...item, id, cardType };
    try {
      validateCard(card, { language: policy.language, variant }, id);
      const pair = JSON.stringify([
        recallKey(card.prompt, policy.id),
        recallKey(card.answer, policy.id),
      ]);
      check(!pairs.has(pair), `${id} duplicate prompt and answer`);
      pairs.add(pair);
      auditCard(card, policy);
    } catch (error) {
      issues.push(
        error instanceof Error
          ? error.message.replace(/[:—–]/g, ' ')
          : `${id} could not be checked`,
      );
    }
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
      auditCard(c, policy);
      count++;
    }
    auditExport(deck);
  }
  return count;
}
