import { z } from 'zod';
import { emptyAnswerMessage } from '../api/answer-validation.js';
import { canonicalAnswer, serializeExercise } from '../course/serialize.js';
import { isTemplate } from '../course/templates.js';
import type { IndexedExercise } from '../course/types.js';
import { correctAnswerDisplay } from '../lessons/answer-display.js';
import { answerOptionsFor } from '../lessons/answer-options.js';
import {
  rubricFeedbackWithScoredFlags,
  scoreRubricCriteria,
} from '../lessons/grading/rubric-score.js';
import type { GradeResult } from '../lessons/grading/types.js';
import { prepareExerciseAttempt, recordExerciseAttempt } from '../memory/exercise-attempts.js';
import { answerPlacement, preparePlacementAnswer } from '../placement/diagnostic-commands.js';
import { isScheduledReview, loadDeferredSessionReviews } from '../tutor/review-preferences.js';
import { type EngineGradeResult, type EngineRequest, type EngineResult, respond } from './types.js';

export async function exerciseAttempt(
  request: EngineRequest,
  input: unknown,
  allowOpenableReview = false,
): Promise<EngineResult> {
  const body = z
    .object({
      exerciseId: z.string(),
      activityId: z.string().optional(),
      sessionId: z.string().optional(),
      answer: z.unknown().optional(),
      dontRemember: z.boolean().optional(),
      mode: z.enum(['practice', 'assessment', 'diagnostic', 'review']).default('practice'),
      durationMs: z.number().int().nonnegative().optional(),
      expectedAttempt: z.number().int().positive().optional(),
    })
    .safeParse(input);
  if (!body.success) return respond({ error: 'Invalid attempt' }, 400);
  const { dontRemember, answer, ...fields } = body.data;
  if (dontRemember && (fields.mode !== 'review' || answer !== undefined))
    return respond({ error: 'Use dontRemember only for a review without an answer.' }, 400);
  if (!dontRemember && answer === undefined) return respond({ error: 'Invalid attempt' }, 400);
  const submission = { ...fields, answer: dontRemember ? { dontRemember: true } : answer };
  const exercise = request.content.exercisesById.get(submission.exerciseId);
  if (!exercise) return respond({ error: 'Exercise not found' }, 404);
  const emptyMessage = !dontRemember && emptyAnswerMessage(exercise.type, submission.answer);
  if (emptyMessage) return respond({ error: emptyMessage }, 422);
  if (isTemplate(exercise)) {
    return respond({ error: 'Template exercises must be answered through a lesson run.' }, 400);
  }

  submission.answer = canonicalAnswer(exercise, request.userId, submission.answer);
  const prepare = async (context: EngineRequest, expected: number | undefined) => {
    const attempt = await prepareExerciseAttempt(
      context.store,
      context.userId,
      context.content,
      exercise,
      submission,
      async (id) => {
        const session = await context.repo.session(id);
        if (!session || submission.mode !== 'review' || allowOpenableReview) return session;
        const reviews = session.activities.filter(isScheduledReview);
        const attempts = await context.repo.attemptedExerciseIdsByActivity(
          reviews.map((row) => row.id),
        );
        const { deferred } = await loadDeferredSessionReviews(session, reviews, attempts, {
          store: context.store,
          settings: () => context.repo.settings(),
          userId: context.userId,
          now: context.now(),
          timeZone: context.timeZone,
        });
        return { ...session, deferredReviews: deferred };
      },
      allowOpenableReview,
    );
    if (attempt.kind !== 'ready') {
      return respond(
        attempt.body,
        attempt.kind === 'not_found' ? 404 : attempt.kind === 'conflict' ? 409 : 400,
      );
    }
    if (expected !== undefined && expected !== attempt.attemptNo)
      return respond(
        { error: 'This answer was already recorded. Get the current activity before retrying.' },
        409,
      );
    return attempt;
  };

  const needsLock = submission.activityId !== undefined || submission.expectedAttempt !== undefined;
  let pregraded: { attemptNo: number; grade: EngineGradeResult } | undefined;
  if (!dontRemember && needsLock && request.judgeExplanation && exercise.type === 'explain') {
    // The browser grader takes its own learner lock to account for tutor usage.
    // Check eligibility before invoking it, then verify the same attempt under the write lock.
    const attempt = await prepare(request, submission.expectedAttempt);
    if ('status' in attempt) return attempt;
    pregraded = {
      attemptNo: attempt.attemptNo,
      grade: await gradeAttempt(request, exercise, submission.answer),
    };
  }
  const save = async (context: EngineRequest) => {
    const attempt = await prepare(context, pregraded?.attemptNo ?? submission.expectedAttempt);
    if ('status' in attempt) return attempt;
    if (dontRemember) {
      return finishExerciseAttempt(context, attempt, {
        status: 'graded',
        correct: 0,
        credit: 0,
        graded_by: 'deterministic',
        feedback: '',
        correctAnswer: correctAnswerDisplay(exercise),
      });
    }
    const grade = pregraded?.grade ?? (await gradeAttempt(context, exercise, submission.answer));
    return finishExerciseAttempt(context, attempt, grade);
  };
  if (!needsLock) return save(request);
  return request.store.transaction(async (tx) => {
    await tx.lockLearner(request.userId, 'no_key_update');
    return save({ ...request, store: tx, repo: request.freshRepo(tx, true) });
  });
}

