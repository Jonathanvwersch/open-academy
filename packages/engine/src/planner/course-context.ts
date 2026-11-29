import { orderCourseIdsBySubject } from '../course/course-order.js';
import { subjectForCourse } from '../course/index.js';
import type { ContentIndex, IndexedConcept, IndexedCourse } from '../course/types.js';
import {
  activeCourseFor,
  courseConceptIds,
  courseFoundationIds,
  courseUnitPositions,
  masteryKey,
  prerequisiteMet,
} from '../graph/prerequisites.js';
import type { PriorityTerms, SchedulerState } from './types.js';

export const RETRY_OVERDUE_DAYS = 2;
export const REVIEW_ROLES = ['review', 'core', 'practice', 'transfer', 'basics'] as const;
export const INDEPENDENT_REVIEW_ROLES = [
  'transfer',
  'review',
  'core',
  'practice',
  'basics',
] as const;

export interface SchedulerCourseContext {
  course: IndexedCourse;
  currentUnit: number;
  unitTitle: string;
  unitPositions: Map<string, number>;
  newConceptIds: Set<string>;
}

export type SchedulerCourseContextState = Pick<
  SchedulerState,
  'activeCourseId' | 'studyCourseIds' | 'focusSubjectId' | 'mastery' | 'lessonRuns'
>;

export const noTerms = (): PriorityTerms => ({
  goal: 0,
  week_fit: 0,
  project: 0,
  unlock: 0,
  gap: 0,
  review: 0,
  cost: 0,
});

export function hasKnowledgePointLessonContent(conceptId: string, content: ContentIndex): boolean {
  return (content.lessonsByConcept.get(conceptId)?.knowledge_points?.length ?? 0) > 0;
}

export function hasCoreExercise(
  conceptId: string,
  dimension: IndexedConcept['dimensions'][number],
  content: ContentIndex,
): boolean {
  return (content.exercisesByConcept.get(conceptId) ?? []).some(
    (exercise) =>
      exercise.dimension === dimension && (exercise.role === 'core' || exercise.role === 'check'),
  );
}

export function lessonRetryEligible(state: SchedulerState, conceptId: string, now: Date): boolean {
  const run = state.lessonRuns?.find((candidate) => candidate.conceptId === conceptId);
  if (run?.status !== 'needs_retry' || !run.retryAfter) return false;
  const retryAfter = typeof run.retryAfter === 'string' ? new Date(run.retryAfter) : run.retryAfter;
  return (
    retryAfter <= now &&
    !(state.remediationFlags ?? []).some(
      (flag) =>
        flag.conceptId === conceptId && (flag.status === undefined || flag.status === 'open'),
    )
  );
}

export function lessonRetryOverdue(state: SchedulerState, conceptId: string, now: Date): boolean {
  const run = state.lessonRuns?.find((candidate) => candidate.conceptId === conceptId);
  if (!run?.retryAfter || !lessonRetryEligible(state, conceptId, now)) return false;
  const retryAfter = typeof run.retryAfter === 'string' ? new Date(run.retryAfter) : run.retryAfter;
  return now.getTime() - retryAfter.getTime() >= RETRY_OVERDUE_DAYS * 24 * 60 * 60 * 1_000;
}

export function isLearnableConcept(concept: IndexedConcept, content: ContentIndex): boolean {
  return (
    concept.status !== 'stub' &&
    (hasKnowledgePointLessonContent(concept.id, content) ||
      concept.dimensions.some((dimension) => hasCoreExercise(concept.id, dimension, content)))
  );
}

export function currentLearnerUnit(
  state: Pick<SchedulerState, 'activeCourseId' | 'mastery' | 'lessonRuns'>,
  content: ContentIndex,
): number {
  const course = activeCourseFor(content, state.activeCourseId);
  const units = course?.units;
  if (!units?.length) return 1;
  const masteryByKey = new Map(
    state.mastery.map((record) => [masteryKey(record.conceptId, record.dimension), record]),
  );
  const lessonRuns = state.lessonRuns ?? [];
  for (let unitIndex = 0; unitIndex < units.length; unitIndex += 1) {
    for (const conceptId of units[unitIndex]?.concepts ?? []) {
      const concept = content.conceptsById.get(conceptId);
      if (
        concept &&
        isLearnableConcept(concept, content) &&
        !prerequisiteMet(conceptId, masteryByKey, lessonRuns, content)
      ) {
        return unitIndex + 1;
      }
    }
  }
  for (let unitIndex = 0; unitIndex < units.length; unitIndex += 1) {
    for (const conceptId of units[unitIndex]?.concepts ?? []) {
      if (
        content.conceptsById.get(conceptId)?.status !== 'stub' &&
        !prerequisiteMet(conceptId, masteryByKey, lessonRuns, content)
      ) {
        return unitIndex + 1;
      }
    }
  }
  return units.length;
}

