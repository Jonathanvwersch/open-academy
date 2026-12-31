import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import type { CatalogDeck } from '../../content/decks.js';
import { idempotentWrite, read } from '../mcp-tool-annotations.js';
import { catalogListing, deckId, deckOutputs, startDeck } from './decks.js';
import { guestDeckHint } from './guest-deck-guidance.js';
import { type GuestReviews, registerGuestDeckTools } from './guest-deck-tools.js';
import type { StudyAccess } from './study-activity.js';
import type { studyTool } from './study-tool-registry.js';
import { type TopicSearch, topicInput, topicOutput } from './topic-search.js';

const catalogUnavailable = 'The flashcard catalog is temporarily unavailable. Try again later.';

export function registerDeckTools(
  tool: ReturnType<typeof studyTool>,
  access: StudyAccess,
  search: TopicSearch,
) {
  const unavailable = { status: 409 as const, body: { error: 'Deck storage is unavailable.' } };
  const decks = access.reviewItems?.decks;
  tool(
    'list_decks',
    'List flashcard decks',
    'Use when browsing decks or checking due and mastered counts. Returns available and started decks. Guests can use start_deck. With a query, returns matching public courses, lessons and decks. Do not use when opening a card. Use get_next_activity with deckId.',
    topicInput,
    read,
    async (_, { query, offset }) => {
      if (!query) return decks?.list() ?? unavailable;
      try {
        return { status: 200, body: await search(query, offset) };
      } catch {
        return { status: 409, body: { error: catalogUnavailable } };
      }
    },
  );
  tool(
    'start_deck',
    'Start a flashcard deck',
    'Use when a learner chooses a catalog deck, including as a guest. Returns the saved starting level and situation, current level and unlocked count. A different selection returns a conflict with the saved settings. Do not use when creating a custom deck. Use save_review_items with deckTitle after independent review.',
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

export function registerPublicDecks(
  server: McpServer,
  catalog: () => CatalogDeck[],
  search: TopicSearch,
  resolve?: GuestReviews,
) {
  registerGuestDeckTools(server, catalog, resolve);
  server.registerTool(
    'list_decks',
    {
      title: 'List flashcard decks',
      description: `Use when browsing public flashcards. Returns available decks, levels and card counts. With a query, returns matching public courses, lessons and decks. Guests can use start_deck. Do not use when opening a card. ${guestDeckHint}`,
      inputSchema: topicInput,
      outputSchema: topicOutput
        .partial()
        .extend({ decks: z.union([topicOutput.shape.decks, deckOutputs.list_decks.shape.decks]) }),
      annotations: read,
      _meta: { securitySchemes: [{ type: 'noauth' }] },
    },
    async ({ query, offset }) => {
      try {
        const guest = query ? undefined : await resolve?.(false);
        const result = query
          ? await search(query, offset)
          : guest
            ? deckOutputs.list_decks.parse((await guest.reviews.decks.list()).body)
            : { decks: catalogListing(catalog()), hint: guestDeckHint };
        return {
          content: [{ type: 'text', text: JSON.stringify(result) }],
          structuredContent: result,
        };
      } catch {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: catalogUnavailable,
            },
          ],
        };
      }
    },
  );
}
