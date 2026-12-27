import { z } from 'zod';
import { emptyAnswerMessage } from '../api/answer-validation.js';
import type { SessionActivity } from '../api/sessions.js';
import { lessonStudyCourseIds, resolveLessonCourse } from '../lessons/course-context.js';
import type { GradeResult } from '../lessons/grading/types.js';
import {
  answerLessonQuiz,
  startLessonQuiz,
  submitLessonQuiz,
} from '../lessons/lesson-quiz-commands.js';
import { lessonRunState } from '../lessons/reads.js';
import {
  answerLessonProblem,
  practiceLessonPoint,
  startLessonRun,
} from '../lessons/run-commands.js';
import type { LessonRuntime } from '../lessons/run-recovery.js';
import type { LessonGrader } from '../lessons/run-types.js';
import { applyMastery } from '../memory/mastery-service.js';
import { replanPublishedLesson } from './published-study.js';
import { continueActivityOperation } from './sessions.js';
import { type EngineRequest, type EngineResult, respond } from './types.js';

function runtime(request: EngineRequest): LessonRuntime {
  return {
    now: request.now,
    random: request.random,
    newId: request.newId,
    enableFsrsFuzz: request.fsrsFuzz,
  };
}

async function lessonCourse(request: EngineRequest, conceptId: string, activityId?: string) {
  const { content, store, userId } = request;
  const studyCourseIds = await lessonStudyCourseIds(content, conceptId, () =>
    request.repo.activeStudyCourseIds(content),
  );
  return resolveLessonCourse(store, content, {
    userId,
    conceptId,
    activityId,
    includeActivitiesWithoutSession: true,
    studyCourseIds,
  });
}

async function verifyActivity(
  request: EngineRequest,
  activityId: string | undefined,
  conceptId: string,
) {
  if (!activityId) return { activity: undefined, session: undefined };
  const [activityRow] = await request.store.listActivities(request.userId, { ids: [activityId] });
  const session = activityRow
    ? await request.store.lockSession(request.userId, activityRow.sessionId)
    : undefined;
  const activity = session && activityRow;
  if (activity?.kind !== 'learn' || activity.conceptId !== conceptId) return undefined;
  return { activity, session };
}

type LessonBody = Record<string, unknown> & { activityId?: string };

/** The lesson routes in `features/lessons/run-routes.ts`, called on the memory store. */
export async function lessonOperation(
  request: EngineRequest,
  kind:
    | 'startLessonRun'
    | 'practiceLessonPoint'
    | 'answerLessonProblem'
    | 'startLessonQuiz'
    | 'answerLessonQuiz'
    | 'submitLessonQuiz',
  conceptId: string,
  input: unknown,
): Promise<EngineResult> {
  const parsed = {
    startLessonRun: z
      .object({
        activityId: z.string().optional(),
        reconcileProgress: z.boolean().optional(),
      })
      .safeParse(input),
    practiceLessonPoint: z
      .object({
        pointId: z.string().min(1),
        activityId: z.string().optional(),
        warmup: z.boolean().optional(),
      })
      .safeParse(input),
    answerLessonProblem: z
      .object({
        problemId: z.string(),
        revealSolution: z.boolean().optional(),
        mcpSubmission: z.enum(['hold', 'submit', 'confirmed']).optional(),
        answer: z.unknown(),
        activityId: z.string().optional(),
        durationMs: z.number().int().nonnegative().optional(),
      })
      .safeParse(input),
    startLessonQuiz: z
      .object({ activityId: z.string().optional(), requireExplainIt: z.boolean().optional() })
      .safeParse(input),
    answerLessonQuiz: z
      .object({
        itemId: z.string(),
        expectedAnswered: z.boolean().optional(),
        answer: z.unknown(),
        activityId: z.string().optional(),
        durationMs: z.number().int().nonnegative().optional(),
      })
      .safeParse(input),
    submitLessonQuiz: z
      .object({ activityId: z.string().optional(), completeActivity: z.literal(true).optional() })
      .safeParse(input),
  }[kind];
  if (!parsed.success) {
    const errors = {
      startLessonRun: 'Invalid lesson run request',
      practiceLessonPoint: 'Invalid practice request',
      answerLessonProblem: 'Invalid lesson answer',
      startLessonQuiz: 'Invalid quiz request',
      answerLessonQuiz: 'Invalid quiz answer',
      submitLessonQuiz: 'Invalid quiz submission',
    };
    return respond({ error: errors[kind] }, 400);
  }
  const body = parsed.data as LessonBody;
  if (!body.activityId) return applyLessonOperation(request, kind, conceptId, body);
  return request.store.transaction(async (tx) =>
    applyLessonOperation(
      { ...request, store: tx, repo: request.freshRepo(tx, true) },
      kind,
      conceptId,
      body,
    ),
  );
}

