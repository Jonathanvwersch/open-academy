import { leaks } from '../../content/decks.js';
import type { reviewItems } from '../../db/review-item-schema.js';

const contractions = new Map([
  ["can't", 'cannot'],
  ["won't", 'will not'],
  ["i'm", 'i am'],
  ...[
    'do',
    'does',
    'did',
    'is',
    'are',
    'was',
    'were',
    'have',
    'has',
    'had',
    'could',
    'would',
    'should',
    'must',
    'need',
  ].map((verb): [string, string] => [`${verb}n't`, `${verb} not`]),
]);

export function recallKey(value: string) {
  const key = value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[’‘ʼ]/gu, "'")
    .replace(/\b[a-z]+'[a-z]+\b/g, (word) => contractions.get(word) ?? word)
    .replace(/\b(you|we|they)'re\b/g, '$1 are')
    .replace(/\b(it|that|he|she|there|what|who|where|how)'s\b/g, '$1 is')
    .replace(/\b(i|you|we|they)'ve\b/g, '$1 have')
    .replace(/\b(i|you|he|she|it|we|they)'ll\b/g, '$1 will')
    .replace(/\b(i|you|he|she|it|we|they)'d\b/g, '$1 would')
    // Keep signs, fractions and decimal separators in numeric answers.
    .replace(
      /(-(?=\p{N})|(?<=\p{N})[.,/:%-](?=\p{N})|(?<=\p{N})%)|\p{P}/gu,
      (_, numeric) => numeric ?? ' ',
    )
    .replace(/\s+/gu, ' ')
    .trim()
    .replace(/\bcan not\b/g, 'cannot');
  return key || value.trim();
}

export function clues(item: typeof reviewItems.$inferInsert) {
  const hidden = [
    item.answer,
    ...(item.acceptedAnswers ?? []),
    item.sentence,
    item.sentenceTranslation,
  ];
  function safe(value?: string | null) {
    if (!value) return;
    if (!hidden.some((answer) => answer && leaks(value, answer, recallKey))) return value;
  }
  // Japanese readings also include a pronunciation of the complete example.
  return { hint: safe(item.hint), reading: safe(item.reading?.split('|', 1)[0].trim()) };
}
