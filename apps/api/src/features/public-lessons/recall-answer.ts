import { leaks } from '../../content/decks.js';
import { recallKey } from '../../content/recall-key.js';
import type { reviewItems } from '../../db/review-item-schema.js';

export { recallKey };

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
