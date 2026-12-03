import type { ContentIndex } from '../course/types.js';
import type { MasteryRecord } from '../memory/types.js';
import { activeCourseFor } from './prerequisites.js';

export interface CourseStartStatus {
  courseId: string | null;
  needed: boolean;
  placementRunId: string | null;
}

export function courseHasEvidence(
  conceptIds: readonly string[],
  mastery: readonly Pick<MasteryRecord, 'conceptId' | 'state'>[],
  lessonRuns: readonly { conceptId: string }[],
): boolean {
  const courseConcepts = new Set(conceptIds);
  return (
    lessonRuns.some((run) => courseConcepts.has(run.conceptId)) ||
    mastery.some(
      (record) => courseConcepts.has(record.conceptId) && record.state !== 'not_assessed',
    )
  );
}

export function courseStartStatus(input: {
  courseId: string;
  enrolled: boolean;
  courseConceptIds: readonly string[];
  activePlacementRunId: string | null;
  mastery: readonly Pick<MasteryRecord, 'conceptId' | 'state'>[];
  lessonRuns: readonly { conceptId: string }[];
}): CourseStartStatus {
  return {
    courseId: input.courseId,
    needed:
      input.activePlacementRunId !== null ||
      (!input.enrolled &&
        !courseHasEvidence(input.courseConceptIds, input.mastery, input.lessonRuns)),
    placementRunId: input.activePlacementRunId,
  };
}

export function needsCourseChoice(input: {
  activeCourseId: string | null | undefined;
  studyCourseIds?: readonly string[];
  mastery: readonly Pick<MasteryRecord, 'state'>[];
  lessonRuns: readonly unknown[];
  activePlacementRuns?: readonly unknown[];
}): boolean {
  return (
    (input.activePlacementRuns?.length ?? 0) === 0 &&
    (input.studyCourseIds ? input.studyCourseIds.length === 0 : input.activeCourseId == null) &&
    input.lessonRuns.length === 0 &&
    !input.mastery.some((record) => record.state !== 'not_assessed')
  );
}

export function placementRunIdsByCourse(runs: readonly { id: string; state: unknown }[]) {
  return new Map(
    runs.flatMap((run) => {
      const courseId = (run.state as { courseId?: unknown }).courseId;
      return typeof courseId === 'string' ? [[courseId, run.id] as const] : [];
    }),
  );
}

export function buildCourseStartState(input: {
  content: ContentIndex;
  activeCourseId: string | null | undefined;
  mastery: readonly Pick<MasteryRecord, 'conceptId' | 'state'>[];
  lessonRuns: readonly { conceptId: string }[];
  enrollments: readonly { courseId: string }[];
  placementRuns: readonly { id: string; state: unknown }[];
}) {
  const enrolledCourseIds = new Set(input.enrollments.map((enrollment) => enrollment.courseId));
  const activePlacementByCourse = placementRunIdsByCourse(input.placementRuns);
  const statuses = new Map(
    input.content.courses.map((course) => [
      course.id,
      courseStartStatus({
        courseId: course.id,
        enrolled: enrolledCourseIds.has(course.id),
        courseConceptIds: course.units.flatMap((unit) => unit.concepts),
        activePlacementRunId: activePlacementByCourse.get(course.id) ?? null,
        mastery: input.mastery,
        lessonRuns: input.lessonRuns,
      }),
    ]),
  );
  const activeCourse = activeCourseFor(input.content, input.activeCourseId);
  const startedCourseIds = new Set(
    input.content.courses.flatMap((course) =>
      enrolledCourseIds.has(course.id) ||
      courseHasEvidence(
        course.units.flatMap((unit) => unit.concepts),
        input.mastery,
        input.lessonRuns,
      )
        ? [course.id]
        : [],
    ),
  );

  return {
    courseStart: activeCourse
      ? (statuses.get(activeCourse.id) ?? {
          courseId: activeCourse.id,
          needed: false,
          placementRunId: null,
        })
      : { courseId: null, needed: false, placementRunId: null },
    startedCourseIds,
  };
}
