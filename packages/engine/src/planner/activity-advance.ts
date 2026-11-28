import { activityXpAward, localDateKey } from '../progress/xp.js';
import type { SessionStore } from '../store/session-store.js';

interface SessionActivityList {
  activities: Array<{ id: string; idx: number; status: string }>;
}

export async function updateActivityAndAdvance(
  store: SessionStore,
  input: {
    activityId: string;
    completed: boolean;
    now: Date;
    session?: SessionActivityList;
    exerciseIds?: string[];
    progress?: unknown;
    userId: string;
    timeZone?: string;
    knowledgePointActivity?: boolean;
  },
) {
  await store.patchActivities(
    input.userId,
    { ids: [input.activityId] },
    {
      ...(input.exerciseIds ? { exerciseIds: input.exerciseIds } : {}),
      ...(input.progress ? { progress: input.progress } : {}),
      status: input.completed ? 'completed' : 'in_progress',
      completedAt: input.completed ? input.now : null,
    },
  );
  if (!input.completed) return;
  if (!input.knowledgePointActivity && input.timeZone) {
    const [activity] = await store.listActivities(input.userId, { ids: [input.activityId] });
    if (activity && activity.kind !== 'lab') {
      const activityAttempts = await store.listAttempts(input.userId, {
        activityIds: [input.activityId],
      });
      if (activityAttempts.length > 0) {
        const currentExerciseIds = new Set(activity.exerciseIds);
        const allFirstAttemptsByExercise = new Map<string, (typeof activityAttempts)[number]>();
        const firstAttemptsByExercise = new Map<string, (typeof activityAttempts)[number]>();
        for (const attempt of [...activityAttempts].sort(
          (left, right) =>
            left.attemptNo - right.attemptNo ||
            left.createdAt.getTime() - right.createdAt.getTime(),
        )) {
          if (!allFirstAttemptsByExercise.has(attempt.exerciseId)) {
            allFirstAttemptsByExercise.set(attempt.exerciseId, attempt);
            if (currentExerciseIds.has(attempt.exerciseId)) {
              firstAttemptsByExercise.set(attempt.exerciseId, attempt);
            }
          }
        }
        const scoredAttempts = firstAttemptsByExercise.size
          ? firstAttemptsByExercise
          : allFirstAttemptsByExercise;
        const localDate = localDateKey(input.now, input.timeZone);
        const priorPenalties = await store.listXpEvents(input.userId, { localDate });
        const award = activityXpAward(
          activity.plannedMinutes,
          [...scoredAttempts.values()],
          activityAttempts,
          priorPenalties.some(
            (event) =>
              event.reason === 'rushed_answers' &&
              event.sourceKey !== `activity:${input.activityId}`,
          ),
        );
        await store.insertXpEventOnce(input.userId, {
          kind: 'activity',
          sourceKey: `activity:${input.activityId}`,
          conceptId: activity.conceptId,
          amount: award.amount,
          ...(award.reason ? { reason: award.reason } : {}),
          earnedAt: input.now,
          localDate,
        });
      }
    }
  }
  await advanceActivity(store, input.userId, input.session, input.now);
}

export async function advanceActivity(
  store: SessionStore,
  learnerId: string,
  session: SessionActivityList | undefined,
  now: Date,
) {
  const nextActivity = session?.activities
    .filter((activity) => activity.status === 'planned')
    .sort((left, right) => left.idx - right.idx)[0];
  if (nextActivity) {
    await store.patchActivities(
      learnerId,
      { ids: [nextActivity.id] },
      {
        status: 'in_progress',
        startedAt: now,
      },
    );
  }
}
