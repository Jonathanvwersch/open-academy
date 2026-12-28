import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import { resolveContentDirectory } from './load.js';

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
  language: text,
  sourceLanguage: text,
  levels: z.array(level).min(1),
  description: text,
});
const card = z.strictObject({
  id: text,
  level,
  frequencyRank: z.int().positive(),
  situation,
  cardType,
  prompt: text
    .max(1000)
    .refine(
      (value) => /\p{L}/u.test(value) && /\s|[.!?。！？]/u.test(value),
      'Include sentence context',
    ),
  answer: text.max(1000),
  explanation: text.max(2000),
});
export type CatalogDeck = z.infer<typeof metadata> & { cards: z.infer<typeof card>[] };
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
export function loadDecks(directory?: string): CatalogDeck[] {
  const root = join(resolveContentDirectory(directory), 'decks');
  if (!existsSync(root)) return [];
  const languages = new Set<string>();
  const ids = new Set<string>();
  return readdirSync(root)
    .sort()
    .map((slug) => {
      const dir = join(root, slug);
      const info = read(join(dir, 'deck.yaml'), metadata);
      if (info.id !== slug) throw new Error(`${dir} must match deck id`);
      unique(languages, key(info.language), dir);
      const files = new Set(readdirSync(dir));
      files.delete('deck.yaml');
      const stems = new Set<string>();
      const cards = info.levels.sort().flatMap((expected) => {
        const name = `${expected.toLowerCase()}.yaml`;
        const file = join(dir, name);
        if (!files.delete(name)) throw new Error(`${file} missing or repeated level`);
        const batch = read(file, z.array(card).min(1));
        for (const item of batch) {
          if (item.level !== expected) throw new Error(`${file} has wrong level for ${item.id}`);
          unique(ids, item.id, file);
          unique(stems, key(item.prompt), file);
        }
        const counts = cardType.options.map(
          (type) => batch.filter((c) => c.cardType === type).length,
        );
        if (Math.max(...counts) - Math.min(...counts) > Math.max(1, batch.length / 5))
          throw new Error(`${file} needs balanced card types`);
        return batch.sort((a, b) => a.frequencyRank - b.frequencyRank);
      });
      if (files.size) throw new Error(`${dir} contains undeclared files ${[...files].join(', ')}`);
      return { ...info, cards };
    });
}
