import type { EngineLearner, EngineResult } from '@open-academy/engine';
import type {
  AttemptResponse,
  LessonRunAnswerPayload,
  SessionPayload,
} from '@open-academy/engine/api';
import { z } from 'zod';
import { presentLessonQuiz } from './lesson-quiz-turn.js';
import { answerPlacementTurn } from './placement-turn.js';
import { lessonCheckTurn, presentQuiz, sessionTurn } from './study-activity.js';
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
    kind: z.literal('explain_it'),
    sessionId: rowId,
    activityId: rowId,
    exerciseId: id,
    expectedAttempt: z.int().positive(),
  }),
  z.strictObject({
    kind: z.literal('exercise'),
    sessionId: rowId.optional(),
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
const submission = z.union([
  ...answerSchema.options,
  z.strictObject({ dontKnow: z.literal(true) }),
]);
export const answer = submission.describe(
  'Use the option ID (or an array of option IDs for multi-select), a number or expression, {line,fixId}, or {text,metCriteria?} for an explanation. Only for placement, send an object with dontKnow set to true when the learner explicitly says they do not know.',
);
export async function submit(
  learner: EngineLearner,
  to: z.infer<typeof target>,
  answer: z.infer<typeof submission>,
  confirmed?: true,
): Promise<EngineResult> {
  if (typeof answer === 'object' && 'dontKnow' in answer) {
    if (to.kind !== 'placement') {
      return { status: 400, body: { error: 'Use dontKnow only for placement questions.' } };
    }
    return answerPlacementTurn(learner, to.placementId, {
      exerciseId: to.exerciseId,
      dontKnow: true,
    });
  }
  switch (to.kind) {
    case 'lesson':
      return savedLessonAnswer(
        await updateLessonAnswer(learner, to, {
          answer,
          mcpSubmission: confirmed ? 'confirmed' : 'submit',
        }),
        to,
      );
    case 'lesson_quiz':
      return presentLessonQuiz(
        learner.answerLessonQuiz({ conceptId: to.conceptId, body: { ...to, answer } }),
        { conceptId: to.conceptId, activityId: to.activityId },
      );
    case 'explain_it':
      return submitExplanation(learner, to, answer);
    case 'exercise':
      return submitExercise(learner, to, answer);
    case 'timed_quiz':
      return presentQuiz(
        learner.answerTimedQuiz({
          quizId: to.quizId,
          body: { position: to.position, questionId: to.questionId, answer },
        }),
      );
    case 'placement':
      return answerPlacementTurn(learner, to.placementId, { exerciseId: to.exerciseId, answer });
  }
}

async function submitExercise(
  learner: EngineLearner,
  question: Extract<z.infer<typeof target>, { kind: 'exercise' }>,
  answer: z.infer<typeof answerSchema>,
): Promise<EngineResult> {
  const result = await learner.exerciseAttempt({ body: { ...question, answer } });
  const { sessionId, activityId } = question;
  if (!sessionId) return result;
  const feedback = result.body as AttemptResponse;
  const resume = { sessionId, next: 'next_activity', arguments: { sessionId }, upNext: null };
  if (result.status === 409)
    return {
      ...result,
      body: {
        ...feedback,
        ...resume,
        guidance:
          'Discard the cached question and resume this session. Never apply the submitted answer to a different question.',
      },
    };
  if (result.status >= 400 || !feedback.attemptId) return result;
  // The attempt has committed. A failure to read the continuation must still return its receipt.
  const next = await sessionTurn(learner, sessionId, { afterAnswerActivityId: activityId }).catch(
    () => undefined,
  );
  return {
    ...result,
    body: {
      ...feedback,
      saved: true,
      upNext: null,
      ...(next && next.status < 400 ? (next.body as Record<string, unknown>) : resume),
    },
  };
}

async function submitExplanation(
  learner: EngineLearner,
  question: Extract<z.infer<typeof target>, { kind: 'explain_it' }>,
  answer: z.infer<typeof answerSchema>,
): Promise<EngineResult> {
  const { sessionId, activityId, exerciseId, expectedAttempt } = question;
  const result = await learner.exerciseAttempt({
    body: { activityId, exerciseId, expectedAttempt, mode: 'practice', answer },
  });
  const feedback = result.body as AttemptResponse;
  if (result.status >= 400 || !feedback.attemptId) return result;

  const state = await learner.session({ sessionId });
  const finalSaved =
    state.status < 400 && (state.body as SessionPayload).current.completedFinalId === activityId;
  if (!finalSaved) return { ...result, body: { ...feedback, next: 'next_activity' } };

  const continued = await learner.continueActivity({
    sessionId,
    activityId,
    body: { after: 'final' },
  });
  return {
    ...result,
    body:
      continued.status < 400
        ? { ...feedback, explanationContinued: true, next: 'next_activity' }
        : { ...feedback, next: 'advance_activity', action: 'after_final', sessionId, activityId },
  };
}

function savedLessonAnswer(
  result: EngineResult,
  target: z.infer<typeof lessonProblem>,
): EngineResult {
  if (result.status >= 400) return resumeAfterSavedAnswer(result);
  const { state, ...feedback } = result.body as LessonRunAnswerPayload;
  const last = state?.lastAnsweredProblem;
  const question = state?.pendingProblem;
  const sameStep =
    state?.status === 'in_progress' &&
    !state.halted &&
    last?.id === target.problemId &&
    !last.practiceOnly &&
    !state.pendingPracticeProblem &&
    question &&
    !question.mcpSubmissionHeld &&
    question.knowledgePointId === last.knowledgePointId;
  return {
    ...result,
    body: {
      ...feedback,
      progress: state && { points: state.points, xpEarned: state.xpEarned },
      ...(sameStep ? lessonCheckTurn(state, question, target) : { next: 'next_activity' }),
    },
  };
}
