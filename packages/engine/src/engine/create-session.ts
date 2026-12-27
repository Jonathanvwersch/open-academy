import { z } from 'zod';
import type { SessionPayload } from '../api/sessions.js';
import { isPublishedCourse } from '../course/enroll.js';
import { courseUnitPositions } from '../graph/prerequisites.js';
import { initialLearnProgress } from '../lessons/initial-learn-progress.js';
import { scheduledStudySession } from '../planner/scheduled-study.js';
import type { SessionPreferences } from '../planner/session-budget.js';
import { createSession } from '../planner/session-commands.js';
import { localDateKey } from '../progress/xp.js';
import { isScheduledReview } from '../tutor/review-preferences.js';
import { publishedStudyState } from './published-study.js';
import { activeSession, sessionById } from './sessions.js';
import { standaloneSession } from './standalone-session.js';
import { type EngineRequest, type EngineResult, respond } from './types.js';

export function createSessionOperation(
  request: EngineRequest,
  input: unknown,
  resume: boolean | { sessionId: string } = false,
): Promise<EngineResult> {
  return request.store.transaction(async (tx) => {
    await tx.lockLearner(request.userId, 'no_key_update');
    const repo = request.freshRepo(tx, Boolean(resume));
    const locked = { ...request, store: tx, repo };
    if (!resume) return createSessionRequest(locked, input);
    const selectedId = typeof resume === 'object' ? resume.sessionId : undefined;
    const courseId = (await repo.user())?.activeCourseId;
    if (
      courseId &&
      isPublishedCourse(courseId) &&
      (await repo.studyCourseIds(request.content)).includes(courseId)
    ) {
      return resumePublishedCourse(locked, courseId, selectedId);
    }
    if (selectedId) return respond({ id: selectedId });
    const active = await activeSession(locked);
    return active.body ? active : createSessionRequest(locked, input);
  });
}

// A mixed plan may already have promoted a different enrollment's lesson after a pass.
// Resolve both forms of resume under the learner lock before starting that walkthrough.
async function resumePublishedCourse(
  request: EngineRequest,
  courseId: string,
  selectedId?: string,
) {
  const { repo, content } = request;
  const now = request.now();
  const active = await scheduledStudySession(request.store, request.userId, {
    date: localDateKey(now, request.timeZone),
    timeZone: request.timeZone,
  });
  const prefs = (await repo.user())?.prefs;
  const pending = prefs?.nextStudyCourseId === courseId ? prefs.nextStudyFromSessionId : undefined;
  if (selectedId && selectedId !== active?.id) {
    const [selected] = await request.store.listSessions(request.userId, { ids: [selectedId] });
    if (!selected) return respond({ error: 'Session not found' }, 404);
    const predecessor = active
      ? (active.plan as { replacesSessionId?: string })?.replacesSessionId
      : pending;
    if (selected.status !== 'abandoned' || predecessor !== selectedId)
      return respond({ id: selectedId });
  }
  if (active) {
    const result = await sessionById(request, active.id);
    if (result.status >= 400) return result;
    const session = result.body as SessionPayload;
    const current = session.activities.find((row) => row.id === session.current.activityId);
    if (
      current?.kind !== 'learn' ||
      !current.conceptId ||
      courseUnitPositions(content, courseId).has(current.conceptId)
    )
      return respond({ id: active.id });
    await request.store.patchSessions(
      request.userId,
      { ids: [active.id], status: 'active' },
      { status: 'abandoned', endedAt: now },
    );
  }
  return createSessionRequest(
    request,
    {},
    courseId,
    active?.id ?? (typeof pending === 'string' ? pending : undefined),
  );
}

async function createSessionRequest(
  request: EngineRequest,
  input: unknown,
  selectedCourseId?: string,
  replacesSessionId?: string,
) {
  const body = z
    .object({
      kind: z.enum(['weekday', 'saturday', 'sunday', 'custom']).optional(),
      requestedReviews: z.literal(true).optional(),
      reviewFromSessionId: z.uuid().optional(),
      reviewTopicId: z.string().min(1).optional(),
      budgetMinutes: z.number().int().positive().max(600).optional(),
      focusConceptId: z.string().optional(),
      standaloneTopic: z.string().min(1).optional(),
      returnCourse: z.string().optional(),
    })
    .safeParse(input);
  if (!body.success) {
    return respond({ error: 'Invalid session request', issues: body.error.issues }, 400);
  }
  const { store, userId, repo } = request;
  if (body.data.standaloneTopic)
    return standaloneSession(request, body.data.standaloneTopic, body.data.returnCourse);
  if (body.data.requestedReviews) {
    const review = await existingReview(
      request,
      body.data.reviewFromSessionId,
      body.data.reviewTopicId,
    );
    if (review) return review;
  }
  const user = await repo.user();
  const prefs = user?.prefs ?? {};
  const { nextStudyCourseId, nextStudyFromSessionId: _from, ...remainingPrefs } = prefs;
  const useSelection =
    typeof nextStudyCourseId === 'string' &&
    !body.data.requestedReviews &&
    !body.data.focusConceptId;
  // The request may have loaded its releases before enrollment acquired the learner lock.
  if (
    useSelection &&
    nextStudyCourseId === user?.activeCourseId &&
    !request.content.coursesById.has(nextStudyCourseId)
  )
    return respond(
      { error: 'Your course selection changed. Try starting the session again.' },
      409,
    );
  const outcome = await createSession(
    store,
    userId,
    request.content,
    request.now(),
    request.timeZone,
    selectedCourseId ? { ...body.data, publishedStudy: { replacesSessionId } } : body.data,
    {
      schedulerState: async (date, course) => {
        const state = await repo.schedulerState(date, course);
        return selectedCourseId ? publishedStudyState(state, selectedCourseId) : state;
      },
      preferences: async () => prefs as SessionPreferences,
      initialProgress: (activity, lesson) => initialLearnProgress(store, userId, activity, lesson),
    },
  );
  if (useSelection && outcome.kind === 'created')
    await store.patchSettings(userId, { prefs: remainingPrefs });
  return outcome.kind === 'created'
    ? respond(outcome.session, 201)
    : respond({ error: outcome.error }, outcome.kind === 'not_found' ? 404 : 409);
}

async function existingReview(request: EngineRequest, selectedId?: string, topicId?: string) {
  const sessionId = selectedId ?? (await request.repo.activeSession(request.now()))?.id;
  if (!sessionId) return;
  const result = await sessionById(request, sessionId);
  if (result.status >= 400) return result;
  const session = result.body as SessionPayload;
  if (session.status !== 'active') return selectedId ? respond({ id: sessionId }) : undefined;
  const openReviews = session.activities.filter(
    (row) =>
      isScheduledReview(row) &&
      (!topicId ||
        row.conceptId === topicId ||
        row.reviewTopics?.some((topic) => topic.conceptId === topicId)) &&
      (row.status === 'in_progress' || row.status === 'planned') &&
      (row.id === session.current.activityId || session.current.openableIds.includes(row.id)),
  );
  const review =
    openReviews.find((row) => row.lastAttempt) ??
    openReviews.find((row) => row.id === session.current.activityId) ??
    openReviews[0];
  if (review) return respond({ id: sessionId, reviewActivityId: review.id });
}
