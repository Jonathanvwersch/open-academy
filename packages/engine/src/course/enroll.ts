import { courseUnitPositions } from '../graph/prerequisites.js';
import { reviewActivityReason } from '../planner/review-topics.js';
import { scheduledStudySession } from '../planner/scheduled-study.js';
import { activeSessionForDate } from '../planner/session-state.js';
import { localDateKey } from '../progress/xp.js';
import type { Settings } from '../store/core-store.js';
import type { CourseStore } from '../store/course-store.js';
import { completedTopicIds, countCourseTopics } from './course-topic-counts.js';
import type { ContentIndex } from './types.js';

export async function enrollFromBeginning(
  store: CourseStore,
  userId: string,
  courseId: string,
  now: Date,
) {
  await store.writeEnrollments(userId, {
    kind: 'start',
    row: {
      courseId,
      status: 'active',
      startMethod: 'beginning',
      startedAt: now,
      completedAt: null,
    },
  });
  return { courseId, method: 'beginning' as const };
}

export async function enrollForStudy(
  store: CourseStore,
  userId: string,
  courseId: string,
  now: Date,
  makeActive = true,
  content?: ContentIndex,
) {
  return store.transaction(async (tx) => {
    // Serialize the switch with session creation and resume for this learner.
    await tx.lockLearner(userId, 'no_key_update');
    const settings = await tx.getSettings(userId);
    const existing = (await tx.listEnrollments(userId)).find((item) => item.courseId === courseId);
    if (!existing || (makeActive && existing.status === 'paused'))
      await enrollFromBeginning(tx, userId, courseId, now);
    if (!makeActive) return { activeCourseId: settings?.activeCourseId ?? null };

    await selectForStudy(tx, userId, courseId, now, settings, content);
    return { activeCourseId: courseId };
  });
}

export async function startCatalogCourseForStudy(
  store: CourseStore,
  userId: string,
  courseId: string,
  now: Date,
  content: ContentIndex,
) {
  return store.transaction(async (tx) => {
    await tx.lockLearner(userId, 'no_key_update');
    const existing = (await tx.listEnrollments(userId)).find((item) => item.courseId === courseId);
    const course = content.coursesById.get(courseId);
    if (existing?.status === 'completed' && course) {
      const completed = completedTopicIds(
        content,
        await tx.listMastery(userId),
        await tx.listLessonRuns(userId),
      );
      const { topicsDone, topicsTotal } = countCourseTopics(
        content,
        course.units.flatMap((unit) => unit.concepts),
        completed,
      );
      if (topicsTotal > 0 && topicsTotal === topicsDone)
        return { courseId, method: 'beginning' as const, completed: true };
    }
    const result = await enrollFromBeginning(tx, userId, courseId, now);
    await selectForStudy(tx, userId, courseId, now, await tx.getSettings(userId), content);
    return result;
  });
}

export function isPublishedCourse(courseId: string) {
  return courseId.startsWith('published-') && courseId.includes('--');
}

export async function setActiveCourse(
  store: CourseStore,
  { userId, content, now }: { userId: string; content: ContentIndex; now: () => Date },
  courseId: string,
) {
  if (!isPublishedCourse(courseId)) {
    await store.patchSettings(userId, { activeCourseId: courseId });
    return { courseId };
  }
  return store.transaction(async (tx) => {
    await tx.lockLearner(userId, 'no_key_update');
    const enrollment = (await tx.listEnrollments(userId)).find((row) => row.courseId === courseId);
    // Choosing an existing course must not enroll the learner or resume a paused enrollment.
    if (enrollment?.status === 'active')
      await selectForStudy(tx, userId, courseId, now(), await tx.getSettings(userId), content);
    else await tx.patchSettings(userId, { activeCourseId: courseId });
    return { courseId };
  });
}

async function selectForStudy(
  store: CourseStore,
  userId: string,
  courseId: string,
  now: Date,
  settings: Settings | undefined,
  content?: ContentIndex,
) {
  const published = isPublishedCourse(courseId);
  const timeZone = settings?.timeZone ?? 'UTC';
  const current = published
    ? await scheduledStudySession(store, userId)
    : await activeSessionForDate(store, userId, now, timeZone);
  if (
    settings?.activeCourseId === courseId &&
    current?.startedAt &&
    localDateKey(current.startedAt, timeZone) === localDateKey(now, timeZone) &&
    (await studyingCourse(store, userId, courseId, current.id, content))
  )
    return;
  if (!published || current) {
    await store.patchSessions(
      userId,
      { status: 'active', ...(published && current ? { ids: [current.id] } : {}) },
      { status: 'abandoned', endedAt: now },
    );
  }
  const { nextStudyFromSessionId, ...prefs } = settings?.prefs ?? {};
  const from =
    current?.id ?? (prefs.nextStudyCourseId === courseId ? nextStudyFromSessionId : undefined);
  await store.patchSettings(userId, {
    activeCourseId: courseId,
    prefs: {
      ...prefs,
      nextStudyCourseId: courseId,
      ...(published && from ? { nextStudyFromSessionId: from } : {}),
    },
  });
}

// A retry must not interrupt a lesson already running in this course.
async function studyingCourse(
  store: CourseStore,
  userId: string,
  courseId: string,
  sessionId: string,
  content?: ContentIndex,
) {
  const activities = await store.listActivities(userId, {
    sessionIds: [sessionId],
    statuses: ['in_progress'],
  });
  return activities.some(({ kind, reason }) => {
    const { courseId: activityCourseId, topicIds } = reviewActivityReason(reason);
    if (activityCourseId) return activityCourseId === courseId;
    if (
      kind !== 'review' ||
      !Array.isArray(topicIds) ||
      !topicIds.length ||
      !content?.coursesById.has(courseId)
    )
      return false;
    const positions = courseUnitPositions(content, courseId);
    return topicIds.every((topicId) => positions.has(topicId));
  });
}
