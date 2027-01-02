import type { EngineLearner, EngineResult } from '@open-academy/engine';
import type {
  AttemptResponse,
  LessonRunAnswerPayload,
  SessionPayload,
} from '@open-academy/engine/api';
import { z } from 'zod';
import { presentLessonQuiz } from './lesson-quiz-turn.js';
import { answerPlacementTurn } from './placement-turn.js';
import { lessonSelector } from './read-public-lesson.js';
import { lessonCheckTurn, presentQuiz, sessionTurn } from './study-activity.js';
import { resumeAfterSavedAnswer } from './tutoring.js';

const id = lessonSelector.describe('Exact ID supplied with the question.');
const answerId = z.string().min(1).max(256).describe('Exact ID supplied with the question.');
const rowId = z.uuid().describe('Copy unchanged from the current target.');
const lesson = { conceptId: id, activityId: rowId };
export const lessonProblem = z.strictObject({
  conceptId: id.describe('Exact conceptId from the pending lesson target.'),
  activityId: rowId.describe('Activity ID from that lesson target.'),
  problemId: rowId.describe('Problem ID from the same pending check.'),
});
export function updateLessonAnswer(
  learner: EngineLearner,
  key: z.infer<typeof lessonProblem>,
  input: { answer: unknown; mcpSubmission: 'hold' | 'submit' | 'confirmed'; revealSolution?: true },
) {
  return learner.answerLessonProblem({ conceptId: key.conceptId, body: { ...key, ...input } });
}

const practiceMode = z
  .enum(['practice', 'review', 'assessment'])
  .describe('Use the mode returned in the target.');
