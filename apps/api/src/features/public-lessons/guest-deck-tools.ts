import type { McpServer } from '@modelcontextprotocol/server';
import type { EngineResult } from '@open-academy/engine';
import { z } from 'zod';
import { reviewChecklist, reviewDraft } from '../authoring-review.js';
import { idempotentWrite, read, update, write } from '../mcp-tool-annotations.js';
import { deckId, deckOutputs, filters, startDeck } from './decks.js';
import { type learnerReviewItems, saveReviewItems } from './review-items.js';

type Reviews = ReturnType<typeof learnerReviewItems>;
export type GuestReviews = (create: boolean) => Promise<Reviews | undefined>;

export function registerGuestDeckTools(server: McpServer, resolve?: GuestReviews) {
  function tool<T extends z.ZodObject>(
    name: string,
    title: string,
    description: string,
    inputSchema: T,
    outputSchema: z.ZodObject,
    annotations: typeof read,
    create: boolean,
    run: (reviews: Reviews, args: z.output<T>) => Promise<EngineResult>,
  ) {
    server.registerTool(
      name,
      {
        title,
        description,
        inputSchema: inputSchema as z.ZodObject,
        outputSchema,
        annotations,
        _meta: { securitySchemes: [{ type: 'noauth' }] },
      },
      async (args) => {
        try {
          const reviews = await resolve?.(create);
          if (!reviews)
            return error(
              create
                ? 'Guest storage is unavailable. Try again later.'
                : 'Use start_deck first. If your client does not keep cookies, connect to the study server as a guest.',
            );
          const result = await run(reviews, args as z.output<T>);
          const content = [{ type: 'text' as const, text: JSON.stringify(result.body) }];
          return result.status >= 400
            ? { content, isError: true }
            : { content, structuredContent: result.body as Record<string, unknown> };
        } catch {
          return error('Guest deck storage is unavailable. Try again later.');
        }
      },
    );
  }
  tool(
    'start_deck',
    'Start a flashcard deck',
    'Use when a guest chooses a catalog deck. Returns the saved level and unlocked count. Do not use when creating a custom deck. Use save_review_items with deckTitle after independent review.',
    startDeck,
    deckOutputs.start_deck,
    idempotentWrite,
    true,
    (reviews, args) => reviews.decks.start(args),
  );
  tool(
    'save_review_items',
    'Save flashcards',
    `Use when adding cards with deckId or creating a custom deck with deckTitle. Returns the deck ID, count and due date. Do not use when saving notes. ${reviewDraft} ${reviewChecklist}`,
    saveReviewItems,
    z.object({ deckId: z.string(), saved: z.number(), dueAt: z.string() }),
    write,
    true,
    async (reviews, args) =>
      args.deckId || args.deckTitle
        ? reviews.save(args)
        : { status: 400, body: { error: 'Choose a deckId or deckTitle.' } },
  );
  tool(
    'get_next_activity',
    'Review a flashcard',
    'Use when opening a due flashcard. Returns the prompt and answer target or deck status. Do not use when browsing decks.',
    z.strictObject({
      ...filters,
      deckId,
      reviewNow: z
        .boolean()
        .optional()
        .describe('Only after an explicit request to review during a pause.'),
    }),
    z.looseObject({ stage: z.string() }),
    read,
    false,
    async (reviews, { reviewNow, ...filter }) =>
      (await reviews.next(undefined, undefined, reviewNow, filter)) ?? {
        status: 200,
        body: { stage: 'no_due_cards', next: 'list_decks' },
      },
  );
  tool(
    'submit_answer',
    'Answer a flashcard',
    'Use when recording the learner’s own flashcard answer. Returns feedback and the next step. Do not use when asking for a hint.',
    z.strictObject({
      target: z
        .strictObject({
          kind: z.literal('exercise'),
          mode: z.literal('review'),
          sessionId: z.uuid(),
          activityId: z.uuid(),
          exerciseId: z.string(),
          expectedAttempt: z.int().positive(),
        })
        .describe('Copy the exact target from the card.'),
      answer: z
        .union([z.string().max(8000), z.number()])
        .optional()
        .describe('The learner’s answer.'),
      dontRemember: z
        .boolean()
        .optional()
        .describe('Only when the learner cannot recall the answer. Omit answer.'),
    }),
    z.looseObject({ status: z.string() }),
    update,
    false,
    (reviews, args) => reviews.submit(args.target, args.answer, args.dontRemember),
  );
}

function error(text: string) {
  return { isError: true, content: [{ type: 'text' as const, text }] };
}