async function finishExerciseAttempt(
  request: EngineRequest,
  prepared: Extract<Awaited<ReturnType<typeof prepareExerciseAttempt>>, { kind: 'ready' }>,
  result: EngineGradeResult & { correctAnswer?: string },
): Promise<EngineResult> {
  const { exercise, input } = prepared;
  const { store, repo } = request;
  const rubricForFeedback =
    exercise.type === 'explain' && 'rubric' in result && Array.isArray(result.rubric)
      ? rubricFeedbackWithScoredFlags(exercise.rubric, result.rubric)
      : undefined;
  if (result.status !== 'graded') {
    return respond(
      exercise.type === 'explain' && result.status === 'self_check_required'
        ? {
            ...result,
            ...(rubricForFeedback ? { rubric: rubricForFeedback } : {}),
            ...(typeof input.answer === 'object' &&
            input.answer !== null &&
            'text' in input.answer &&
            typeof input.answer.text === 'string'
              ? { yourAnswer: input.answer.text }
              : {}),
            exemplar: exercise.exemplar,
            ...(exercise.solution ? { solution: exercise.solution } : {}),
          }
        : result,
      result.status === 'invalid' ? 422 : 200,
    );
  }
  const { step, followUp, ...attempt } = await recordExerciseAttempt(
    store,
    {
      now: request.now,
      newId: request.newId,
      enableFsrsFuzz: request.fsrsFuzz,
      schedulerState: (now, content) => repo.schedulerState(now, content),
      session: (id) => repo.session(id),
    },
    prepared,
    {
      status: result.status,
      correct: result.correct,
      feedback: result.feedback,
      gradedBy: result.graded_by,
      mistakeCategory: result.mistake_category,
      ...('yourAnswer' in result ? { yourAnswer: result.yourAnswer } : {}),
      ...('rubric' in result ? { rubric: rubricForFeedback ?? result.rubric } : {}),
    },
    request.timeZone,
  );
  const answerWithheld = attempt.retryAllowed;
  const review = prepared.activity?.kind === 'review' && !answerWithheld;
  const card =
    review && attempt.activityCompleted
      ? await store.getReviewCard(request.userId, exercise.concept, exercise.dimension)
      : undefined;
  const answerOptions = answerOptionsFor(exercise, input.answer, !answerWithheld);
  const resultForResponse: Record<string, unknown> = { ...result };
  if (answerWithheld) {
    delete resultForResponse.exemplar;
    delete resultForResponse.solution;
  }
  return respond({
    ...resultForResponse,
    ...attempt,
    ...(prepared.activity?.kind === 'review'
      ? { reviewTitle: request.content.conceptsById.get(exercise.concept)?.title }
      : {}),
    ...(review ? { correctAnswer: correctAnswerDisplay(exercise) } : {}),
    ...(card ? { nextReviewAt: card.dueAt.toISOString() } : {}),
    ...(step ? { step } : {}),
    ...(followUp ? { followUp: true } : {}),
    ...(answerOptions ? { answerOptions } : {}),
    ...(!answerWithheld && exercise.type !== 'explain' && exercise.solution
      ? { solution: exercise.solution }
      : {}),
    ...(exercise.type === 'explain'
      ? {
          ...(!answerWithheld
            ? {
                exemplar: exercise.exemplar,
                ...(exercise.solution ? { solution: exercise.solution } : {}),
              }
            : {}),
          ...('rubric' in result ? { rubric: rubricForFeedback ?? result.rubric } : {}),
        }
      : {}),
  });
}

