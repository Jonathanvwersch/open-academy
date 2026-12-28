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
    // Fold Latin accents except the tilde in ñ. Dotted İ decomposes to I + dot.
    .replace(/(\p{Script=Latin})(\p{M}+)/gu, (_, letter: string, marks: string) =>
      letter.toLowerCase() === 'n' && marks.includes('\u0303') ? 'ñ' : letter,
    )
    .replace(/ı/g, 'i')
    // Greek accents can follow dialytika or a breathing mark. Keep those marks.
    .replace(/\p{Script=Greek}\p{M}+/gu, (cluster) =>
      cluster.replace(/[\u0300\u0301\u030d\u0342]/gu, ''),
    )
    .replace(/(?<=\p{Script=Cyrillic})\u0301/gu, '')
    // Only combining marks in the Hebrew range, so punctuation still separates words.
    .replace(/(?=[\u0591-\u05c7])\p{M}|[\u064b-\u0652\u0670]/gu, '')
    .normalize('NFC')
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
      /(-(?=\s*(?:\p{Sc}\s*)?[.,]?\p{N})|[.,](?=\p{N})|(?<=\p{N})[/:](?=\p{N})|(?<=\p{N})%)|\p{P}/gu,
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
  // A transliteration can spell out a missing answer without matching its script.
  // Only recognition prompts show the word being read. Omit the example after |.
  const readsPrompt =
    item.cardType === 'recognition' && !!item.target && leaks(item.prompt, item.target);
  return {
    hint: safe(item.hint),
    reading: readsPrompt ? safe(item.reading?.split('|', 1)[0].trim()) : undefined,
  };
}
