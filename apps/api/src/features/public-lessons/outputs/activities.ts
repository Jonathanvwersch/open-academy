import { z } from 'zod';
import { cardType } from '../../../content/decks.js';
import { placementAnswer, timedQuiz } from './assessments.js';
import { args, exercise, next, nextStep, rubric, savedWork, tutoring } from './common.js';
import { papers, project } from './coursework.js';
import {
  answerOptions,
  ended,
  lessonAnswer,
  lessonCheck,
  lessonQuiz,
  lessonRun,
  point,
  quizResult,
  retry,
  reviewSteps,
  teaching,
} from './lessons.js';

const target = z
  .object({
    kind: z.enum(['exercise', 'explain_it']),
    sessionId: z.string(),
    activityId: z.string(),
    exerciseId: z.string(),
    expectedAttempt: z.number(),
    mode: z.enum(['practice', 'review', 'assessment']).optional(),
  })
  .describe('Copy this target unchanged when submitting the learner’s answer.');
const preview = z
  .object({
    title: z.string().nullish(),
    question: exercise,
    target,
    canPresentWhileSaving: z.boolean(),
    canPresentWithFullSelfCheck: z.boolean().optional(),
  })
  .nullable();
const context = z.looseObject({
  title: z.string(),
  context: z.string(),
  partNumber: z.number(),
  partCount: z.number(),
});
const xp = z.looseObject({ session: z.number(), today: z.number(), goal: z.number() });
const activityRef = {
  sessionId: z.string(),
  activityId: z.string(),
  conceptId: z.string().nullish(),
  title: z.string().nullish(),
  kind: z.string(),
  webOption: z.string().optional(),
};
const activity = z.object({ ...activityRef, next });
const error = z.object({ error: z.string() });
const question = exercise.extend({
  reading: z.string().optional(),
  hint: z.string().optional(),
  cardType: cardType.optional(),
});
const questionTurn = activity.extend({
  stage: z.enum(['question', 'explain_it']),
  questionNumber: z.number().optional(),
  totalQuestions: z.number().optional(),
  tutoring,
  context: context.optional(),
  question,
  target,
  upNext: preview,
});
const turn = z.union([
  z.object({ stage: z.literal('no_due_cards'), next: z.literal('list_decks') }),
  ended,
  z.object({
    stage: z.literal('reviews_paused'),
    sessionId: z.string(),
    next,
    instructions: z.string(),
  }),
  z.object({
    stage: z.literal('session_complete'),
    sessionId: z.string(),
    xp,
    next,
    ...savedWork,
    nextStep: nextStep.optional(),
    arguments: args.optional(),
  }),
  z.object({ stage: z.literal('timed_quiz'), quizId: z.string(), quiz: timedQuiz }),
  activity.extend({
    stage: z.literal('timed_quiz_offer'),
    tutoring,
    plannedMinutes: z.number(),
    instructions: z.string(),
  }),
  activity.extend({
    stage: z.literal('lesson_walkthrough'),
    ...teaching,
    skillLevel: z.number().nullish(),
    teachingMode: z.string().optional(),
    teachingGuidance: z.string().optional(),
  }),
  activity.extend(lessonCheck),
  ...lessonQuiz.options.map((schema) => schema.extend({ ...activityRef, conceptId: z.string() })),
  activity.extend({ stage: z.literal('lesson_completed'), activityCompleted: z.boolean() }),
  activity.extend({
    stage: z.literal('lesson_review'),
    retry: retry.optional(),
    steps: reviewSteps,
    points: z.array(point),
  }),
  activity.extend({
    stage: z.literal('lesson_quiz_ready'),
    questions: z.number(),
    arguments: z.object({
      quiz: z.object({ kind: z.literal('lesson'), conceptId: z.string(), activityId: z.string() }),
    }),
  }),
  activity.extend({
    stage: z.enum(['explain_it_ready', 'lesson_step_finished']),
    result: quizResult.optional(),
    action: z.literal('continue'),
  }),
  activity.extend({
    stage: z.literal('final_answer_saved'),
    feedback: z
      .looseObject({ feedback: z.string().optional(), correct: z.number().nullish() })
      .nullish(),
    action: z.literal('after_final'),
  }),
  activity.extend({
    stage: z.literal('read'),
    tutoring,
    lesson: z.looseObject({
      blocks: z.array(z.looseObject({ kind: z.string(), md: z.string().optional() })),
    }),
  }),
  questionTurn,
  activity.extend({ stage: z.literal('paper'), papers: z.union([papers, error]) }),
  activity.extend({
    stage: z.literal('lab'),
    projectId: z.string(),
    project: z.union([project, error]),
  }),
  activity.extend({ stage: z.literal('activity'), action: z.literal('complete') }),
]);
const feedback = {
  feedback: z.string(),
  graded_by: z.string(),
  rubric: rubric.optional(),
  correctAnswer: z.string().optional(),
  yourAnswer: z.string().optional(),
  exemplar: z.string().optional(),
  solution: z.string().optional(),
};
const attempt = z.looseObject({
  ...feedback,
  sentence: z.string().optional(),
  sentenceTranslation: z.string().optional(),
  reading: z.string().optional(),
  explanation: z.string().optional(),
  reviewTitle: z.string().optional(),
  title: z.string().nullish(),
  status: z.literal('graded'),
  correct: z.number(),
  credit: z.number(),
  attemptId: z.string(),
  answeredTarget: target.optional(),
  attemptNo: z.number(),
  hintsUsed: z.number(),
  outcome: z.string(),
  retryAllowed: z.boolean(),
  activityCompleted: z.boolean(),
  xpAwarded: z.number().optional(),
  answerOptions: answerOptions.optional(),
  step: z.object({ conceptId: z.string(), pointId: z.string(), title: z.string() }).optional(),
  followUp: z.boolean().optional(),
  saved: z.boolean().optional(),
  dontRemember: z.boolean().optional(),
  nextReviewAt: z.string().optional(),
  questionNumber: z.number().optional(),
  totalQuestions: z.number().optional(),
  explanationContinued: z.boolean().optional(),
  sessionId: z.string().optional(),
  activityId: z.string().optional(),
  sessionStatus: z.string().optional(),
  stage: z.string().optional(),
  action: z.string().optional(),
  next: next.optional(),
  arguments: args.optional(),
  upNext: preview.optional(),
  question: question.optional(),
  target: target.optional(),
  tutoring: tutoring.optional(),
  context: context.optional(),
  xp: xp.optional(),
  instructions: z.string().optional(),
});
const storedActivity = z.looseObject({
  id: z.string(),
  sessionId: z.string(),
  idx: z.number(),
  kind: z.string(),
  conceptId: z.string().nullable(),
  projectId: z.string().nullable(),
  exerciseIds: z.array(z.string()),
  plannedMinutes: z.number(),
  status: z.string(),
  progress: z
    .looseObject({
      lessonViewed: z.boolean().optional(),
      completedExerciseIds: z.array(z.string()).optional(),
      lessonRunnerContinued: z.boolean().optional(),
      finalQuestionContinued: z.boolean().optional(),
    })
    .nullable(),
  startedAt: z.string().nullable(),
  completedAt: z.string().nullable(),
});
export const activityOutputs = {
  get_next_activity: z.union([
    ...turn.options.map((schema) => schema.extend({ resumeMessage: z.string().optional() })),
    z.object({ stage: z.literal('study_next'), next, arguments: args, nextStep, ...savedWork }),
  ]),
  get_review_status: z.object({
    reviewStatus: z.union([questionTurn, z.enum(['complete', 'unavailable'])]),
  }),
  study_topic: turn,
  submit_answer: z.union([
    attempt,
    z.object({ ...feedback, status: z.literal('self_check_required') }),
    lessonAnswer,
    lessonQuiz,
    lessonRun.extend({ saved: z.literal(true) }),
    timedQuiz,
    placementAnswer,
  ]),
  advance_activity: z.union([
    storedActivity.extend({ next }),
    z.object({ activityCompleted: z.boolean(), next }),
  ]),
  replan_session: z.object({ activities: z.array(storedActivity) }),
  end_session: z.union([
    z.looseObject({ status: z.literal('ended') }),
    z.looseObject({
      id: z.string(),
      kind: z.string(),
      plannedMinutes: z.number(),
      startedAt: z.string().nullable(),
      endedAt: z.string().nullable(),
      status: z.string(),
      activeSeconds: z.number(),
      plan: z
        .looseObject({
          standaloneTopic: z.string().optional(),
          quizFollowUp: z.string().optional(),
          requestedReviews: z.boolean().optional(),
        })
        .nullable(),
    }),
  ]),
};
