import type { CourseStore } from '../store/course-store.js';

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
) {
  return store.transaction(async (tx) => {
    // Serialize the switch with session creation and resume for this learner.
    await tx.lockLearner(userId, 'no_key_update');
    const settings = await tx.getSettings(userId);
    const existing = (await tx.listEnrollments(userId)).find((item) => item.courseId === courseId);
    if (!existing || (makeActive && existing.status === 'paused'))
      await enrollFromBeginning(tx, userId, courseId, now);
    if (!makeActive) return { activeCourseId: settings?.activeCourseId ?? null };

    if (settings?.activeCourseId === courseId && (await studyingCourse(tx, userId, courseId)))
      return { activeCourseId: courseId };

    await tx.patchSessions(userId, { status: 'active' }, { status: 'abandoned', endedAt: now });
    await tx.patchSettings(userId, {
      activeCourseId: courseId,
      prefs: { ...settings?.prefs, nextStudyCourseId: courseId },
    });
    return { activeCourseId: courseId };
  });
}

// A retry must not interrupt a lesson already running in this course.
async function studyingCourse(store: CourseStore, userId: string, courseId: string) {
  const [current] = await store.listSessions(userId, { status: 'active', limit: 1 });
  if (!current) return false;
  const activities = await store.listActivities(userId, {
    sessionIds: [current.id],
    statuses: ['in_progress'],
  });
  return activities.some(
    ({ reason }) => (reason as { courseId?: string } | null)?.courseId === courseId,
  );
}
