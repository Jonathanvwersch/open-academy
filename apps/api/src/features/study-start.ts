import { z } from 'zod';

export const authoringOnly = z
  .boolean()
  .optional()
  .describe('Set true when building only to skip study offers.');

export const buildGuidance =
  'For building only set authoringOnly true. Otherwise offer lesson 1 or a first card once after all saves. Wait for consent.';

export function lessonStart(lessonId: string, courseId?: string) {
  return {
    next: 'read_lesson',
    arguments: { lessonId, ...(courseId && { courseId }) },
    nextStep: `After the final save, unless building only or already asked, offer once. Want to try the first lesson now? It takes about 5 minutes. If yes, call read_lesson with lessonId ${lessonId}${courseId ? ` and courseId ${courseId}` : ''}.`,
  };
}

export function deckStart(deckId: string) {
  return {
    next: 'get_next_activity',
    arguments: { deckId },
    nextStep: `After the final save, unless building only or already asked, offer once. Want to try the first card now? If yes, call get_next_activity with deckId ${deckId}.`,
  };
}
