import { z } from 'zod';
import { exercise } from './exercise.js';

const id = z.string().min(1);
const activity = z.object({
  stage: id.optional(),
  title: z.string().nullish(),
  next: id.optional(),
});
const review = activity
  .extend({
    stage: z.literal('question'),
    kind: z.literal('review'),
    next: z.literal('submit_answer'),
    sessionId: id,
    activityId: id,
    question: exercise.extend({ id }),
    target: z.strictObject({
      kind: z.literal('exercise'),
      mode: z.literal('review'),
      sessionId: id,
      activityId: id,
      exerciseId: id,
      expectedAttempt: z.int().positive(),
    }),
  })
  .refine(
    ({ sessionId, activityId, target, question }) =>
      target.sessionId === sessionId &&
      target.activityId === activityId &&
      target.exerciseId === question.id &&
      (question.type !== 'mc' || question.options?.length) &&
      (question.type !== 'debug' || question.fix_options?.length),
  );
export type Review = z.infer<typeof review>;

export function classify(data: unknown) {
  const turn = review.safeParse(data);
  if (turn.success) return { type: 'review', turn: turn.data } as const;
  return { type: 'chat', ...activity.parse(data) } as const;
}

const receipt = z.object({
  outcome: z.enum(['correct', 'incorrect']),
  feedback: z.string().nullish(),
  correctAnswer: z.string().optional(),
  solution: z.string().nullish(),
  exemplar: z.string().nullish(),
  retryAllowed: z.boolean().optional(),
});

export function gradedReview(data: unknown) {
  const grade = receipt.safeParse(data);
  if (!grade.success) return undefined;
  return { ...grade.data, nextReview: review.safeParse(data).data };
}

const feedback = z.object({ feedback: z.string().min(1) });

export function reviewFeedback(data: unknown, content?: unknown) {
  const message = feedback.safeParse(data).data?.feedback;
  if (message || !Array.isArray(content)) return message;
  const text = content[0]?.text;
  if (typeof text !== 'string') return;
  try {
    return feedback.safeParse(JSON.parse(text)).data?.feedback;
  } catch {
    // Only display explicit feedback from the tool's JSON response.
    return undefined;
  }
}
