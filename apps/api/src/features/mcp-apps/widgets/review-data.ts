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
const reviewTarget = z.strictObject({
  kind: z.literal('exercise'),
  mode: z.literal('review'),
  sessionId: id,
  activityId: id,
  exerciseId: id,
  expectedAttempt: z.int().positive(),
});
export const review = activity
  .extend({
    stage: z.literal('question'),
    kind: z.literal('review'),
    next: z.literal('submit_answer'),
    sessionId: id,
    activityId: id,
    question: exercise.extend({ id }),
    target: reviewTarget,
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
  answeredTarget: reviewTarget.optional().catch(undefined),
  outcome: z.enum(['correct', 'incorrect']).optional(),
  correct: z.number().optional().catch(undefined),
  assisted: z.boolean().optional().catch(undefined),
  dontRemember: z.boolean().optional().catch(undefined),
  attemptId: text,
  reviewTitle: text,
  saved: z.boolean().optional().catch(undefined),
  activityCompleted: z.boolean().optional().catch(undefined),
  graded_by: text,
  feedback: text,
  correctAnswer: text,
  solution: text,
  explanation: text,
  exemplar: text,
  retryAllowed: z.boolean().optional().catch(undefined),
});
export function gradedReview(data: unknown) {
  const grade = receipt.safeParse(data).data;
  if (!grade || (!grade.outcome && grade.correct === undefined && !grade.assisted)) return;
  const outcome = grade.outcome ?? ((grade.correct ?? 0) > 0 ? 'correct' : 'incorrect');
  return { ...grade, outcome, nextReview: playable.safeParse(data).data };
}

function substantive(value?: string | null) {
  return value
    ?.replace(
      /^[ \t]*(?:(?:covered every key idea|missed a key idea|marked for review|correct|incorrect)(?:[.!?…]+(?=\s|$)|(?=[ \t]*$))[ \t]*)+/gim,
      '',
    )
    .trim();
}

export function reviewDisplay(grade: NonNullable<ReturnType<typeof gradedReview>>, forgot = false) {
  const outcome = forgot || grade.dontRemember ? 'review' : grade.outcome;
  const answer = grade.correctAnswer?.trim() || grade.exemplar?.trim();
  if (grade.graded_by === 'exact' && outcome !== 'correct' && !grade.retryAllowed && answer) {
    const detail = grade.explanation?.trim();
    return { outcome, explanation: detail && detail !== answer ? `${answer}\n${detail}` : answer };
  }
  const explanation = [grade.solution, grade.explanation, grade.feedback]
    .map(substantive)
    .find((text) => text && text !== answer);
  return { outcome, explanation: explanation || (grade.retryAllowed ? undefined : answer) };
}

const feedback = z.object({ feedback: z.string().trim().min(1) });
export function reviewFeedback(data: unknown, content?: unknown) {
  return (
    feedback.safeParse(data).data?.feedback ??
    feedback.safeParse(payload({ content })).data?.feedback
  );
}