async function applyLessonOperation(
  request: EngineRequest,
  kind: Parameters<typeof lessonOperation>[1],
  conceptId: string,
  body: LessonBody,
): Promise<EngineResult> {
  const { store, userId, timeZone } = request;
  const index = request.content;
  const lesson = index.lessonsByConcept.get(conceptId);
  if (!lesson?.knowledge_points?.length) {
    return respond({ error: 'Knowledge-point lesson not found' }, 404);
  }
  const resolved = { index, lesson };
  const command = { userId, timeZone, conceptId, resolved };
  const activity = await verifyActivity(request, body.activityId, conceptId);
  if (!activity) return respond({ error: 'Learn activity not found' }, 403);
  const state = async (runId: string) => {
    const run = await store.getLessonRun(userId, { runId });
    return run ? await lessonRunState(request, lesson, index, run) : null;
  };
  const course = () => lessonCourse(request, conceptId, body.activityId);
  const sessionId = activity.session?.id;
  if (activity.session?.status === 'completed' || activity.session?.status === 'abandoned') {
    if (kind === 'submitLessonQuiz') {
      const run = await store.getLessonRun(userId, { conceptId });
      if (run && (await store.readLessonQuiz(userId, run.id)).quizAttempts.at(-1)?.submittedAt)
        return respond({
          run: await state(run.id),
          course: await course(),
          xpAwarded: 0,
          ...(body.completeActivity
            ? {
                activityCompleted: activity.activity?.status === 'completed',
                next: 'get_next_activity',
              }
            : {}),
        });
    }
    return respond({ error: 'This study session has ended' }, 409);
  }
  const grade: LessonGrader = async (exercise, answer, { random, requireAnswer }) => {
    const feedback = requireAnswer ? emptyAnswerMessage(exercise.type, answer) : null;
    return feedback
      ? { status: 'invalid', feedback, graded_by: 'deterministic' }
      : ((await request.grade(exercise, answer, { random })) as GradeResult);
  };
  switch (kind) {
    case 'startLessonRun': {
      const run = await startLessonRun(store, runtime(request), {
        ...command,
        reconcileProgress: body.reconcileProgress as boolean | undefined,
      });
      if (run.kind === 'retry_tomorrow') {
        return respond({ error: 'This lesson comes back tomorrow.' }, 409);
      }
      if (run.kind === 'review_first') {
        return respond({ error: `Review ${run.titles.join(' and ')} first.` }, 409);
      }
      return respond({
        course: await course(),
        run: await lessonRunState(request, lesson, index, run.run),
      });
    }
    case 'practiceLessonPoint': {
      const result = await practiceLessonPoint(store, runtime(request), {
        ...command,
        ...(body as { pointId: string; activityId?: string; warmup?: boolean }),
      });
      if (result.kind === 'not_found') return respond({ error: 'Lesson step not found' }, 404);
      if (result.kind === 'not_passed') {
        return respond({ error: 'Only a passed step can be practised again' }, 409);
      }
      if (result.kind === 'review_complete') {
        return respond({ error: 'Quiz practice is complete for this step' }, 409);
      }
      if (result.kind === 'no_problem') {
        return respond({ error: 'No practice question is available' }, 409);
      }
      return respond({ course: await course(), run: await state(result.run.id) });
    }
    case 'answerLessonProblem': {
      const result = await answerLessonProblem(
        store,
        runtime(request),
        {
          ...command,
          ...(body as {
            problemId: string;
            mcpSubmission?: 'hold' | 'submit' | 'confirmed';
            revealSolution?: boolean;
            answer: unknown;
            activityId?: string;
            durationMs?: number;
          }),
          sessionId,
        },
        { applyMastery, grade, hasTutorReply: request.hasTutorReply },
      );
      if (result.kind === 'not_found') return respond({ error: 'Lesson problem not found' }, 404);
      if (result.kind === 'held') return respond({ submissionHeld: true });
      if (result.kind === 'confirmation_required')
        return respond(
          {
            code: 'confirmation_required',
            error:
              'This question is on hold. Ask the learner to explicitly approve recording an answer or assistance before continuing.',
          },
          409,
        );
      if (result.kind === 'explained')
        return respond({
          solution: result.solution,
          correctAnswer: result.correctAnswer,
          answerOptions: result.answerOptions,
          assisted: true,
          credit: 0,
        });
      if (result.kind === 'invalid') return respond({ error: result.feedback }, 422);
      if (result.kind === 'conflict') {
        return respond(
          { error: 'Lesson problem has already been answered.', state: await state(result.runId) },
          409,
        );
      }
      return respond({
        correct: result.correct,
        feedback: result.feedback,
        solution: result.solution,
        xpAwarded: result.xpAwarded,
        state: await state(result.runId),
      });
    }
    case 'startLessonQuiz': {
      const progress = activity.activity?.progress as SessionActivity['progress'] | undefined;
      if (
        'requireExplainIt' in body &&
        body.requireExplainIt &&
        lesson.final &&
        activity.activity?.exerciseIds.includes(lesson.final) &&
        !progress?.finalQuestionContinued
      ) {
        return respond({ error: 'Finish Explain it before starting the lesson quiz.' }, 409);
      }
      const result = await startLessonQuiz(store, runtime(request), command);
      if (result.kind === 'not_found') return respond({ error: 'Lesson run not found' }, 404);
      if (result.kind === 'steps_incomplete') {
        return respond({ error: 'Finish every lesson step before starting the quiz' }, 409);
      }
      if (result.kind === 'review_required') {
        return respond({ error: 'Review the steps you missed before retaking the quiz' }, 409);
      }
      if (result.kind === 'no_questions') {
        return respond({ error: 'No lesson quiz questions are available' }, 409);
      }
      return respond({ course: await course(), run: await state(result.runId) });
    }
    case 'answerLessonQuiz': {
      const result = await answerLessonQuiz(
        store,
        runtime(request),
        {
          ...command,
          ...(body as {
            itemId: string;
            answer: unknown;
            activityId?: string;
            durationMs?: number;
          }),
        },
        grade,
      );
      if (result.kind === 'not_found') return respond({ error: 'Quiz item not found' }, 404);
      if (result.kind === 'invalid') return respond({ error: result.feedback }, 422);
      if (result.kind === 'conflict') {
        return respond({ error: 'Quiz item has already been answered.' }, 409);
      }
      const run = await state(result.runId);
      return respond({ saved: true, course: await course(), run });
    }
    case 'submitLessonQuiz': {
      const result = await submitLessonQuiz(
        store,
        runtime(request),
        { ...command, activityId: body.activityId, sessionId },
        { grade, applyMastery },
      );
      if (result.kind === 'not_found') return respond({ error: 'Lesson quiz not found' }, 404);
      if (result.kind === 'unanswered') {
        return respond({ error: 'Answer every quiz question before submitting' }, 409);
      }
      if (result.kind === 'invalid_answer') {
        return respond({ error: result.feedback }, 422);
      }
      const run = await state(result.runId);
      const complete = body.completeActivity === true;
      const activityCompleted = Boolean(
        complete &&
          sessionId &&
          body.activityId &&
          run?.status === 'completed' &&
          (
            await continueActivityOperation(request, sessionId, body.activityId, {
              after: 'lesson_complete',
            })
          ).status === 200,
      );
      if (activityCompleted && activity.session && result.kind === 'submitted') {
        await replanPublishedLesson(
          request,
          activity.session,
          conceptId,
          result.plannedActivityIds,
        );
      }
      return respond({
        run,
        course: await course(),
        xpAwarded: result.kind === 'submitted' ? result.xpAwarded : 0,
        ...(complete ? { activityCompleted, next: 'get_next_activity' } : {}),
      });
    }
  }
}
