import type { ContentIndex, IndexedLesson } from '../course/types.js';
import { filterSchedulerStateForContent } from '../graph/content-filters.js';
import {
  compareOutlinePosition,
  createPrerequisiteChecker,
  masteryKey,
} from '../graph/prerequisites.js';
import { isLessonRetryReady } from '../lessons/lesson-retry.js';
import { localDateKey, sessionKindForDate } from '../progress/xp.js';
import { quizOffer } from '../quizzes/quiz-offer.js';
import type { Id, NewRow } from '../store/core-store.js';
import type { FlowStore } from '../store/flow-store.js';
import type { Activity, Session, SessionStore } from '../store/session-store.js';
import { withReviewTopics } from './home-plan.js';
import { buildReviewActivityForConcept, collectDueReviewCards } from './review-candidates.js';
import { attemptedExerciseIdsByActivity, reviewTopicsForActivity } from './review-topics.js';
import { separateStudyPlan } from './scheduled-study.js';
import { planSession, replan } from './scheduler.js';
import { type SessionPreferences, sessionBudget } from './session-budget.js';
import type { PlannedActivity, SchedulerState } from './types.js';
import { multistepIdOf } from './weekday-multisteps.js';

type InitialProgress = (
  activity: PlannedActivity,
  lesson: IndexedLesson | undefined,
) => Promise<unknown>;

export function sessionActivityPayload<
  T extends { kind: string; reason?: unknown; multistepId?: string },
>(activity: T) {
  const { reason, ...activityWithoutReason } = activity;
  const multistepId =
    activity.kind === 'multistep' ? (activity.multistepId ?? multistepIdOf(reason)) : undefined;
  return {
    ...activityWithoutReason,
    ...(multistepId ? { multistepId } : {}),
  };
}

export async function plannedActivityRow(
  activity: PlannedActivity,
  idx: number,
  status: Activity['status'],
  initialProgress: InitialProgress,
  index: ContentIndex,
): Promise<NewRow<Omit<Activity, 'sessionId'>>> {
  const progress = await initialProgress(
    activity,
    activity.conceptId ? index.lessonsByConcept.get(activity.conceptId) : undefined,
  );
  return {
    idx,
    status,
    progress: progress || {},
    reason: activity.reason,
    kind: activity.kind,
    conceptId: activity.conceptId ?? null,
    projectId: activity.projectId ?? null,
    exerciseIds: activity.exerciseIds,
    plannedMinutes: activity.plannedMinutes,
    startedAt: null,
    completedAt: null,
  };
}

