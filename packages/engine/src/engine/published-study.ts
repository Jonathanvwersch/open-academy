import { isPublishedCourse } from '../course/enroll.js';
import { replanSessionActivities } from '../course/progress-commands.js';
import { courseUnitPositions } from '../graph/prerequisites.js';
import { advanceActivity } from '../planner/activity-advance.js';
import type { SchedulerState } from '../planner/types.js';
import type { Session } from '../store/session-store.js';
import type { EngineRequest } from './types.js';

export function publishedStudyState(state: SchedulerState, courseId: string) {
  return {
    ...state,
    studyCourseIds: [courseId],
    nextStudyCourseId: courseId,
    focusSubjectId: undefined,
  };
}

// The original plan predates the pass. A newly unlocked lesson can now precede
// the activity that was automatically advanced, even within the same course.
export async function replanPublishedLesson(
  request: EngineRequest,
  session: Session,
  conceptId: string,
  plannedActivityIds: ReadonlySet<string>,
) {
  const { repo, content, userId, store } = request;
  if (session.status !== 'active' || separateStudyPlan(session)) return;
  const courseId = await repo.activeCourseId();
  if (
    !courseId ||
    !isPublishedCourse(courseId) ||
    !content.coursesById.has(courseId) ||
    !courseUnitPositions(content, courseId).has(conceptId)
  )
    return;
  const now = request.now();
  const state = await repo.schedulerState(now, content);
  if (!state.studyCourseIds.includes(courseId)) return;
  const activities = await store.listActivities(userId, { sessionIds: [session.id] });
  // Submission and continuation can each promote a slot. Replace only those
  // that were still planned before grading, preserving work already underway.
  await replanSessionActivities(store, {
    userId,
    content,
    now,
    session: { ...session, activities },
    schedulerState: publishedStudyState(state, courseId),
    skipActivityIds: activities
      .filter((row) => row.status === 'in_progress' && plannedActivityIds.has(row.id))
      .map((row) => row.id),
  });
  const replanned = await store.listActivities(userId, { sessionIds: [session.id] });
  if (!replanned.some((row) => row.status === 'in_progress'))
    await advanceActivity(store, userId, { activities: replanned }, now);
}

export function separateStudyPlan(session: Session) {
  const plan = session.plan as {
    standaloneTopic?: string;
    requestedReviews?: boolean;
    quizFollowUp?: string;
  };
  return Boolean(plan?.standaloneTopic || plan?.requestedReviews || plan?.quizFollowUp);
}
