import { courseHasEvidence } from '../graph/course-start.js';
import { activeCourseFor } from '../graph/prerequisites.js';
import type { MasteryRecord } from '../memory/types.js';
import type { Enrollment, Settings } from '../store/core-store.js';
import type { LessonStore } from '../store/lesson-store.js';
import type { ContentIndex } from './types.js';

function courseOrder(content: ContentIndex) {
  return content.curriculum?.courses ?? content.courses.map(({ id }) => id);
}

export function selectedStudyCourse(
  studyCourseIds: readonly string[],
  activeCourseId: string | null,
) {
  return activeCourseId && studyCourseIds.includes(activeCourseId)
    ? activeCourseId
    : (studyCourseIds[0] ?? activeCourseId);
}

export function activeStudyCourseIds(content: ContentIndex, enrollments: readonly Enrollment[]) {
  const active = new Set(
    enrollments.filter(({ status }) => status === 'active').map(({ courseId }) => courseId),
  );
  return courseOrder(content).filter((id) => active.has(id));
}

export function studySetBackfill(
  content: ContentIndex,
  enrollments: readonly Enrollment[],
  mastery: readonly Pick<MasteryRecord, 'conceptId' | 'state'>[],
  runs: readonly { conceptId: string }[],
  demo: boolean,
) {
  const started = new Set(enrollments.map(({ courseId }) => courseId));
  for (const course of content.courses) {
    if (
      courseHasEvidence(
        course.units.flatMap(({ concepts }) => concepts),
        mastery,
        runs,
      )
    ) {
      started.add(course.id);
    }
  }
  if (demo && started.size === 0) {
    const firstCourse = activeCourseFor(content);
    if (firstCourse) started.add(firstCourse.id);
  }
  return courseOrder(content).filter((id) => started.has(id));
}

export async function studyCourseIds(
  store: LessonStore,
  learnerId: string,
  content: ContentIndex,
  now: () => Date,
  settings: Settings | undefined,
  loadEnrollments = (_refresh: boolean) => store.listEnrollments(learnerId),
  prepareDemoCourse = false,
) {
  if (!settings) return [];
  let enrollments = await loadEnrollments(false);
  const demo = prepareDemoCourse && settings.prefs.demo === true;
  if (!settings.studySetInitializedAt || (demo && enrollments.length === 0)) {
    const [mastery, runs] = await Promise.all([
      store.listMastery(learnerId),
      store.listLessonRuns(learnerId),
    ]);
    const backfill = studySetBackfill(content, enrollments, mastery, runs, demo);
    if (backfill.length > 0) {
      const startedAt = now();
      await store.writeEnrollments(learnerId, {
        kind: 'insert_missing',
        rows: backfill.map((courseId) => ({
          courseId,
          status: 'active',
          startMethod: 'beginning',
          startedAt,
          completedAt: null,
        })),
      });
      enrollments = await loadEnrollments(true);
    }
    await store.patchSettings(learnerId, { studySetInitializedAt: now() });
  }
  return activeStudyCourseIds(content, enrollments);
}