export async function createSession(
  store: FlowStore,
  learnerId: Id,
  index: ContentIndex,
  now: Date,
  timeZone: string,
  input: {
    kind?: Session['kind'];
    budgetMinutes?: number;
    focusConceptId?: Id;
    implicitStudy?: boolean;
    requestedReviews?: true;
    reviewTopicId?: string;
    publishedStudy?: { replacesSessionId?: string };
  },
  reads: {
    schedulerState(now: Date, content: ContentIndex): Promise<SchedulerState>;
    preferences(): Promise<SessionPreferences>;
    initialProgress: InitialProgress;
  },
) {
  const sessionKind = input.kind ?? sessionKindForDate(localDateKey(now, timeZone));
  const state = filterSchedulerStateForContent(index, await reads.schedulerState(now, index));
  const prefs = await reads.preferences();
  const budgetMinutes =
    input.budgetMinutes ?? sessionBudget(sessionKind, prefs, localDateKey(now, timeZone));
  if (input.focusConceptId) {
    const focusConcept = index.conceptsById.get(input.focusConceptId);
    if (!focusConcept) {
      return { kind: 'not_found' as const, error: 'Concept not found' };
    }
    if (focusConcept.status === 'stub') {
      return { kind: 'conflict' as const, error: 'Concept is not yet authored' };
    }
    const retryRun = state.lessonRuns?.find(
      (run) => run.conceptId === focusConcept.id && run.status === 'needs_retry',
    );
    if (retryRun) {
      const retryAfter = retryRun.retryAfter ? new Date(retryRun.retryAfter) : undefined;
      if (!isLessonRetryReady(retryAfter, false, now)) {
        return { kind: 'conflict' as const, error: 'This lesson comes back tomorrow.' };
      }
      const reviewFirstIds = [
        ...new Set(
          state.remediationFlags
            .filter(
              (flag) =>
                flag.conceptId === focusConcept.id &&
                (flag.status === undefined || flag.status === 'open'),
            )
            .map((flag) => flag.targetPrereqId ?? focusConcept.id),
        ),
      ];
      if (!isLessonRetryReady(retryAfter, reviewFirstIds.length > 0, now)) {
        const titles = reviewFirstIds.map((id) => index.conceptsById.get(id)?.title ?? id);
        return { kind: 'conflict' as const, error: `Review ${titles.join(' and ')} first.` };
      }
    }
    const masteryByKey = new Map(
      state.mastery.map((record) => [masteryKey(record.conceptId, record.dimension), record]),
    );
    const prerequisiteChecker = createPrerequisiteChecker(
      masteryByKey,
      state.lessonRuns ?? [],
      index,
    );
    const missingPrerequisiteId = prerequisiteChecker
      .missingFrontier(focusConcept.id)
      .sort((left, right) => compareOutlinePosition(left, right, index, state.activeCourseId))[0];
    if (!prerequisiteChecker.chainReady(focusConcept.id)) {
      const firstMissingId =
        missingPrerequisiteId ??
        focusConcept.prereqs
          .filter((prerequisite) => prerequisite.strength === 'hard')
          .map((prerequisite) => prerequisite.id)
          .sort((left, right) =>
            compareOutlinePosition(left, right, index, state.activeCourseId),
          )[0] ??
        focusConcept.id;
      const prerequisiteTitle = index.conceptsById.get(firstMissingId)?.title ?? firstMissingId;
      return { kind: 'conflict' as const, error: `Finish ${prerequisiteTitle} first` };
    }
    state.inProgressConceptId = input.focusConceptId;
  }
  const availableQuiz = await quizOffer(store, learnerId, index, now, state.activeCourseId, {
    prefs,
  });
  state.pendingQuiz =
    availableQuiz.plannedMinutes === undefined
      ? undefined
      : { plannedMinutes: availableQuiz.plannedMinutes };
  if (input.requestedReviews) {
    const existing = await store.listSessions(learnerId, {
      status: 'active',
      localDay: { date: localDateKey(now, timeZone), timeZone },
    });
    for (const session of existing) {
      if (!(session.plan as { requestedReviews?: boolean } | null)?.requestedReviews) continue;
      const activities = await store.listActivities(learnerId, { sessionIds: [session.id] });
      const open = activities.filter(
        (row) => row.status === 'planned' || row.status === 'in_progress',
      );
      const mixedIds = open
        .filter((row) => row.kind === 'review' && !row.conceptId && row.status === 'in_progress')
        .map((row) => row.id);
      const attempted =
        input.reviewTopicId && mixedIds.length
          ? attemptedExerciseIdsByActivity(
              await store.listAttempts(learnerId, { activityIds: mixedIds }),
            )
          : undefined;
      const matched = open.find(
        (row) =>
          !input.reviewTopicId ||
          row.conceptId === input.reviewTopicId ||
          (row.kind === 'review' &&
            !row.conceptId &&
            reviewTopicsForActivity(row, index, attempted?.get(row.id)).some(
              (topic) => topic.conceptId === input.reviewTopicId,
            )),
      );
      if (matched)
        return {
          kind: 'created' as const,
          session: {
            ...session,
            ...(input.reviewTopicId ? { reviewActivityId: matched.id } : {}),
            userId: learnerId,
            activities: activities.map((row) =>
              sessionActivityPayload(withReviewTopics(row, index)),
            ),
          },
        };
    }
  }
  // An automatic return must respect pauses and remain deferrable, unlike reviewNow.
  const review =
    input.requestedReviews || (input.implicitStudy && input.reviewTopicId && !state.reviewsPaused)
      ? requestedReviewPlan(
          state,
          index,
          now,
          input.reviewTopicId,
          input.requestedReviews ? undefined : budgetMinutes,
        )
      : undefined;
  let plan =
    review && (input.requestedReviews || review.activities.length)
      ? review
      : planSession(state, index, now, budgetMinutes, sessionKind, undefined, undefined, {
          focusConceptId: input.focusConceptId,
        });
  if (
    input.focusConceptId &&
    !plan.activities.some(
      (activity) =>
        (activity.kind === 'learn' || activity.kind === 'practice') &&
        activity.conceptId === input.focusConceptId,
    )
  ) {
    return { kind: 'conflict' as const, error: 'No eligible exercise exists for this concept.' };
  }
  // If all remaining work is deferred, keep the original plan available to resume.
  if (!plan.activities.length && state.reviewsPaused && !input.requestedReviews)
    plan = planSession({ ...state, reviewsPaused: false }, index, now, budgetMinutes, sessionKind);
  if (input.requestedReviews && !plan.activities.length)
    return { kind: 'conflict' as const, error: 'There are no eligible review questions due now.' };
  if (input.implicitStudy && !plan.activities.length) return { kind: 'empty' as const };
  if (input.publishedStudy) {
    const today = localDateKey(now, timeZone);
    const active = await store.listSessions(learnerId, { status: 'active', mcpOnly: true });
    const ids = active
      .filter(
        (row) =>
          row.startedAt && localDateKey(row.startedAt, timeZone) < today && !separateStudyPlan(row),
      )
      .map((row) => row.id);
    if (ids.length) {
      await store.patchSessions(
        learnerId,
        { ids, status: 'active' },
        { status: 'abandoned', endedAt: now },
      );
    }
  } else if (!input.requestedReviews) {
    await store.patchSessions(
      learnerId,
      { status: 'active' },
      { status: 'abandoned', endedAt: now },
    );
  }
  const session = await store.insertSession(learnerId, {
    kind: sessionKind,
    plannedMinutes: budgetMinutes,
    startedAt: now,
    endedAt: null,
    status: 'active',
    plan: {
      activities: plan.activities,
      reasons: plan.reasons,
      schedulerVersion: '1',
      ...input.publishedStudy,
      ...(input.requestedReviews ? { requestedReviews: true } : {}),
    },
    activeSeconds: 0,
  });
  const activities = await Promise.all(
    plan.activities.map(async (activity, idx) => {
      const row = await plannedActivityRow(
        activity,
        idx,
        idx === 0 ? 'in_progress' : 'planned',
        reads.initialProgress,
        index,
      );
      const [created] = await store.insertActivities(learnerId, session.id, [row]);
      if (!created) throw new Error('Unable to insert session activity');
      return sessionActivityPayload(withReviewTopics(created, index));
    }),
  );
  return { kind: 'created' as const, session: { ...session, userId: learnerId, activities } };
}

