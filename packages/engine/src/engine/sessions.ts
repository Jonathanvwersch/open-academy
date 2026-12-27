import { z } from 'zod';
import type { SessionActivity } from '../api/sessions.js';
import { replanSessionActivities as replanCourseSession } from '../course/progress-commands.js';
import { sessionActivityIsInContent } from '../graph/content-filters.js';
import { labActivityReady, masteryKey } from '../graph/prerequisites.js';
import { answerDisplay, correctAnswerDisplay } from '../lessons/answer-display.js';
import { answerOptionsFor } from '../lessons/answer-options.js';
import { initialLearnProgress } from '../lessons/initial-learn-progress.js';
import { readLessonReviewStatus } from '../lessons/run-state.js';
import { attemptAllowsRetry, attemptFeedback, isDontRemember } from '../memory/retry.js';
import { withReviewTopics } from '../planner/home-plan.js';
import { attemptedExerciseIdsByActivity } from '../planner/review-topics.js';
import type { SessionPreferences } from '../planner/session-budget.js';
import { replacePlannedActivities, sessionActivityPayload } from '../planner/session-commands.js';
import { updateSessionProgress } from '../planner/session-progress.js';
import { localDateKey, xpGoalFor } from '../progress/xp.js';
import { loadDeferredSessionReviews } from '../tutor/review-preferences.js';
import type { EngineLearnerRepository } from './repository.js';
import { closedSessionTopic, currentActivity } from './session-current-activity.js';
import { type EngineRequest, type EngineResult, respond } from './types.js';

