import { z } from 'zod';
import { cardDetails } from '../../content/decks.js';

const deckFields = new Set(['level', 'situation', 'cardType', ...Object.keys(cardDetails)]);

export function taggedCardIssues(items: object[]) {
  return items.flatMap((item, index) =>
    Object.keys(item)
      .filter((field) => deckFields.has(field))
      .map(
        (field) =>
          `Check items.${index}.${field}. Choose a deck for tagged cards or omit this field.`,
      ),
  );
}

export function reviewRetry(args: unknown, standalone: boolean, reuse = true) {
  const input = args && typeof args === 'object' ? args : {};
  const id = 'deckId' in input;
  const title = 'deckTitle' in input;
  const keep =
    reuse && 'creationId' in input && z.uuid().safeParse(input.creationId).success
      ? ' Reuse creationId for this batch.'
      : '';
  if (id !== title)
    return `Call save_review_items {${id ? 'deckId' : 'deckTitle'}, items} with one to ten corrected prompt and answer pairs.${keep}`;
  if (!id && standalone)
    return `Call save_review_items {items} with one to ten prompt and answer pairs.${keep}`;
  return `Call save_review_items {deckId, items} for a started deck or save_review_items {deckTitle, items} for a custom deck. Include one to ten prompt and answer pairs.${keep}`;
}

export function reviewError(issues: string[], retry: string, status: 400 | 404 | 409 = 400) {
  return { status, body: { error: [...issues, retry].join(' '), issues } };
}
