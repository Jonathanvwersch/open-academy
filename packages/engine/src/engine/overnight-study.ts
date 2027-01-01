import type { SessionPayload } from '../api/sessions.js';
import { sessionActivityIsInContent } from '../graph/content-filters.js';
import { startOfNextCalendarDay } from '../memory/fsrs.js';
import { sittingStart } from '../planner/session-commands.js';
import { localDateKey } from '../progress/xp.js';
import type { Activity, Session } from '../store/session-store.js';
import { type EngineRequest, respond } from './types.js';

// Only implicit MCP continuation reaches here, under the learner and session locks.
export async function overnightStudy(
  request: EngineRequest,
  previous: Session,
  activities: Activity[],
  session: SessionPayload,
  now: Date,
) {
  const { store, userId, timeZone, content } = request;
  const open = activities.filter((row) => row.status === 'planned' || row.status === 'in_progress');
  const current = session.current.activityId ?? session.current.deferredReviewId;
  const remaining = session.activities.filter(
    (row) =>
      (row.id === current || row.status === 'planned' || row.status === 'in_progress') &&
      (row.kind !== 'review' || row.exerciseId),
  );
  // Compare calendar dates so a daylight saving change cannot shorten a week.
  const days =
    (Date.parse(localDateKey(now, timeZone)) -
      Date.parse(localDateKey(previous.startedAt ?? now, timeZone))) /
    86_400_000;
  const valid = open.every(
    (row) =>
      sessionActivityIsInContent(content, row) &&
      remaining.some((activity) => activity.id === row.id),
  );
  if (days <= 7 && valid && remaining.length) {
    const activeSeconds = await previousSittingSeconds(request, previous, activities, now);
    if (activeSeconds === undefined) return respond({ id: previous.id });
    await store.patchSessions(
      userId,
      { ids: [previous.id], status: 'active' },
      {
        activeSeconds,
        plan: { ...(previous.plan as object), resumedAt: +now },
      },
    );
    return respond({ id: previous.id, continuation: days === 1 ? 'yesterday' : 'earlier' });
  }
  await store.patchSessions(
    userId,
    { ids: [previous.id], status: 'active' },
    { status: 'abandoned', endedAt: now },
  );
  if (!remaining.length) return respond({ needsPlan: true });

  // Keep the original activity identities. Attempts, retry counts and review evidence
  // are keyed by activity, and completedExerciseIds skips already answered questions.
  const ids = remaining.map((row) => row.id);
  const next = await store.insertSession(userId, {
    kind: previous.kind,
    plannedMinutes: remaining.reduce((sum, row) => sum + row.plannedMinutes, 0),
    startedAt: now,
    endedAt: null,
    status: 'active',
    activeSeconds: 0,
    plan: { ...(previous.plan as object), carriedFromSessionId: previous.id, resumedAt: +now },
  });
  await store.moveActivities(userId, previous.id, next.id, ids);
  return respond({ id: next.id, continuation: 'carried' }, 201);
}

// A saved target can be answered before implicit resume, even completing the
// session. Only evidence from the previous sitting can establish its end.
export async function previousSittingSeconds(
  { store, userId, timeZone }: EngineRequest,
  previous: Session,
  activities: Activity[],
  until: Date,
) {
  const start = sittingStart(previous);
  if (!start || localDateKey(start, timeZone) >= localDateKey(until, timeZone)) return;
  const midnight = startOfNextCalendarDay(start, timeZone);
  const [answer] = await store.listAttempts(userId, {
    activityIds: activities.map((row) => row.id),
    since: start,
    through: new Date(+midnight - 1),
    order: 'recent',
    limit: 1,
  });
  const last = Math.max(
    +start,
    answer?.createdAt.getTime() ?? 0,
    ...activities.map(({ completedAt }) =>
      completedAt && completedAt < midnight ? +completedAt : 0,
    ),
  );
  return previous.activeSeconds + Math.floor((last - +start) / 1000);
}