export async function sessionById(request: EngineRequest, sessionId: string, snapshot = false) {
  const { store, userId, repo } = request;
  const index = request.content;
  // A snapshot must not repair or replace saved review exercises on read.
  const source = snapshot ? request.freshRepo(store, false) : repo;
  const session = await source.session(sessionId);
  const [masteryRows, runRows] = await Promise.all([
    store.listMastery(userId),
    store.listLessonRuns(userId),
  ]);
  const masteryByKey = new Map(
    masteryRows.map((record) => [
      masteryKey(record.conceptId, record.dimension),
      { state: record.state, inferred: record.inferred },
    ]),
  );
  const runs = runRows.map(({ conceptId, status }) => ({ conceptId, status }));
  const runsByConcept = new Map(runRows.map((run) => [run.conceptId, run] as const));
  const activities =
    session?.activities.filter(
      (activity) =>
        sessionActivityIsInContent(index, activity) &&
        ((activity.status !== 'planned' && activity.status !== 'in_progress') ||
          labActivityReady(activity, masteryByKey, runs, index)),
    ) ?? [];
  const runStatuses = new Map<string, { status: string }>();
  await Promise.all(
    activities.map(async (activity) => {
      if (activity.kind !== 'learn' || !activity.conceptId) return;
      const run = runsByConcept.get(activity.conceptId);
      const lesson = index.lessonsByConcept.get(activity.conceptId);
      if (!run || !lesson?.knowledge_points?.length) return;
      const status =
        run.status === 'needs_retry'
          ? run.status
          : await readLessonReviewStatus(store, userId, run, lesson, index);
      if (status) runStatuses.set(activity.conceptId, { status });
    }),
  );
  const activityIds = activities.map((activity) => activity.id);
  const activityAttempts = activityIds.length
    ? (await store.listAttempts(userId, { activityIds })).sort(
        (left, right) =>
          right.createdAt.getTime() - left.createdAt.getTime() || right.attemptNo - left.attemptNo,
      )
    : [];
  const attemptedByActivity = attemptedExerciseIdsByActivity(activityAttempts);
  const xp = session
    ? await (async () => {
        const now = request.now();
        const todayLocal = localDateKey(now, request.timeZone);
        const sessionStartedAt = session.startedAt ?? now;
        const sessionEndedAt = session.endedAt ?? now;
        const [user, sessionEvents, todayEvents] = await Promise.all([
          repo.user(),
          store.listXpEvents(userId, { since: sessionStartedAt, through: sessionEndedAt }),
          store.listXpEvents(userId, { localDate: todayLocal }),
        ]);
        const activitySourceKeys = new Set(
          session.activities.map((activity) => `activity:${activity.id}`),
        );
        const activityResults = sessionEvents
          .filter(
            (event) =>
              event.kind === 'activity' &&
              activitySourceKeys.has(event.sourceKey) &&
              (event.reason === 'perfect_bonus' || event.reason === 'rushed_answers'),
          )
          .sort(
            (left, right) =>
              left.earnedAt.getTime() - right.earnedAt.getTime() ||
              left.sourceKey.localeCompare(right.sourceKey),
          )
          .map(({ sourceKey, amount, reason }) => ({
            id: sourceKey,
            amount,
            reason: reason === 'perfect_bonus' ? 'perfect_bonus' : 'rushed_answers',
          }));
        return {
          session: sessionEvents.reduce((total, event) => total + event.amount, 0),
          today: todayEvents.reduce((total, event) => total + event.amount, 0),
          goal: xpGoalFor(todayLocal, (user?.prefs ?? {}) as SessionPreferences),
          ...(activityResults.length > 0 ? { activityResults } : {}),
        };
      })()
    : undefined;
  if (!session) return respond({ error: 'Session not found' }, 404);
  const serializedActivities: SessionActivity[] = activities.map((activity) => ({
    ...sessionActivityPayload(
      withReviewTopics(
        {
          ...activity,
          conceptTitle: activity.conceptId
            ? index.conceptsById.get(activity.conceptId)?.title
            : undefined,
        },
        index,
        attemptedByActivity.get(activity.id),
      ),
    ),
    progress: activity.progress as SessionActivity['progress'],
    lessonAvailable: activity.conceptId ? index.lessonsByConcept.has(activity.conceptId) : false,
    startedAt: activity.startedAt === null ? null : activity.startedAt?.toISOString(),
    lastAttempt: activityAttempts
      .filter(
        (attempt) =>
          attempt.activityId === activity.id && activity.exerciseIds.includes(attempt.exerciseId),
      )
      .map((attempt) => {
        const feedback = attempt.feedback as Record<string, unknown>;
        const answer = attempt.answer;
        const followUp = feedback.followUp === true;
        const retryAllowed = attemptAllowsRetry(attempt);
        const answerWithheld = retryAllowed;
        const exercise = index.exercisesById.get(attempt.exerciseId);
        const answerOptions = exercise
          ? answerOptionsFor(exercise, answer, !answerWithheld)
          : undefined;
        const status = (feedback.status ?? 'graded') as string;
        return {
          exerciseId: attempt.exerciseId,
          status,
          correct: attempt.correct,
          ...(status !== 'invalid' && status !== 'self_check_required'
            ? { outcome: attempt.correct > 0 ? ('correct' as const) : ('incorrect' as const) }
            : {}),
          attemptNo: attempt.attemptNo,
          retryAllowed,
          ...(typeof feedback.xpAwarded === 'number' ? { xpAwarded: feedback.xpAwarded } : {}),
          ...(followUp ? { followUp: true } : {}),
          ...(answerOptions ? { answerOptions } : {}),
          feedback: attemptFeedback(
            retryAllowed,
            exercise?.type,
            (feedback.message ?? '') as string,
          ),
          rubric: feedback.rubric as NonNullable<SessionActivity['lastAttempt']>['rubric'],
          ...(!answerWithheld
            ? {
                exemplar: feedback.exemplar as NonNullable<
                  SessionActivity['lastAttempt']
                >['exemplar'],
                solution: feedback.solution as NonNullable<
                  SessionActivity['lastAttempt']
                >['solution'],
              }
            : {}),
          ...(exercise && !answerWithheld && attempt.mode === 'review' && isDontRemember(answer)
            ? { correctAnswer: correctAnswerDisplay(exercise), solution: exercise.solution }
            : {
                yourAnswer:
                  (typeof feedback.yourAnswer === 'string' && feedback.yourAnswer) ||
                  (typeof answer === 'object' &&
                  answer !== null &&
                  !Array.isArray(answer) &&
                  'text' in answer &&
                  typeof answer.text === 'string'
                    ? answer.text
                    : exercise
                      ? answerDisplay(exercise, answer)
                      : undefined),
              }),
        };
      })[0],
  }));
  const { deferred, reviewsPaused } = await loadDeferredSessionReviews(
    session,
    activities,
    attemptedByActivity,
    {
      store,
      userId,
      settings: () => repo.settings(),
      now: request.now(),
      timeZone: request.timeZone,
    },
  );
  const sessionActivities = currentActivity(serializedActivities, runStatuses, index, deferred);
  if (snapshot) {
    // Explicit resume can open deferred rows. Passive checks cannot.
    const { current } = sessionActivities;
    current.openableIds = current.openableIds.filter((id) => !deferred.has(id));
  }
  const byId = new Map(sessionActivities.activities.map((activity) => [activity.id, activity]));
  for (const { activityId, exerciseId } of activityAttempts) {
    const activity = activityId ? byId.get(activityId) : undefined;
    if (
      !activity?.exerciseIds.includes(exerciseId) ||
      activity.progress?.completedExerciseIds?.includes(exerciseId)
    )
      continue;
    // Different questions can have identical timestamps or have been answered out of order.
    activity.exerciseAttemptCounts ??= Object.create(null) as Record<string, number>;
    const counts = activity.exerciseAttemptCounts;
    counts[exerciseId] = (counts[exerciseId] ?? 0) + 1;
  }
  return respond({
    ...session,
    resumeTopicId: closedSessionTopic(
      session.status,
      sessionActivities,
      index,
      runsByConcept,
      masteryByKey,
    ),
    returnCourse: (session.plan as { returnCourse?: string }).returnCourse,
    quizFollowUp: (session.plan as { quizFollowUp?: string }).quizFollowUp,
    xp,
    ...(reviewsPaused !== undefined ? { reviewsPaused } : {}),
    ...sessionActivities,
    serverNow: request.now(),
    tutorEnabled: request.tutorEnabled,
  });
}

