import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import { languagePolicy, validTarget } from './language-policies.js';
import { resolveContentDirectory } from './load.js';
import { recallKey } from './recall-key.js';

export const level = z.enum(['A1', 'A2', 'B1']);
export const situation = z.enum([
  'greetings',
  'food-dining',
  'travel',
  'daily-routine',
  'shopping',
  'time-numbers',
  'work-study',
  'health-help',
  'connectors',
  'opinions',
]);
export const cardType = z.enum(['recognition', 'cloze', 'production']);
const text = z.string().trim().min(1);
const metadata = z.strictObject({
  id: text.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).refine((id) => !z.uuid().safeParse(id).success),
  title: text.max(200),
  aliases: z.array(text.max(160).refine((alias) => /[\p{L}\p{N}]/u.test(topicKey(alias)))).min(1),
  language: text,
  variant: text.optional(),
  sourceLanguage: text,
  levels: z.array(level).min(1),
  description: text,
});
const words = new Intl.Segmenter('und', { granularity: 'word' });
export const cardDetails = {
  lemma: text.max(1000).optional(),
  target: text.max(1000).optional(),
  sentence: text
    .max(2000)
    .refine((value) => {
      const count = Array.from(words.segment(value)).filter((part) => part.isWordLike).length;
      return count >= 4 && count <= 12 && !/[\r\n\t]|___/u.test(value);
    }, 'Use a complete sentence of 4 to 12 words on one line.')
    .optional(),
  sentenceTranslation: text.max(2000).optional(),
  acceptedAnswers: z.array(text.max(1000)).optional(),
  hint: text.max(1000).optional(),
  reading: text.max(1000).optional(),
  grammarTags: z.array(text.max(1000)).optional(),
};
const card = z.strictObject({
  id: text,
  level,
  frequencyRank: z.int().positive(),
  situation,
  cardType,
  prompt: text.max(1000),
  answer: text.max(1000),
  explanation: text.max(2000),
  ...cardDetails,
});
export type DeckMetadata = z.infer<typeof metadata>;
export type CatalogDeck = DeckMetadata & { cards: z.infer<typeof card>[] };
function read<T>(path: string, schema: z.ZodType<T>): T {
  try {
    return schema.parse(parse(readFileSync(path, 'utf8')));
  } catch (error) {
    throw new Error(`${path} in ${error}`, { cause: error });
  }
}
function key(value: string) {
  return value.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ').trim();
}
function unique(seen: Set<string>, value: string, file: string) {
  if (seen.has(value)) throw new Error(`${file} has duplicate ${value}`);
  seen.add(value);
}
export function hasOneBlank(prompt: string) {
  const blanks = prompt.match(/_{2,}/g);
  return blanks?.length === 1 && blanks[0] === '___';
}

