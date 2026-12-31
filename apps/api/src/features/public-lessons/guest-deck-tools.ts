import type { McpServer } from '@modelcontextprotocol/server';
import type { EngineResult } from '@open-academy/engine';
import { z } from 'zod';
import type { CatalogDeck } from '../../content/decks.js';
import { reviewChecklist, reviewDraft } from '../authoring-review.js';
import { idempotentUpdate, idempotentWrite, read, update, write } from '../mcp-tool-annotations.js';
import { creationStep } from '../review-output.js';
import { deckOutputs, deckSelection, filters, startDeck, starterCard } from './decks.js';
import { chooseGuestDeck, guestDeckHint, missingGuestSession } from './guest-deck-guidance.js';
import { type learnerReviewItems, saveReviewItems } from './review-items.js';

type Reviews = ReturnType<typeof learnerReviewItems>;
export type GuestReviews = (
  create: boolean,
) => Promise<
  | { reviews: Reviews; created: boolean; service?: import('../review-summary.js').ReviewService }
  | undefined
>;

export function registerGuestDeckTools(
  server: McpServer,
  catalog: () => CatalogDeck[],
  resolve?: GuestReviews,
) {
  function tool<T extends z.ZodObject>(
    name: string,
    title: string,
    description: string,
    inputSchema: T,
    outputSchema: z.ZodObject,
    annotations: typeof read,
    create: boolean | ((args: z.output<T>) => boolean | string),
    run: (
      reviews: Reviews,
      args: z.output<T>,
      service?: import('../review-summary.js').ReviewService,
    ) => Promise<EngineResult | string>,
  ) {
    server.registerTool(
      name,
      {
        title,
        description: `${description} ${guestDeckHint}`,
        inputSchema: inputSchema as z.ZodObject,
        outputSchema: outputSchema.extend({ hint: z.string().optional() }),
        annotations,
        _meta: { securitySchemes: [{ type: 'noauth' }] },
      },
      async (args) => {
        try {
          const input = args as z.output<T>;
          const allowCreate = typeof create === 'function' ? create(input) : create;
          const guest = await resolve?.(allowCreate === true);
          if (!guest && typeof allowCreate === 'string')
            return error(JSON.stringify({ error: allowCreate }));
          if (!guest && name === 'save_review_items' && !allowCreate)
            return error(
              `Check deckId. ${missingGuestSession} Restore the original session and call save_review_items {deckId, items}.`,
            );
          if (!guest && name === 'get_next_activity')
            return error(`${missingGuestSession} ${chooseGuestDeck}`);
          if (!guest)
            return error(
              allowCreate
                ? `Guest storage is unavailable. ${missingGuestSession}`
                : missingGuestSession,
            );
          const raw = await run(guest.reviews, input, guest.service);
          if (typeof raw === 'string') return error(raw);
          const result = guest.service ? await guest.service.finish(name, args, raw) : raw;
          const body = result.body as Record<string, unknown>;
          const response = guest.created ? { ...body, hint: guestDeckHint } : body;
          const content = [{ type: 'text' as const, text: JSON.stringify(response) }];
          return result.status >= 400
            ? { content, isError: true }
            : { content, structuredContent: response };
        } catch {
          return error('Guest deck storage is unavailable. Try again later.');
        }
      },
    );
  }
  for (const name of ['end_session', 'get_study_progress']) {
    tool(
      name,
      name === 'end_session' ? 'End deck study' : 'View deck progress',
      'Use when finishing deck study or returning to it. Returns a review summary. Do not use when grading a card.',
      z.strictObject({}),
      z.looseObject({ status: z.string() }),
      name === 'end_session' ? idempotentUpdate : read,
      false,
      async () => ({ status: 200, body: { status: name === 'end_session' ? 'ended' : 'saved' } }),
    );
  }
  tool(
    'update_study_settings',
    'Pause or resume deck reviews',
    'Use when the learner says stop reviews or asks to resume. Returns the saved choice. Do not use when browsing decks.',
    z.strictObject({
      reviewsEnabled: z.boolean().describe('Set false to pause reviews or true to resume.'),
    }),
    z.object({ reviewsEnabled: z.boolean() }),
    idempotentUpdate,
    true,
    async (_, args, service) =>
      service?.setEnabled(args.reviewsEnabled) ?? { status: 404, body: {} },
  );
  tool(
    'start_deck',
    'Start a flashcard deck',
    'Use when a guest chooses a catalog deck. Returns the starting level and unlocked count. Do not use when creating a custom deck. Use save_review_items with deckTitle after independent review.',
    startDeck,
    deckOutputs.start_deck,
    idempotentWrite,
    (args) => {
      // An existing guest can resume a saved selection. Never create a guest for an invalid one.
      const selection = deckSelection(catalog(), args);
      return selection.error ?? true;
    },
    (reviews, args) => reviews.decks.start(args),
  );
  tool(
    'save_review_items',
    'Save flashcards',
    `Use when adding cards with deckId or creating a custom deck with deckTitle. Returns the deck ID, count and due date. Do not use when saving notes. ${reviewDraft} ${reviewChecklist}`,
    saveReviewItems.refine(({ deckId, deckTitle }) => Boolean(deckId) !== Boolean(deckTitle), {
      path: ['deckId'],
      message: 'Supply exactly one of deckId or deckTitle.',
    }),
    z.object({ ...creationStep, deckId: z.string(), saved: z.number(), dueAt: z.string() }),
    write,
    ({ deckTitle, deckId }) => Boolean(deckTitle && !deckId),
    (reviews, args) => reviews.save(args),
  );
  tool(
    'get_next_activity',
    'Review a flashcard',
    'Use when opening a due flashcard. Omit deckId to resume the only started deck. Returns the prompt and answer target or deck status. Do not use when browsing decks.',
    z.strictObject({
      ...filters,
      reviewNow: z
        .boolean()
        .optional()
        .describe('Only after an explicit request to review during a pause.'),
    }),
    z.looseObject({ stage: z.string() }),
    read,
    false,
    async (reviews, { reviewNow, ...filter }) => {
      const deckId = filter.deckId ?? (await reviews.decks.onlyDeckId());
      if (!deckId) return chooseGuestDeck;
      return (
        (await reviews.next(undefined, undefined, reviewNow, { ...filter, deckId })) ?? {
          status: 200,
          body: { stage: 'no_due_cards', next: 'list_decks' },
        }
      );
    },
  );
  tool(
    'submit_answer',
    'Answer a flashcard',
    'Use when recording the learner’s own flashcard answer. Returns feedback and the next step. Do not use when asking for a hint.',
    z
      .strictObject({
        target: z
          .strictObject({
            kind: z.literal('exercise'),
            mode: z.literal('review'),
            sessionId: z.uuid(),
            activityId: z.uuid(),
            exerciseId: z.string(),
            expectedAttempt: z.int().positive(),
          })
          .or(starterCard)
          .describe('Copy the exact target from the card.'),
        answer: z
          .union([z.string().max(8000), z.number()])
          .optional()
          .describe('The learner’s answer.'),
        dontRemember: z
          .boolean()
          .optional()
          .describe('Only when the learner cannot recall the answer. Omit answer.'),
      })
      .refine(({ answer, dontRemember }) =>
        dontRemember ? answer === undefined : typeof answer === 'number' || Boolean(answer?.trim()),
      ),
    z.looseObject({ status: z.string() }),
    update,
    ({ target }) => target.kind === 'starter_card',
    (reviews, args) => reviews.submit(args.target, args.answer, args.dontRemember),
  );
}

function error(text: string) {
  return { isError: true, content: [{ type: 'text' as const, text }] };
}
