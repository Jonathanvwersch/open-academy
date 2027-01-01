import type { SessionPayload } from '../api/sessions.js';
import { sessionActivityIsInContent } from '../graph/content-filters.js';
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
    const start = sittingStart(previous) ?? now;
    if (localDateKey(start, timeZone) === localDateKey(now, timeZone))
      return respond({ id: previous.id });
    // Keep the original start for XP and expiry. Count the previous sitting only
    // through its last saved answer or completion, excluding the overnight gap.
    const [answer] = await store.listAttempts(userId, {
      activityIds: activities.map((row) => row.id),
      order: 'recent',
      limit: 1,
    });
    const last = Math.max(
      +start,
      answer?.createdAt.getTime() ?? 0,
      ...activities.map((row) => row.completedAt?.getTime() ?? 0),
    );
    await store.patchSessions(
      userId,
      { ids: [previous.id], status: 'active' },
      {
        activeSeconds: previous.activeSeconds + Math.floor((Math.min(+now, last) - +start) / 1000),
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