export function schedulerCourseContexts(
  state: SchedulerCourseContextState,
  content: ContentIndex,
): SchedulerCourseContext[] {
  const focusSubjectId = effectiveFocusSubjectId(
    { focusSubjectId: state.focusSubjectId },
    state.studyCourseIds,
    content,
  );
  return orderCourseIdsBySubject(content, state.studyCourseIds)
    .filter(
      (courseId) => !focusSubjectId || subjectForCourse(content, courseId).id === focusSubjectId,
    )
    .flatMap((courseId) => {
      const context = schedulerCourseContextFor(state, content, courseId);
      return context ? [context] : [];
    });
}

export function schedulerRecentLearnMinutesBySubject(
  state: SchedulerCourseContextState & Pick<SchedulerState, 'recentLearnMinutesByConcept'>,
  content: ContentIndex,
): Record<string, number> {
  const coursesBySubject = groupSchedulerCoursesBySubject(
    schedulerCourseContexts(state, content),
    content,
  );
  return Object.fromEntries(recentLearnMinutesForSubjects(state, coursesBySubject));
}

export function groupSchedulerCoursesBySubject(
  courseContexts: readonly SchedulerCourseContext[],
  content: ContentIndex,
): Map<string, SchedulerCourseContext[]> {
  const coursesBySubject = new Map<string, SchedulerCourseContext[]>();
  for (const course of courseContexts) {
    const subjectId = subjectForCourse(content, course.course.id).id;
    const group = coursesBySubject.get(subjectId) ?? [];
    group.push(course);
    coursesBySubject.set(subjectId, group);
  }
  return coursesBySubject;
}

export function recentLearnMinutesForSubjects(
  state: Pick<SchedulerState, 'recentLearnMinutesByConcept'>,
  coursesBySubject: ReadonlyMap<string, SchedulerCourseContext[]>,
): Map<string, number> {
  const subjectRecentMinutes = new Map<string, number>();
  for (const [subjectId, courses] of coursesBySubject) {
    const conceptIds = new Set(courses.flatMap((course) => [...course.newConceptIds]));
    subjectRecentMinutes.set(
      subjectId,
      [...conceptIds].reduce(
        (sum, conceptId) => sum + (state.recentLearnMinutesByConcept[conceptId] ?? 0),
        0,
      ),
    );
  }
  return subjectRecentMinutes;
}

export function effectiveFocusSubjectId(
  prefs: { focusSubjectId?: unknown } | null | undefined,
  activeCourseIds: readonly string[],
  content: ContentIndex,
): string | null {
  const focus = prefs?.focusSubjectId;
  if (
    typeof focus !== 'string' ||
    !content.curriculum?.subjects?.some((subject) => subject.id === focus)
  ) {
    return null;
  }
  const activeSubjectIds = new Set(
    activeCourseIds
      .filter((courseId) => content.coursesById.has(courseId))
      .map((courseId) => subjectForCourse(content, courseId).id),
  );
  return activeSubjectIds.size > 1 && activeSubjectIds.has(focus) ? focus : null;
}

export function schedulerCourseContextFor(
  state: SchedulerCourseContextState,
  content: ContentIndex,
  courseId: string,
): SchedulerCourseContext | undefined {
  const course = content.coursesById.get(courseId);
  if (!course) return undefined;
  const currentUnit = currentLearnerUnit({ ...state, activeCourseId: courseId }, content);
  return {
    course,
    currentUnit,
    unitTitle: course.units[currentUnit - 1]?.title ?? `Unit ${currentUnit}`,
    unitPositions: courseUnitPositions(content, courseId),
    newConceptIds: new Set([
      ...courseConceptIds(course),
      ...courseFoundationIds(content, courseId),
    ]),
  };
}

export function fallbackCourseContext(
  state: SchedulerCourseContextState,
  content: ContentIndex,
  courseId?: string,
): SchedulerCourseContext | undefined {
  const fallbackId =
    courseId ??
    state.studyCourseIds[0] ??
    state.activeCourseId ??
    content.curriculum?.default_course ??
    content.courses[0]?.id;
  return fallbackId ? schedulerCourseContextFor(state, content, fallbackId) : undefined;
}
