import type { EngineLearner, EngineResult } from '@open-academy/engine';
import { z } from 'zod';
import { presentLessonQuiz } from './lesson-quiz-turn.js';
import { presentQuiz } from './study-activity.js';
import { resumeAfterSavedAnswer } from './tutoring.js';

const id = z.string().min(1).max(256);
const rowId = z.uuid();
const lesson = { conceptId: id, activityId: rowId };
export const lessonProblem = z.strictObject({ ...lesson, problemId: rowId });
export function updateLessonAnswer(
  learner: EngineLearner,
  key: z.infer<typeof lessonProblem>,
  input: { answer: unknown; mcpSubmission: 'hold' | 'submit' | 'confirmed'; revealSolution?: true },
) {
  return learner.answerLessonProblem({ conceptId: key.conceptId, body: { ...key, ...input } });
}

const practiceMode = z.enum(['practice', 'review', 'assessment']);
export const target = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('lesson'), ...lesson, problemId: rowId }),
  z.strictObject({ kind: z.literal('lesson_quiz'), ...lesson, itemId: rowId }),
  z.strictObject({
    kind: z.literal('exercise'),
    exerciseId: id,
    activityId: rowId,
    mode: practiceMode,
    expectedAttempt: z.int().positive(),
  }),
  z.strictObject({
    kind: z.literal('timed_quiz'),
    quizId: rowId,
    position: z.int().nonnegative(),
    questionId: id,
  }),
  z.strictObject({ kind: z.literal('placement'), placementId: rowId, exerciseId: id }),
]);
const answerSchema = z.union([
  z.string().max(8000),
  z.number(),
  z.array(id).max(100),
  z.strictObject({ text: z.string().max(8000), metCriteria: z.array(id).max(100).optional() }),
  z.strictObject({ line: z.int().positive(), fixId: id }),
]);
export const answer = answerSchema.describe(
  'Use the option ID (or an array of option IDs for multi-select), a number or expression, {line,fixId}, or {text,metCriteria?} for an explanation.',
);
export async function submit(
  learner: EngineLearner,
  to: z.infer<typeof target>,
  answer: z.infer<typeof answerSchema>,
  confirmed?: true,
) {
  switch (to.kind) {
    case 'lesson':
      return savedLessonAnswer(
        await updateLessonAnswer(learner, to, {
          answer,
          mcpSubmission: confirmed ? 'confirmed' : 'submit',
        }),
      );
    case 'lesson_quiz':
      return presentLessonQuiz(
        learner.answerLessonQuiz({ conceptId: to.conceptId, body: { ...to, answer } }),
        { conceptId: to.conceptId, activityId: to.activityId },
      );
    case 'exercise':
      return learner.exerciseAttempt({ body: { ...to, answer } });
    case 'timed_quiz':
      return presentQuiz(
        learner.answerTimedQuiz({
          quizId: to.quizId,
          body: { position: to.position, questionId: to.questionId, answer },
        }),
      );
    case 'placement':
      return learner.placementAnswer({
        placementId: to.placementId,
        body: { exerciseId: to.exerciseId, answer },
      });
  }
}

function savedLessonAnswer(result: EngineResult): EngineResult {
  if (result.status >= 400) return resumeAfterSavedAnswer(result);
  const { state, ...feedback } = result.body as {
    state?: { points: unknown; xpEarned: number };
  };
  // Refresh after saving to find the next activity. Do not send the next question as feedback.
  return {
    ...result,
    body: {
      ...feedback,
      progress: state && { points: state.points, xpEarned: state.xpEarned },
      next: 'next_activity',
    },
  };
}