export async function activeSession(request: EngineRequest) {
  const now = request.now();
  const session = await request.repo.activeSession(now);
  const fullSession = session ? await request.repo.session(session.id, session) : null;
  const activities =
    fullSession?.activities.filter((activity) =>
      sessionActivityIsInContent(request.content, activity),
    ) ?? [];
  const reviewIds = activities
    .filter((activity) => activity.kind === 'review' && activity.status === 'in_progress')
    .map((activity) => activity.id);
  const attemptedByActivity = await request.repo.attemptedExerciseIdsByActivity(reviewIds);
  return respond(
    fullSession && activities.length
      ? {
          ...fullSession,
          activities: activities.map((activity) =>
            sessionActivityPayload(
              withReviewTopics(
                {
                  ...activity,
                  conceptTitle: activity.conceptId
                    ? request.content.conceptsById.get(activity.conceptId)?.title
                    : undefined,
                },
                request.content,
                attemptedByActivity.get(activity.id),
              ),
            ),
          ),
          serverNow: now,
        }
      : null,
  );
}

type LockedSession = Parameters<typeof updateSessionProgress>[8] extends {
  session: (id: string) => Promise<infer S>;
}
  ? S
  : never;

export function activityProgressOperation(
  request: EngineRequest,
  sessionId: string,
  activityId: string,
  body: unknown,
): Promise<EngineResult> {
  return request.store.transaction(async (tx) => {
    const session = await tx.lockSession(request.userId, sessionId);
    const locked = session && { ...session, userId: request.userId };
    return activityProgress(
      { ...request, store: tx, repo: request.freshRepo(tx, true) },
      sessionId,
      activityId,
      body,
      locked,
    );
  });
}

export async function continueActivityOperation(
  request: EngineRequest,
  sessionId: string,
  activityId: string,
  input: unknown,
): Promise<EngineResult> {
  const body = z
    .object({ after: z.enum(['final', 'lesson_complete']).optional() })
    .strict()
    .safeParse(input);
  if (!body.success) return respond({ error: 'Invalid continue request' }, 400);
  return request.store.transaction(async (tx) => {
    const session = await tx.lockSession(request.userId, sessionId);
    const locked = session && { ...session, userId: request.userId };
    const repo = request.freshRepo(tx, true);
    const current = await repo.session(sessionId, locked);
    const activity = current?.activities.find((item) => item.id === activityId);
    if (!activity) return respond({ error: 'Activity not found' }, 404);
    if (activity.kind !== 'learn' || !activity.conceptId)
      return respond({ error: 'Nothing to continue' }, 409);

    const lesson = request.content.lessonsByConcept.get(activity.conceptId);
    const progress = (activity.progress ?? {}) as Record<string, unknown>;
    const completedExerciseIds = Array.isArray(progress.completedExerciseIds)
      ? progress.completedExerciseIds.filter((id): id is string => typeof id === 'string')
      : [];
    const finalPending = Boolean(lesson?.final && !completedExerciseIds.includes(lesson.final));
    const run = await tx.getLessonRun(request.userId, { conceptId: activity.conceptId });
    let progressBody: Record<string, unknown>;

    if (body.data.after === 'lesson_complete') {
      if (run?.status !== 'completed' || finalPending)
        return respond({ error: 'Finish the lesson before completing this activity' }, 409);
      if (activity.status === 'completed' && progress.quizContinued)
        return respond({ activityCompleted: true });
      progressBody = {
        lessonRunnerContinued: true,
        finalQuestionContinued: true,
        quizContinued: true,
        complete: true,
      };
    } else if (body.data.after === 'final') {
      if (!progress.finalQuestionContinued && !finalPending) {
        progressBody = { finalQuestionContinued: true };
      } else {
        return respond({ error: 'Nothing to continue' }, 409);
      }
    } else {
      if (
        !progress.lessonRunnerContinued ||
        (progress.finalQuestionContinued && !progress.quizContinued)
      ) {
        if (run?.status === 'completed' || (run?.status === 'quiz' && !finalPending)) {
          progressBody = {
            lessonRunnerContinued: true,
            finalQuestionContinued: true,
            quizContinued: true,
            complete: true,
          };
        } else if (run?.status === 'quiz' && finalPending) {
          progressBody = { lessonRunnerContinued: true };
        } else {
          return respond({ error: 'Nothing to continue' }, 409);
        }
      } else {
        return respond({ error: 'Nothing to continue' }, 409);
      }
    }

    return activityProgress(
      { ...request, store: tx, repo },
      sessionId,
      activityId,
      progressBody,
      locked,
    );
  });
}

