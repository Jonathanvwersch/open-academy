import { z } from 'zod';

import { exercise } from './exercise.js';

const id = z.string().min(1);
const lesson = { conceptId: id, activityId: id };
const target = z.strictObject({ ...lesson, kind: z.literal('lesson_quiz'), itemId: id });
const turn = z
  .object({
    ...lesson,
    quizAttemptId: id.optional(),
    stage: z.literal('lesson_quiz'),
    title: z.string().nullish(),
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
const finished = z
  .object({
    ...lesson,
    stage: z.literal('lesson_quiz_finished'),
    next: z.enum(['finish_quiz', 'finish_lesson_quiz']),
  })
  .transform(({ next, conceptId, activityId, ...data }) => {
    const ref = { conceptId, activityId };
    return {
      ...data,
      ...ref,
      finishCall: {
        name: next,
        arguments: next === 'finish_quiz' ? { quiz: { kind: 'lesson', ...ref } } : ref,
      },
    };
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
    activityCompleted: z.boolean().optional(),
    nextLesson: z.object({ title: id }).optional(),
    nextStep: z.string().optional(),
  })
  .transform((data) => ({
    ...data,
    stage: 'summary' as const,
    ...(data.run.quiz.last.passed && data.activityCompleted !== true
      ? {
          nextLesson: undefined,
          nextStep: 'Your pass is saved. Resume the original lesson in chat.',
        }
      : {}),
  }));
// Timed answers stay in chat. Never run the lesson widget's automatic finish on a timed attempt.
const timed = z
  .object({
    deadline: z.string(),
    expired: z.boolean(),
    unanswered: z.int().nonnegative(),
    result: z.object({ score: z.number().nullable() }).nullable(),
  })
  .transform(({ expired, unanswered, result }) => ({
    stage: 'timed' as const,
    message: result
      ? 'This timed quiz has been graded. Review your answers in chat.'
      : expired
        ? 'Time is up. Finish the quiz in chat.'
        : unanswered
          ? 'The timer is running. Answer the current question in chat.'
          : 'All answers are saved. Finish the timed quiz in chat.',
  }));
export const quizData = z.union([turn, finished, summary, timed]);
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
