import { z } from 'zod';
import { idempotentWrite, read } from '../mcp-tool-annotations.js';
import { deckId, startDeck } from './decks.js';
import type { StudyAccess } from './study-activity.js';
import type { studyTool } from './study-tool-registry.js';
export function registerDeckTools(tool: ReturnType<typeof studyTool>, access: StudyAccess) {
  const unavailable = { status: 409 as const, body: { error: 'Deck storage is unavailable.' } };
  const decks = access.reviewItems?.decks;
  tool(
    'list_decks',
    'List flashcard decks',
    'Use when browsing decks or checking due and mastered counts. Returns available and started decks. Do not use when opening a card. Use get_next_activity with deckId.',
    z.strictObject({}),
    read,
    async () => decks?.list() ?? unavailable,
  );
  tool(
    'start_deck',
    'Start a flashcard deck',
    'Use when a signed-in learner chooses a catalog deck. Returns the saved starting level and situation, current level and unlocked count. A different selection returns a conflict with the saved settings. Do not use when creating a custom deck. Use save_review_items with deckTitle.',
    startDeck,
    idempotentWrite,
    async (_, args) => decks?.start(args) ?? unavailable,
  );
  tool(
    'export_deck_anki',
    'Export a deck for Anki',
    'Use when a signed-in learner requests an Anki export. Returns the title, card count and tab-separated text with Basic and Cloze note types, cloze markup, explanations, hints, readings, sentences, translations and nested tags. Includes locked cards in the selected levels and situation. Do not use when reviewing cards.',
    z.strictObject({ deckId }),
    read,
    async (_, { deckId }) => decks?.exportAnki(deckId) ?? unavailable,
  );
}
