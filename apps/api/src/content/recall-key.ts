import { languagePolicy, markPatterns } from './language-policies.js';

const optionalMarks = new Map(
  Object.entries(markPatterns).map(([name, pattern]) => [name, new RegExp(pattern, 'gu')]),
);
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

export function recallKey(value: string, languageOrDeckId?: string | null) {
  const policy = languagePolicy(languageOrDeckId);
  const marks = policy?.marks;
  // Unknown custom decks retain the original multilingual accent behavior.
  let text = value
    .normalize('NFKC')
    .toLowerCase()
    .normalize('NFD')
    .replace(/(\p{Script=Latin})(\p{M}+)/gu, (_, letter: string, accents: string) =>
      (!policy || policy.preserve === 'ñ') && letter === 'n' && accents.includes('\u0303')
        ? 'ñ'
        : letter,
    );
  for (const [name, pattern] of optionalMarks) {
    if (!policy || marks === name) text = text.replace(pattern, '');
  }
  text = text.normalize('NFC');
  if (!policy) text = text.replaceAll('ı', 'i');
  const folds = policy?.folds;
  if (folds) text = Array.from(text, (c) => folds[c] ?? c).join('');
  const key = text
    .replace(/−/gu, '-')
    .replace(/(?<![\p{N}.,])0(?=\.\d)/gu, '')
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