export function leaks(prompt: string, answer: string, normalize = key) {
  const value = normalize(answer);
  const stem = normalize(prompt);
  if (!stem.includes(value)) return false;
  // A short answer such as "he" must not match inside "where".
  if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(value)) return true;
  const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${escaped}(?![\\p{L}\\p{M}\\p{N}])`, 'u').test(stem);
}

const portugueseForms =
  /(?<!\p{L})(?:comboio|autocarro|telemóvel|pequeno-almoço|estou a(?: (?!(?:par|favor)(?!\p{L}))\p{L}+(?:ar|er|ir|or|ôr)|(?=[.!?…]*$)))(?!\p{L})/u;
export type AuthoredCard = Pick<CatalogDeck['cards'][number], 'prompt' | 'answer'> &
  Partial<
    Pick<CatalogDeck['cards'][number], keyof typeof cardDetails | 'cardType' | 'explanation'>
  >;

export function validateCard(
  item: AuthoredCard,
  deck: Pick<DeckMetadata, 'language' | 'variant'>,
  label: string,
) {
  if (item.cardType === 'cloze' && !hasOneBlank(item.prompt))
    throw new Error(`${label} needs exactly one ___ blank`);
  const displayedPrompt = [item.prompt, item.hint].filter(Boolean).join(' ');
  const policy = languagePolicy(deck.language);
  const normalize = (value: string) => recallKey(value, policy?.language);
  const answers = [item.answer, ...(item.acceptedAnswers ?? [])];
  for (const answer of answers) {
    if (!/[\p{L}\p{N}]/u.test(normalize(answer)))
      throw new Error(`${label} needs a gradable answer`);
    if (leaks(displayedPrompt, answer) || leaks(displayedPrompt, answer, normalize))
      throw new Error(`${label} reveals an answer in its prompt or hint`);
  }
  if (new Set(answers).size !== answers.length) throw new Error(`${label} has duplicate answers`);
  if (policy && !policy.scripts.includes('Latin') && !item.reading)
    throw new Error(`${label} requires reading`);
  if (policy) {
    const bilingual = [item.explanation, item.hint, item.reading, item.sentenceTranslation];
    if (item.cardType === 'recognition') bilingual.push(...answers);
    if (item.cardType === 'production') bilingual.push(item.prompt);
    for (const value of bilingual)
      if (value && !validTarget(value, policy, true))
        throw new Error(`${label} unexpected script in ${value}`);
    const targetFields = [item.lemma, item.target, item.sentence];
    if (item.cardType !== 'production') targetFields.push(item.prompt);
    if (item.cardType !== 'recognition') {
      targetFields.push(item.answer);
      for (const answer of item.acceptedAnswers ?? []) {
        if (policy.romanizedAnswers && /^[\p{Script=Latin}\p{P} 0-9]+$/u.test(answer)) continue;
        targetFields.push(answer);
      }
    }
    for (const value of targetFields)
      if (value && !validTarget(value, policy))
        throw new Error(`${label} unexpected script in ${value}`);
  }
  if (deck.variant?.toLowerCase() === 'pt-br') {
    const fields = [
      item.prompt,
      item.answer,
      item.target,
      item.lemma,
      item.sentence,
      item.hint,
      item.explanation,
      item.sentenceTranslation,
      item.reading,
      ...(item.acceptedAnswers ?? []),
    ];
    for (const field of fields) {
      if (!field) continue;
      const match = key(field).match(portugueseForms);
      if (match) throw new Error(`${label} uses a European Portuguese form "${match[0]}"`);
    }
  }
}

// Discovery folds accents independently of the language-specific grading rules.
export function topicKey(value: string) {
  return (
    key(value)
      .normalize('NFD')
      // Keep vowel signs in scripts such as Devanagari.
      .replace(
        /([\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Arabic}\p{Script=Hebrew}])\p{M}+/gu,
        '$1',
      )
      .normalize('NFC')
      .replaceAll('ı', 'i')
      .replaceAll('đ', 'd')
      .replaceAll('ς', 'σ')
      // These scripts commonly omit spaces between words. Segment names and queries alike.
      .replace(/[\p{Script=Thai}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+/gu, (run) =>
        Array.from(words.segment(run), (part) => part.segment).join(' '),
      )
      .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
      .trim()
  );
}

export function deckNames(deck: DeckMetadata) {
  return new Set([deck.id, deck.title, ...deck.aliases].map(topicKey).filter(Boolean));
}

export function loadDeckMetadata(directory?: string): DeckMetadata[] {
  const root = join(resolveContentDirectory(directory), 'decks');
  if (!existsSync(root)) return [];
  const languages = new Set<string>();
  const names = new Set<string>();
  return readdirSync(root)
    .sort()
    .map((slug) => {
      const dir = join(root, slug);
      const info = read(join(dir, 'deck.yaml'), metadata);
      if (info.id !== slug) throw new Error(`${dir} must match deck id`);
      unique(languages, key(info.language), dir);
      for (const name of deckNames(info)) unique(names, name, dir);
      info.levels.sort();
      return info;
    });
}

export function loadDecks(directory?: string): CatalogDeck[] {
  const ids = new Set<string>();
  return loadDeckMetadata(directory).map((info) => {
    const dir = join(resolveContentDirectory(directory), 'decks', info.id);
    const files = new Set(readdirSync(dir));
    files.delete('deck.yaml');
    const stems = new Set<string>();
    const cards = info.levels.flatMap((expected) => {
      const name = `${expected.toLowerCase()}.yaml`;
      const file = join(dir, name);
      if (!files.delete(name)) throw new Error(`${file} missing or repeated level`);
      const batch = read(file, z.array(card).min(1));
      const lemmas = new Set<string>();
      for (const item of batch) {
        validateCard(item, info, `${file} card ${item.id}`);
        if (item.lemma) unique(lemmas, JSON.stringify([key(item.lemma), item.cardType]), file);
        if (item.level !== expected) throw new Error(`${file} has wrong level for ${item.id}`);
        unique(ids, item.id, file);
        unique(stems, key(item.prompt), file);
      }
      if (batch.length >= 3 && new Set(batch.map((item) => item.cardType)).size < 3)
        throw new Error(`${file} needs recognition, cloze and production cards`);
      return batch.sort((a, b) => a.frequencyRank - b.frequencyRank);
    });
    if (files.size) throw new Error(`${dir} contains undeclared files ${[...files].join(', ')}`);
    return { ...info, cards };
  });
}

function lazyCatalog<T>(load: () => T[]) {
  let catalog: T[] | undefined;
  let retryAfter = 0;
  return () => {
    if (catalog) return catalog;
    // A broken catalog must not trigger a full synchronous parse on every request.
    if (Date.now() < retryAfter) throw new Error('Flashcard catalog unavailable');
    try {
      catalog = load();
      return catalog;
    } catch (error) {
      retryAfter = Date.now() + 60_000;
      throw error;
    }
  };
}

export function lazyDecks(load: () => CatalogDeck[] = loadDecks) {
  return lazyCatalog(load);
}

export const defaultDecks = lazyDecks();
export const defaultDeckMetadata = lazyCatalog(loadDeckMetadata);
