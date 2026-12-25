import { z } from 'zod';
import { exercise, tutoring } from './common.js';

const placementQuestion = z.object({
  complete: z.literal(false),
  courseTitle: z.string(),
  questionNumber: z.number(),
  maxQuestions: z.number(),
  exercise,
  target: z.object({
    kind: z.literal('placement'),
    placementId: z.string(),
    exerciseId: z.string(),
  }),
  next: z.literal('submit_answer'),
  tutoring,
});
export const placementAnswer = z.union([
  placementQuestion,
  z
    .object({
      complete: z.literal(true),
      next: z.literal('get_placement_question'),
      placementId: z.string(),
    })
    .describe('Fetch placement results with this placement ID.'),
]);
const placementResults = z.object({
  courseId: z.string(),
  courseTitle: z.string(),
  placedOut: z.array(z.string()),
  foundationsPlacedOut: z.array(z.string()),
  movedBack: z.array(z.string()),
  topicsTotal: z.number(),
  topicsDone: z.number(),
  firstTopic: z.string().nullable(),
  skills: z
    .array(
      z.object({
        id: z.string(),
        label: z.string(),
        level: z.number().nullable(),
        note: z.string().optional(),
      }),
    )
    .optional(),
  skillMap: z.string().optional(),
  guidance: z.string().optional(),
});
export const timedQuiz = z.object({
  id: z.string().describe('Use as quizId for status, grading or review.'),
  sessionId: z.string().optional(),
  startedAt: z.string(),
  deadline: z.string(),
  serverNow: z.string(),
  totalItems: z.number(),
  unanswered: z.number(),
  expired: z.boolean(),
  retake: z.boolean(),
  remainingSeconds: z.number().nullable(),
  question: z.object({ position: z.number(), number: z.number(), exercise }).nullable(),
  result: z
    .object({
      score: z.number().nullable(),
      xpAwarded: z.number().nullable(),
      topics: z.array(
        z.object({
          conceptId: z.string(),
          title: z.string(),
          missed: z.boolean(),
          reviewed: z.boolean(),
        }),
      ),
      retake: z.object({ id: z.string().nullish(), eligible: z.boolean() }),
    })
    .nullable()
    .describe('Available after grading.'),
  target: z
    .object({
      kind: z.literal('timed_quiz'),
      quizId: z.string(),
      position: z.number(),
      questionId: z.string(),
    })
    .optional(),
  tutoring: tutoring.optional(),
  next: z.enum(['submit_answer', 'finish_quiz']).optional(),
  arguments: z
    .object({ quiz: z.object({ kind: z.literal('timed'), quizId: z.string() }) })
    .optional(),
  reviewTool: z.literal('review_quiz').optional(),
  instructions: z.string().optional(),
});
export const assessmentOutputs = {
  start_placement: z.object({
    id: z.string().describe('Pass as placementId to get_placement_question.'),
  }),
  get_placement_question: z.union([placementQuestion, placementResults]),
  placement_unknown: placementAnswer,
  start_timed_quiz: timedQuiz,
  timed_quiz_status: timedQuiz,
  finish_timed_quiz: timedQuiz,
  retake_timed_quiz: timedQuiz,
  review_timed_quiz: z.object({
    quizId: z.string(),
    score: z.number().nullable(),
    unanswered: z.number(),
    questions: z.array(
      z.object({
        number: z.number(),
        conceptId: z.string(),
        title: z.string(),
        question: exercise,
        yourAnswer: z.string(),
        correct: z.boolean().nullable(),
        correctAnswer: z.string(),
        solution: z.string(),
      }),
    ),
  }),
  start_quiz_followups: z.object({
    sessionId: z.string().describe('Resume this review session with get_next_activity.'),
  }),
};