export const target = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('starter_lesson'), conceptId: id, exerciseId: id }),
  z.strictObject({
    kind: z.literal('lesson'),
    ...lesson,
    problemId: rowId,
    sessionId: rowId.optional(),
  }),
  z.strictObject({
    kind: z.literal('lesson_quiz'),
    ...lesson,
    itemId: rowId,
    revise: z.literal(true).optional(),
  }),
  z.strictObject({
    kind: z.literal('explain_it'),
    sessionId: rowId,
    activityId: rowId,
    exerciseId: id,
    expectedAttempt: z
      .int()
      .positive()
      .describe('Attempt number from the latest target. Refresh after conflicts.'),
  }),
  z.strictObject({
    kind: z.literal('exercise'),
    sessionId: rowId.optional().describe('Include only when present in the exercise target.'),
    exerciseId: id,
    activityId: rowId,
    mode: practiceMode,
    expectedAttempt: z
      .int()
      .positive()
      .describe('Attempt number from the latest target. Refresh after conflicts.'),
  }),
  z.strictObject({
    kind: z.literal('timed_quiz'),
    quizId: rowId,
    position: z
      .int()
      .nonnegative()
      .describe('Zero-based position from the timed target, independent of display numbering.'),
    questionId: id,
  }),
  z.strictObject({ kind: z.literal('placement'), placementId: rowId, exerciseId: id }),
]);
const answerSchema = z.union([
  z.string().max(8000),
  z.number(),
  z.array(answerId).max(100),
  z.strictObject({
    text: z
      .string()
      .max(8000)
      .describe('The learner’s original explanation. Include metCriteria on the first call.'),
    metCriteria: z
      .array(answerId)
      .max(100)
      .optional()
      .describe(
        'You must grade the explanation against question.rubric yourself. Send matched rubric IDs on the first submit_answer call or [] if none match. Never ask the learner to check off items on a card.',
      ),
  }),
  z.strictObject({
    line: z.int().positive().describe('One-based line containing the problem.'),
    fixId: answerId,
  }),
]);
const submission = z.union([
  ...answerSchema.options,
  z.strictObject({
    dontKnow: z.literal(true).describe('Only for an explicit unknown during placement.'),
  }),
]);
export const answer = submission.describe(
  'Use the option ID mapped from A/B/C/D (or an array of option IDs for multi-select), a number or expression, {line,fixId}, or {text,metCriteria} for an explanation. Grade it yourself and include matched rubric IDs or [] on the first call. Only for placement, send an object with dontKnow set to true when the learner explicitly says they do not know.',
);
export async function submit(
  learner: EngineLearner,
  to: z.infer<typeof target>,
  answer: z.infer<typeof submission> | undefined,
  confirmed?: true,
  dontRemember?: boolean,
): Promise<EngineResult> {
  if (dontRemember) {
    if (to.kind !== 'exercise' || to.mode !== 'review' || answer !== undefined || confirmed)
      return { status: 400, body: { error: 'Use dontRemember alone with a review target.' } };
    return submitExercise(learner, to, { dontRemember: true });
  }
  if (answer === undefined) return { status: 400, body: { error: 'Provide an answer.' } };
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
    case 'starter_lesson': {
      const preview = await learner.lessonStarter({
        conceptId: to.conceptId,
        exerciseId: to.exerciseId,
      });
      if (preview.status !== 200) return preview;
      const session = await learner.createSession({ body: { standaloneTopic: to.conceptId } });
      if (session.status >= 400) return session;
      const sessionId = (session.body as { id: string }).id;
      const turn = await sessionTurn(learner, sessionId, {
        lessonMode: 'check',
      });
      if (turn.status >= 400) return turn;
      const current = turn.body as {
        target?: unknown;
        question?: { id: string };
        submissionHeld?: boolean;
        questionNumber?: number;
      };
      const pending = target.safeParse(current.target);
      if (
        !pending.success ||
        pending.data.kind !== 'lesson' ||
        pending.data.conceptId !== to.conceptId ||
        current.question?.id !== to.exerciseId ||
        current.questionNumber !== 1 ||
        current.submissionHeld
      )
        return {
          status: 409,
          body: {
            error: 'The lesson has moved on. Resume with get_next_activity before answering.',
          },
        };
      return submit(learner, { ...pending.data, sessionId }, answer);
    }
    case 'lesson': {
      const { sessionId, ...key } = to;
      return savedLessonAnswer(
        await updateLessonAnswer(learner, key, {
          answer,
          mcpSubmission: confirmed ? 'confirmed' : 'submit',
        }),
        key,
        sessionId,
      );
    }
    case 'lesson_quiz':
      return presentLessonQuiz(
        learner.answerLessonQuiz({
          conceptId: to.conceptId,
          body: {
            activityId: to.activityId,
            itemId: to.itemId,
            answer,
            expectedAnswered: to.revise === true,
          },
        }),
        { conceptId: to.conceptId, activityId: to.activityId },
      );
    case 'explain_it':
      return submitExplanation(learner, to, answer);
    case 'exercise':
      return submitExercise(learner, to, { answer });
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
  input: { answer: z.infer<typeof answerSchema> } | { dontRemember: true },
): Promise<EngineResult> {
  const result = await learner.exerciseAttempt({ body: { ...question, ...input } });
  const { sessionId, activityId } = question;
  if (!sessionId && question.mode !== 'review') return result;
  const feedback = result.body as AttemptResponse;
  const resume = { sessionId, next: 'get_next_activity', arguments: { sessionId }, upNext: null };
  if (result.status === 409 || (question.mode === 'review' && result.status === 404))
    return {
      ...result,
      body: {
        ...feedback,
        ...(sessionId ? resume : { next: 'get_next_activity' }),
        staleTarget: true,
        guidance:
          'Discard the cached question and resume this session. Never apply the submitted answer to a different question.',
      },
    };
  if (!sessionId || result.status >= 400 || !feedback.attemptId) return result;
  // The attempt has committed. A failure to read the continuation must still return its receipt.
  const next = await sessionTurn(learner, sessionId, { afterAnswerActivityId: activityId }).catch(
    () => undefined,
  );
  return {
    ...result,
    body: {
      ...feedback,
      // A continuation supplies its own title, while reviewTitle stays with the receipt.
      ...(feedback.reviewTitle ? { title: feedback.reviewTitle } : {}),
      saved: true,
      ...(question.mode === 'review' ? { answeredTarget: question } : {}),
      ...('dontRemember' in input ? { dontRemember: true } : {}),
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
  if (!finalSaved) return { ...result, body: { ...feedback, next: 'get_next_activity' } };

  const continued = await learner.continueActivity({
    sessionId,
    activityId,
    body: { after: 'final' },
  });
  return {
    ...result,
    body:
      continued.status < 400
        ? { ...feedback, explanationContinued: true, next: 'get_next_activity' }
        : { ...feedback, next: 'advance_activity', action: 'after_final', sessionId, activityId },
  };
}

function savedLessonAnswer(
  result: EngineResult,
  target: z.infer<typeof lessonProblem>,
  sessionId?: string,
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
  const check = sameStep && lessonCheckTurn(state, question, target);
  return {
    ...result,
    body: {
      ...feedback,
      ...(sessionId && { sessionId }),
      ...(last?.id === target.problemId
        ? { correctAnswer: last.result.correctAnswer, answerOptions: last.result.answerOptions }
        : {}),
      progress: state && { points: state.points, xpEarned: state.xpEarned },
      ...(check
        ? { ...check, target: { ...check.target, ...(sessionId && { sessionId }) } }
        : { next: 'get_next_activity', ...(sessionId && { arguments: { sessionId } }) }),
    },
  };
}