function requestedReviewPlan(
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
  topicId?: string,
  budgetMinutes = Infinity,
) {
  const reviewState = { ...state, focusSubjectId: undefined };
  const due = collectDueReviewCards(reviewState, content, now, undefined, new Set());
  const byDueDate = [...due.entries()].sort(
    (left, right) =>
      Math.min(...left[1].map((card) => Date.parse(card.dueAt))) -
        Math.min(...right[1].map((card) => Date.parse(card.dueAt))) ||
      left[0].localeCompare(right[0]),
  );
  for (const [conceptId, cards] of byDueDate) {
    if (topicId && conceptId !== topicId) continue;
    const activity = buildReviewActivityForConcept(reviewState, content, now, conceptId, cards);
    if (activity && activity.plannedMinutes <= budgetMinutes)
      return { activities: [activity], reasons: [activity.reason] };
  }
  return { activities: [], reasons: [] };
}

export async function replacePlannedActivities(
  store: SessionStore,
  learnerId: Id,
  session: Session & { activities: Activity[] },
  index: ContentIndex,
  now: Date,
  remainingBudgetMinutes: number | undefined,
  reads: {
    schedulerState(now: Date, content: ContentIndex): Promise<SchedulerState>;
    attemptedExerciseIdsByActivity(ids: readonly Id[]): Promise<Map<Id, Set<Id>>>;
    initialProgress: InitialProgress;
  },
) {
  if (
    (session.plan as { standaloneTopic?: string }).standaloneTopic ||
    (session.plan as { quizFollowUp?: string }).quizFollowUp ||
    (session.plan as { requestedReviews?: boolean }).requestedReviews
  ) {
    return {
      activities: session.activities.map((activity) =>
        sessionActivityPayload(withReviewTopics(activity, index)),
      ),
    };
  }
  const state = await reads.schedulerState(now, index);
  const activities = session.activities.map((activity) => ({
    ...activity,
    projectId: activity.projectId ?? undefined,
    reason: activity.reason as PlannedActivity['reason'],
  }));
  const existingMinutes = activities
    .filter((activity) => activity.status === 'completed' || activity.status === 'in_progress')
    .reduce((total, activity) => total + activity.plannedMinutes, 0);
  const remaining = remainingBudgetMinutes ?? Math.max(0, session.plannedMinutes - existingMinutes);
  const plan = replan(state, index, now, remaining, activities, session.kind);
  const planned = session.activities.filter((activity) => activity.status === 'planned');
  await Promise.all(
    planned.map((activity) => store.deleteActivities(learnerId, { ids: [activity.id] })),
  );
  const preserved = session.activities.filter((activity) => activity.status !== 'planned');
  const nextIndex = Math.max(-1, ...preserved.map((activity) => activity.idx)) + 1;
  const created = await Promise.all(
    plan.activities
      .filter((activity) => activity.status !== 'in_progress')
      .map(async (activity, idx) => {
        const row = await plannedActivityRow(
          activity,
          nextIndex + idx,
          'planned',
          reads.initialProgress,
          index,
        );
        const [inserted] = await store.insertActivities(learnerId, session.id, [row]);
        if (!inserted) throw new Error('Unable to insert session activity');
        return inserted;
      }),
  );
  const inProgressReviewIds = preserved
    .filter((activity) => activity.kind === 'review' && activity.status === 'in_progress')
    .map((activity) => activity.id);
  const attemptedByActivity = await reads.attemptedExerciseIdsByActivity(inProgressReviewIds);
  return {
    activities: [...preserved, ...created].map((activity) =>
      sessionActivityPayload(
        withReviewTopics(activity, index, attemptedByActivity.get(activity.id)),
      ),
    ),
  };
}

export function sittingStart(session: Session) {
  const resumedAt = (session.plan as { resumedAt?: number } | null)?.resumedAt;
  return typeof resumedAt === 'number' ? new Date(resumedAt) : session.startedAt;
}

export async function endSession(
  store: SessionStore,
  learnerId: Id,
  previous: Session,
  endedAt: Date,
  activeSeconds?: number,
) {
  const start = sittingStart(previous);
  const elapsedSeconds = start
    ? Math.max(0, Math.floor((endedAt.getTime() - start.getTime()) / 1000))
    : 0;
  const query = { ids: [previous.id] };
  await store.patchSessions(learnerId, query, {
    endedAt,
    status: 'completed',
    activeSeconds: activeSeconds ?? previous.activeSeconds + elapsedSeconds,
  });
  const [session] = await store.listSessions(learnerId, query);
  return session && { ...session, userId: learnerId };
}
