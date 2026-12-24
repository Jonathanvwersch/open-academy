import { z } from 'zod';

const id = z.string().min(1);
const option = z.object({ id, text: z.string(), label: z.string().optional() });
const exercise = z.object({
  type: id,
  prompt: id,
  code: z.string().optional(),
  options: z.array(option).optional(),
  multi: z.boolean().optional(),
  rubric: z.array(z.object({ id, criterion: id })).optional(),
  fix_options: z.array(option).optional(),
});
const lesson = { conceptId: id, activityId: id };
const target = z.strictObject({ ...lesson, kind: z.literal('lesson_quiz'), itemId: id });
const turn = z
  .object({
    ...lesson,
    stage: z.literal('lesson_quiz'),
    next: z.literal('submit_answer'),
    questionNumber: z.int().positive(),
    totalQuestions: z.int().positive(),
    question: exercise,
    target,
    saved: z.boolean().optional(),
    feedback: z.string().optional(),
  })
  .refine(
    (data) =>
      data.target.activityId === data.activityId &&
      data.target.conceptId === data.conceptId &&
      data.questionNumber <= data.totalQuestions &&
      (data.question.type !== 'mc' || data.question.options?.length) &&
      (data.question.type !== 'debug' || data.question.fix_options?.length),
  );
const finished = z.object({
  ...lesson,
  stage: z.literal('lesson_quiz_finished'),
  next: z.literal('finish_lesson_quiz'),
});
const summary = z
  .object({
    run: z.object({
      quiz: z.object({
        last: z.object({
          attemptId: id,
          passed: z.boolean(),
          score: z.number(),
          correctCount: z.int(),
          total: z.int(),
        }),
        reviewRequired: z
          .array(z.object({ title: id, needed: z.int(), answered: z.int() }))
          .optional(),
      }),
    }),
    nextLesson: z.object({ title: id }).optional(),
    nextStep: z.string().optional(),
  })
  .transform((data) => ({ ...data, stage: 'summary' as const }));
export const quizData = z.union([turn, finished, summary]);
export type Turn = z.infer<typeof turn>;
export type Summary = z.infer<typeof summary>;

export const review = z.object({
  items: z.array(
    z.object({
      exercise,
      solution: z.string(),
      correct: z.number(),
      yourAnswer: z.string().nullish(),
      correctAnswer: z.string().nullish(),
    }),
  ),
});

export function answerFor(question: Turn['question'], selected: string[], input: string) {
  const value = input.trim();
  switch (question.type) {
    case 'mc':
      return question.multi ? selected : selected[0];
    case 'debug':
      return { line: Number(value), fixId: selected[0] };
    case 'explain':
      return { text: value, metCriteria: selected };
    case 'numeric':
      return Number.isFinite(Number(value)) ? Number(value) : value;
    default:
      return value;
  }
}
