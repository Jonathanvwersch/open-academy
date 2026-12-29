import { z } from 'zod';
import { args, exercise, next, nextLesson, nextStep, titled, tutoring } from './common.js';
import { note, preferences } from './skills.js';

export const point = z.looseObject({
  id: z.string(),
  status: z.string(),
  round: z.number(),
  answered: z.number(),
  streak: z.number(),
  xpEarned: z.number(),
});
export const retry = z.object({
  after: z.string().nullable(),
  ready: z.boolean(),
  reviewFirst: z.array(titled),
});
export const reviewSteps = z.array(
  z.object({ pointId: z.string(), title: z.string(), answered: z.number(), needed: z.number() }),
);
export const quizResult = z.object({
  attemptId: z.string(),
  attemptNo: z.number(),
  score: z.number(),
  correctCount: z.number(),
  total: z.number(),
  passed: z.boolean(),
  perStep: z.array(
    z.object({ pointId: z.string(), title: z.string(), correct: z.number(), total: z.number() }),
  ),
});
export const answerOptions = z.object({
  selected: z.array(z.string()),
  correct: z.array(z.string()).optional(),
});
const reviewed = {
  yourAnswer: z.string(),
  correctAnswer: z.string(),
  answerOptions: answerOptions.optional(),
  solution: z.string().optional(),
  correct: z.number().nullable(),
};
const problem = z.looseObject({
  id: z.string(),
  knowledgePointId: z.string(),
  exerciseId: z.string(),
  round: z.number(),
  position: z.number(),
  seed: z.number().nullable(),
  practiceOnly: z.boolean().optional(),
  mcpSubmissionHeld: z.boolean().optional(),
});
const pending = problem.extend({ exercise });
const run = z.object({
  id: z.string(),
  status: z.string(),
  needsProgressSync: z.boolean().optional(),
  halted: z.object({ pointId: z.string(), index: z.number() }).optional(),
  retry: retry.optional(),
  where_this_fits: z.string().optional(),
  prerequisites: z.array(titled.loose()).optional(),
  points: z.array(point),
  currentPointId: z.string().nullish(),
  currentPoint: titled
    .extend({ explain: z.string(), worked: z.string(), tldr: z.string().optional() })
    .optional(),
  pending: problem.optional(),
  pendingProblem: pending.optional(),
  pendingPracticeProblem: pending.optional(),
  lastAnswered: problem.optional(),
  lastAnsweredProblem: pending
    .extend({ result: z.object({ ...reviewed, feedback: z.string(), attemptNo: z.number() }) })
    .optional(),
  xpEarned: z.number(),
  quiz: z.object({
    status: z.string(),
    passMark: z.number(),
    questionCount: z.number(),
    reviewRequired: reviewSteps,
    bestPassed: z.boolean(),
    xpAwarded: z.number(),
    last: quizResult.optional(),
    current: z
      .object({
        attemptId: z.string(),
        items: z.array(
          z.looseObject({
            id: z.string(),
            position: z.number(),
            answered: z.boolean(),
            locked: z.boolean().optional(),
            exercise: exercise.nullable(),
          }),
        ),
      })
      .optional(),
  }),
});
export const lessonRun = z.object({
  course: titled
    .extend({ unitNumber: z.number(), unitTitle: z.string(), position: z.string() })
    .nullable(),
  run: run.nullable(),
  tutoring: tutoring.optional(),
});
const lesson = { activityId: z.string(), conceptId: z.string() };
const quizTarget = z.object({ kind: z.literal('lesson_quiz'), ...lesson, itemId: z.string() });
const quizItem = { questionNumber: z.number(), target: quizTarget };
const quizQuestion = { ...quizItem, question: exercise };
const summary = {
  ...lesson,
  quizAttemptId: z.string(),
  totalQuestions: z.number(),
  unanswered: z.number(),
  answersEditable: z.boolean(),
  savedAnswers: z.array(
    z.object({ ...quizItem, target: quizTarget.extend({ revise: z.literal(true) }) }),
  ),
  saved: z.boolean().optional(),
};
export const lessonQuiz = z.union([
  z.object({
    ...summary,
    ...quizQuestion,
    stage: z.literal('lesson_quiz'),
    tutoring,
    upNext: z.object({ ...quizQuestion, canPresentWhileSaving: z.boolean() }).nullable(),
    next: z.literal('submit_answer'),
  }),
  z.object({
    ...summary,
    stage: z.literal('lesson_quiz_finished'),
    upNext: z.null(),
    next: z.literal('finish_quiz'),
    arguments: z.object({ quiz: z.object({ kind: z.literal('lesson'), ...lesson }) }),
  }),
]);
export const teaching = { teaching: titled.optional(), stepProgress: point.optional() };
export const lessonCheck = {
  questionNumber: z.number().optional(),
  totalQuestions: z.number().optional(),
  ...lesson,
  ...teaching,
  stage: z.literal('lesson_question'),
  questionType: z.enum(['extra_practice', 'application_check', 'step_check']),
  tutoring,
  submissionHeld: z.boolean(),
  question: exercise,
  target: z.object({
    kind: z.literal('lesson'),
    ...lesson,
    problemId: z.string(),
    sessionId: z.string().optional(),
  }),
  next: z.literal('submit_answer'),
};
const grade = {
  sessionId: z.string().optional(),
  correctAnswer: z.string().optional(),
  answerOptions: answerOptions.optional(),
  correct: z.number(),
  feedback: z.string(),
  solution: z.string().optional(),
  xpAwarded: z.number(),
  progress: z.object({ points: z.array(point), xpEarned: z.number() }).nullable(),
};
export const lessonAnswer = z.union([
  z.object({ ...grade, ...lessonCheck }),
  z.object({ ...grade, next: z.literal('get_next_activity'), arguments: args.optional() }),
]);
export const ended = z.object({
  stage: z.literal('session_ended'),
  sessionId: z.string(),
  status: z.enum(['completed', 'abandoned']),
  next,
  arguments: args,
  instructions: z.string(),
});
const section = z.object({ number: z.number(), title: z.string() });
const ref = { ...lesson, sessionId: z.string(), title: z.string().nullish() };
const walkthrough = z.object({
  ...ref,
  stage: z.literal('lesson_walkthrough'),
  currentStep: z.number().nullable(),
  steps: z.array(section.extend({ savedStatus: z.string() })),
  step: z.object({ number: z.number(), title: z.string().nullish(), sections: z.array(section) }),
  section: section.extend({ markdown: z.string() }).optional(),
  goal: z.string().optional(),
  motivation: z.string().optional(),
  overview: z.string().optional(),
  guidance: z.string(),
  learnerContext: z
    .object({ preferences, suggestedApproaches: z.array(z.string()), notes: z.array(note) })
    .optional(),
});
export const lessonOutputs = {
  get_current_lesson: z.union([
    z.object({ stage: z.literal('no_current_lesson') }),
    ended,
    z.object({ ...ref, stage: z.literal('lesson_quiz'), next: z.literal('get_next_activity') }),
    walkthrough,
  ]),
  practice_lesson_step: lessonRun,
  start_lesson_quiz: z.union([lessonQuiz, lessonRun]),
  finish_lesson_quiz: lessonRun.extend({
    xpAwarded: z.number(),
    activityCompleted: z.boolean().optional(),
    next: next.optional(),
    nextStep: nextStep.optional(),
    nextLesson: nextLesson.optional(),
    arguments: args.optional(),
  }),
  review_lesson_quiz: z.object({
    attemptId: z.string(),
    items: z.array(
      z.object({
        ...reviewed,
        id: z.string(),
        position: z.number(),
        pointId: z.string(),
        title: z.string(),
        exercise,
        durationMs: z.number().nullish(),
      }),
    ),
  }),
  hold_lesson_answer: z.object({ submissionHeld: z.literal(true) }),
  explain_lesson_problem: z.object({
    correctAnswer: z.string().optional(),
    answerOptions: answerOptions.optional(),
    assisted: z.literal(true),
    credit: z.literal(0),
    solution: z.string().optional(),
    next: next.optional(),
  }),
  get_practice_hint: z.object({
    reading: z.string().optional(),
    level: z.number(),
    text: z.string().optional(),
    hasMore: z.boolean().optional(),
    revealedSolution: z.boolean(),
    hintEventId: z.string().optional(),
    hintRecorded: z.boolean().optional(),
    guidance: z.string().optional(),
    tutorUnavailable: z.boolean().optional(),
  }),
};
