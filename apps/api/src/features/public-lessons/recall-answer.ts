import { leaks } from '../../content/decks.js';
import { recallKey } from '../../content/recall-key.js';
import type { reviewItems } from '../../db/review-item-schema.js';

export { recallKey };

type Item = Omit<typeof reviewItems.$inferInsert, 'cardId' | 'sessionId'>;
type Answers = Pick<Item, 'answer' | 'acceptedAnswers'>;

// The save audit tries several inputs per answer. Normalize the accepted set once.
export function recallGrader(item: Answers, deck?: string | null) {
  const keys = new Set(
    [item.answer, ...(item.acceptedAnswers ?? [])].map((value) => recallKey(value, deck)),
  );
  return (answer: string) => {
    const submitted = recallKey(answer, deck);
    return /[\p{L}\p{N}]/u.test(submitted) && keys.has(submitted);
  };
}

export function gradesCorrectly(item: Answers, answer: string, deck?: string | null) {
  return recallGrader(item, deck)(answer);
}

export function clues(item: Item, deck?: string | null) {
  const normalize = (value: string) => recallKey(value, deck);

  const hidden = [
    item.answer,
    ...(item.acceptedAnswers ?? []),
    item.sentence,
    item.sentenceTranslation,
  ];
  function safe(value?: string | null) {
    if (!value) return;
    if (!hidden.some((answer) => answer && leaks(value, answer, normalize))) return value;
  }
  // A transliteration can spell out a missing answer without matching its script.
  // Only recognition prompts show the word being read. Omit appended examples.
  const readsPrompt =
    item.cardType === 'recognition' && !!item.target && leaks(item.prompt, item.target);
  return {
    hint: safe(item.hint),
    reading: readsPrompt ? safe(item.reading?.split(/\|| · /u, 1)[0].trim()) : undefined,
  };
}
