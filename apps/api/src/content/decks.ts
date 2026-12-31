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

export type CardIssue = (field: string, rule: string) => void;

export function validateCard(
  item: AuthoredCard,
  deck: Pick<DeckMetadata, 'language' | 'variant'>,
  report: CardIssue,
) {
  if (item.cardType === 'cloze' && !hasOneBlank(item.prompt))
    report('prompt', 'Use exactly one ___ blank for a cloze card.');
  const policy = languagePolicy(deck.language);
  const normalize = (value: string) => recallKey(value, policy?.language);
  const seen = new Set<string>();
  const inspect = (field: string, value: string | undefined, bilingual = false) => {
    if (!value) return;
    if (policy && !validTarget(value, policy, bilingual)) {
      const scripts = new Set(policy.scripts);
      if (bilingual) scripts.add('Latin');
      // Identify a misplaced character without quoting the learner's sentence or answer.
      const letter = Array.from(value.normalize('NFC')).find(
        (char) => /\p{L}/u.test(char) && !validTarget(char, policy, bilingual),
      );
      const example = letter ? ` “${letter}”` : '';
      report(
        field,
        `This field contains an unexpected script${example}. Use ${[...scripts].join(' or ')} characters allowed for ${policy.id}.`,
      );
    }
    if (deck.variant?.toLowerCase() === 'pt-br') {
      const match = key(value).match(portugueseForms);
      if (match) {
        const form = match[0].length <= 24 ? ` “${match[0]}”` : '';
        report(field, `Replace the European Portuguese form${form} with Brazilian Portuguese.`);
      }
    }
  };
  for (const [index, answer] of [item.answer, ...(item.acceptedAnswers ?? [])].entries()) {
    const field = index ? `acceptedAnswers.${index - 1}` : 'answer';
    if (!/[\p{L}\p{N}]/u.test(normalize(answer)))
      report(field, 'Use a gradable answer with a letter or number.');
    const reveals = (text: string) => leaks(text, answer) || leaks(text, answer, normalize);
    const inPrompt = reveals(item.prompt);
    const inHint = item.hint && reveals(item.hint);
    if (inPrompt) report('prompt', `The prompt reveals ${field}. Remove it from the prompt.`);
    if (inHint) report('hint', `The hint reveals ${field}. Remove it from the hint.`);
    if (item.hint && !inPrompt && !inHint && reveals(`${item.prompt} ${item.hint}`))
      report('hint', `The prompt and hint together reveal ${field}. Rewrite the hint.`);
    if (seen.has(answer)) report(field, 'Remove this duplicate answer.');
    seen.add(answer);
    const romanized =
      index && policy?.romanizedAnswers && /^[\p{Script=Latin}\p{P} 0-9]+$/u.test(answer);
    inspect(field, answer, item.cardType === 'recognition' || Boolean(romanized));
  }
  if (policy && !policy.scripts.includes('Latin') && !item.reading)
    report('reading', 'This language requires reading. Include a pronunciation guide.');
  inspect('prompt', item.prompt, item.cardType === 'production');
  for (const field of ['lemma', 'target', 'sentence'] as const) inspect(field, item[field]);
  for (const field of ['explanation', 'hint', 'reading', 'sentenceTranslation'] as const)
    inspect(field, item[field], true);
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
        validateCard(item, info, (field, rule) => {
          throw new Error(`${file} card ${item.id} ${field} ${rule}`);
        });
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