async function gradeAttempt(
  request: EngineRequest,
  exercise: IndexedExercise,
  answer: unknown,
): Promise<EngineGradeResult> {
  const text =
    answer && typeof answer === 'object' && 'text' in answer && typeof answer.text === 'string'
      ? answer.text
      : undefined;
  if (exercise.type === 'explain' && text !== undefined) {
    const judged = request.judgeExplanation
      ? await request.judgeExplanation({
          question: exercise.prompt,
          rubric: exercise.rubric,
          exemplar: exercise.exemplar,
          answer: text,
        })
      : { reason: 'Tutor grading is disabled.' };
    if ('judgement' in judged) {
      const judgement = judged.judgement;
      const criteria = new Map(judgement.criteria.map((entry) => [entry.id, entry.judgement]));
      return {
        status: 'graded',
        correct: scoreRubricCriteria(exercise.rubric, criteria),
        feedback: judgement.feedback_md,
        graded_by: 'llm',
        rubric: exercise.rubric.map((criterion) => ({
          id: criterion.id,
          criterion: criterion.criterion,
          required: criterion.required,
          judgement: criteria.get(criterion.id) ?? 'missing',
        })),
        exemplar: exercise.exemplar,
      };
    }
  }
  return request.grade(exercise, answer, { random: request.random });
}

export function placementCommand(request: EngineRequest) {
  return {
    userId: request.userId,
    timeZone: request.timeZone,
    now: request.now,
    newId: request.newId,
    enableFsrsFuzz: request.fsrsFuzz,
  };
}

const durationMs = z.number().int().nonnegative().optional();
const placementAnswerBody = z.union([
  z.object({ exerciseId: z.string(), dontKnow: z.literal(true), durationMs }),
  z.object({ exerciseId: z.string(), answer: z.unknown(), durationMs }),
]);

export function placementResponse(
  next: Awaited<ReturnType<typeof answerPlacement>>,
  userId: string,
) {
  return respond(
    next.complete ? next : { ...next, exercise: serializeExercise(next.exercise, userId) },
  );
}

export async function placementAnswer(
  request: EngineRequest,
  placementId: string,
  input: unknown,
): Promise<EngineResult> {
  return request.store.transaction(async (tx) => {
    const prepared = await preparePlacementAnswer(
      tx,
      request.userId,
      placementId,
      placementAnswerBody.safeParse(input).data,
      async () => request.content,
    );
    if (prepared.kind === 'invalid') return respond({ error: 'Invalid placement answer' }, 400);
    if (prepared.kind === 'not_found') return respond({ error: 'Placement not found' }, 404);
    if (prepared.kind === 'inactive') return respond({ error: 'Placement is not active' }, 409);
    if (prepared.kind === 'stale') {
      return respond({ error: 'This is not the current placement item.' }, 409);
    }
    const { exercise, answer } = prepared;
    let grade: GradeResult;
    if ('answer' in answer) {
      const emptyMessage = emptyAnswerMessage(exercise.type, answer.answer);
      if (emptyMessage) return respond({ error: emptyMessage }, 422);
      answer.answer = canonicalAnswer(exercise, request.userId, answer.answer);
      grade = (await request.grade(exercise, answer.answer, {
        random: request.random,
      })) as GradeResult;
    } else {
      grade = { status: 'graded', correct: 0, credit: 0, feedback: '', graded_by: 'self' };
    }
    if (grade.status !== 'graded') return respond({ error: grade.feedback }, 422);
    return placementResponse(
      await answerPlacement(tx, placementCommand(request), prepared, grade),
      request.userId,
    );
  });
}
