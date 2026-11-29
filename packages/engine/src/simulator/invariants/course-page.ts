import type { CoursePayload } from '../../api/course.js';
import type { ContentIndex } from '../../course/types.js';
import { masteryKey, prerequisiteMet } from '../../graph/prerequisites.js';
import type { LearnerProgress, ProfileRuntime } from '../runtime-types.js';
import { addViolation } from './audit-support.js';

export function coursePageTopics(page: CoursePayload) {
  return [...page.foundations, ...page.units.flatMap((unit) => unit.topics)];
}

export function hardAncestorClosure(
  conceptIds: readonly string[],
  content: ContentIndex,
  includeRoots: boolean,
): string[] {
  const ancestors = new Set<string>();
  const visited = new Set<string>();
  const visit = (conceptId: string) => {
    if (visited.has(conceptId)) return;
    visited.add(conceptId);
    const concept = content.conceptsById.get(conceptId);
    for (const prerequisite of concept?.prereqs ?? []) {
      if (prerequisite.strength !== 'hard') continue;
      ancestors.add(prerequisite.id);
      visit(prerequisite.id);
    }
  };
  for (const conceptId of conceptIds) {
    if (includeRoots) ancestors.add(conceptId);
    visit(conceptId);
  }
  return [...ancestors];
}

export function isDone(
  conceptId: string,
  progress: Pick<LearnerProgress, 'masteryByKey' | 'lessonRuns'>,
  content: ContentIndex,
): boolean {
  return prerequisiteMet(conceptId, progress.masteryByKey, progress.lessonRuns, content);
}

export function questionWasLearned(
  conceptId: string,
  progress: LearnerProgress,
  content: ContentIndex,
): boolean {
  const run = progress.lessonRuns.find((item) => item.conceptId === conceptId);
  return (
    run?.status === 'completed' ||
    run?.status === 'quiz' ||
    progress.placedOut.has(conceptId) ||
    progress.masteryByKey.get(masteryKey(conceptId, 'concept'))?.inferred === true ||
    isDone(conceptId, progress, content)
  );
}

export function checkLessonReadiness(
  runtime: ProfileRuntime,
  day: number,
  courseId: string | undefined,
  conceptIds: readonly string[],
  progress: LearnerProgress,
  content: ContentIndex,
) {
  for (const conceptId of new Set(conceptIds)) {
    if (!content.conceptsById.has(conceptId)) continue;
    const missing = hardAncestorClosure([conceptId], content, false).filter(
      (ancestorId) => !isDone(ancestorId, progress, content),
    );
    if (missing.length > 0) {
      addViolation(runtime, day, 'P1', conceptId, missing, {
        ...(courseId ? { courseId } : {}),
        conceptId,
      });
    }
  }
}

export function checkProjectReadiness(
  runtime: ProfileRuntime,
  day: number,
  projectId: string,
  courseId: string | undefined,
  progress: Pick<LearnerProgress, 'masteryByKey' | 'lessonRuns'>,
  content: ContentIndex,
) {
  const project = content.projectsById.get(projectId);
  if (!project) return;
  const prerequisites = project.prereqs;
  const missing = hardAncestorClosure(prerequisites, content, true).filter(
    (conceptId) => !isDone(conceptId, progress, content),
  );
  if (missing.length > 0) {
    addViolation(runtime, day, 'P2', projectId, missing, {
      ...(courseId ? { courseId } : {}),
      projectId,
    });
  }
}

export function auditCoursePage(
  runtime: ProfileRuntime,
  day: number,
  courseId: string,
  page: CoursePayload,
  progress: LearnerProgress,
  content: ContentIndex,
) {
  for (const topic of coursePageTopics(page)) {
    const missing = hardAncestorClosure([topic.conceptId], content, false).filter(
      (ancestorId) => !isDone(ancestorId, progress, content),
    );
    if (topic.status === 'not_started' && missing.length > 0) {
      addViolation(runtime, day, 'P3', topic.conceptId, missing, {
        courseId,
        conceptId: topic.conceptId,
        details: 'not_started_without_locked_status',
      });
    }
    if (topic.status === 'locked' && missing.length === 0) {
      addViolation(runtime, day, 'P3', topic.conceptId, [], {
        courseId,
        conceptId: topic.conceptId,
        details: 'locked_without_unmet_hard_ancestor',
      });
    }
  }
  for (const unit of page.units) {
    if (unit.project?.available) {
      offerProject(runtime, day, courseId, unit.project.id);
    }
  }
}

export function offerProject(
  runtime: ProfileRuntime,
  day: number,
  courseId: string,
  projectId: string,
) {
  const key = `${day}|${courseId}|${projectId}`;
  if (runtime.offeredProjectKeys.has(key)) return;
  runtime.offeredProjectKeys.add(key);
  runtime.report.projectsOffered.push({ day, courseId, projectId });
}