async function activityProgress(
  request: EngineRequest,
  sessionId: string,
  activityId: string,
  body: unknown,
  locked: Parameters<EngineLearnerRepository['session']>[1],
) {
  const { store, userId, repo } = request;
  const parsedBody = z.record(z.string(), z.unknown()).safeParse(body);
  if (!parsedBody.success) return respond({ error: 'Invalid progress' }, 400);
  let loaded = locked;
  const result = await updateSessionProgress(
    store,
    userId,
    sessionId,
    activityId,
    parsedBody.data,
    request.now,
    request.timeZone,
    request.fsrsFuzz,
    {
      content: async () => request.content,
      session: (id) => {
        const session = id === sessionId ? loaded : undefined;
        loaded = undefined;
        return repo.session(id, session) as Promise<LockedSession>;
      },
      schedulerState: (date, index) => repo.schedulerState(date, index),
      attemptedExerciseIdsByActivity: (ids) => repo.attemptedExerciseIdsByActivity(ids),
      replanBlocked: async (index, date, session, state, blocked, activate) =>
        replanCourseSession(store, {
          userId,
          content: index,
          now: date,
          session,
          skipActivityIds: blocked,
          activatePlannedActivityId: activate,
          schedulerState: state ?? (await repo.schedulerState(date, index)),
        }),
    },
  );
  return respond(
    result.body,
    result.kind === 'not_found' ? 404 : result.kind === 'conflict' ? 409 : 200,
  );
}

export function replanSessionOperation(
  request: EngineRequest,
  sessionId: string,
  input: unknown = {},
): Promise<EngineResult> {
  return request.store.transaction(async (tx) => {
    const session = await tx.lockSession(request.userId, sessionId);
    const locked = session && { ...session, userId: request.userId };
    return replanSession(
      { ...request, store: tx, repo: request.freshRepo(tx, true) },
      sessionId,
      input,
      locked,
    );
  });
}

async function replanSession(
  request: EngineRequest,
  sessionId: string,
  input: unknown,
  locked: Parameters<EngineLearnerRepository['session']>[1],
) {
  const { store, userId, repo } = request;
  const session = await repo.session(sessionId, locked);
  if (!session) return respond({ error: 'Session not found' }, 404);
  if (session.status === 'completed' || session.status === 'abandoned')
    return respond({ error: 'This study session has ended' }, 409);
  const now = request.now();
  const body = z
    .object({ remainingBudgetMinutes: z.number().int().min(0).max(600).optional() })
    .safeParse(input);
  if (!body.success) return respond({ error: 'Invalid replan request' }, 400);
  return respond(
    await replacePlannedActivities(
      store,
      userId,
      session,
      request.content,
      now,
      body.data.remainingBudgetMinutes,
      {
        schedulerState: (date, course) => repo.schedulerState(date, course),
        attemptedExerciseIdsByActivity: (ids) => repo.attemptedExerciseIdsByActivity(ids),
        initialProgress: (activity, lesson) =>
          initialLearnProgress(store, userId, activity, lesson),
      },
    ),
  );
}
