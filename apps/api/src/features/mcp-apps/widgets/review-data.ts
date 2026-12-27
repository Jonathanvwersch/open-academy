import { z } from 'zod';
import { exercise } from './exercise.js';
import { payload } from './payload.js';

const id = z.string().min(1);
const activity = z.object({
  stage: id.optional(),
  title: z.string().nullish(),
  next: id.optional(),
  questionNumber: z.int().positive().optional().catch(undefined),
  totalQuestions: z.int().positive().optional().catch(undefined),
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
const lesson = activity
  .extend({
    stage: z.literal('lesson_question'),
    next: z.literal('submit_answer'),
    teaching: z.object({ title: id }).nullish(),
    activityId: id,
    conceptId: id,
    submissionHeld: z.literal(false).optional(),
    question: exercise,
    target: z.strictObject({
      kind: z.literal('lesson'),
      activityId: id,
      conceptId: id,
      problemId: id,
    }),
  })
  .refine(
    ({ target, activityId, conceptId, question }) =>
      target.activityId === activityId &&
      target.conceptId === conceptId &&
      (question.type !== 'mc' || question.options?.length) &&
      (question.type !== 'debug' || question.fix_options?.length),
  );
const playable = z.union([review, lesson]);
export type Review = z.infer<typeof playable>;

export function classify(data: unknown) {
  const turn = playable.safeParse(data);
  if (turn.success) return { type: 'review', turn: turn.data } as const;
  return { type: 'chat', ...activity.parse(data) } as const;
}

const text = z.string().nullish().catch(undefined);
const receipt = z.object({
  outcome: z.enum(['correct', 'incorrect']).optional(),
  correct: z.number().optional().catch(undefined),
  assisted: z.boolean().optional().catch(undefined),
  dontRemember: z.boolean().optional().catch(undefined),
  attemptId: text,
  reviewTitle: text,
  feedback: text,
  correctAnswer: text,
  solution: text,
  exemplar: text,
  nextReviewAt: text,
  answerOptions: z
    .object({ correct: z.array(id).optional(), selected: z.array(id).optional() })
    .optional()
    .catch(undefined),
  retryAllowed: z.boolean().optional().catch(undefined),
});
export function gradedReview(data: unknown) {
  const grade = receipt.safeParse(data).data;
  if (!grade) return;
  const outcome =
    grade.outcome ??
    (grade.assisted
      ? 'incorrect'
      : grade.correct === undefined
        ? undefined
        : grade.correct > 0
          ? 'correct'
          : 'incorrect');
  if (!outcome) return;
  return { ...grade, outcome, nextReview: playable.safeParse(data).data };
}

export function reviewDisplay(grade: NonNullable<ReturnType<typeof gradedReview>>, forgot = false) {
  const expected = grade.correctAnswer || grade.exemplar;
  const outcome = forgot || grade.dontRemember || grade.assisted ? 'review' : grade.outcome;
  return { outcome, expected, showExpected: outcome !== 'correct' && !grade.retryAllowed };
}

const feedback = z.object({ feedback: z.string().trim().min(1) });
export function reviewFeedback(data: unknown, content?: unknown) {
  return (
    feedback.safeParse(data).data?.feedback ??
    feedback.safeParse(payload({ content })).data?.feedback
  );
}
