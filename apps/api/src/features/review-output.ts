import { z } from 'zod';

export const reviewFields = {
  reviewSummary: z
    .looseObject({ count: z.number(), message: z.string(), due: z.boolean() })
    .optional(),
  reviewInstruction: z.string().optional(),
  reviewDisclosure: z.string().optional(),
};

export const creationStep = {
  next: z.string().optional(),
  arguments: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
  nextStep: z.string().optional(),
};

// Preserve the individual turn schemas, including nested quiz and lesson unions.
export function withReviewFields(schema: z.ZodType): z.ZodType {
  if (schema instanceof z.ZodUnion)
    return z.union(schema.options.map((option) => withReviewFields(option as z.ZodType)));
  return schema instanceof z.ZodObject ? schema.extend(reviewFields) : schema;
}

export function deckTrial(name: string, result: { status: number; body: unknown }) {
  if (name !== 'save_review_items' || result.status >= 400) return [];
  const { deckId } = result.body as { deckId?: string };
  return deckId
    ? [
        {
          type: 'text' as const,
          text: `Offer to try a card now with get_next_activity using deckId ${deckId}.`,
        },
      ]
    : [];
}
