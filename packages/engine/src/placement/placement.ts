import { isTemplate } from '../course/templates.js';
import type { ContentIndex, IndexedExercise } from '../course/types.js';
import { topicIsComplete } from '../graph/course-status.js';
import { activeCourseFor, courseFoundationIds } from '../graph/prerequisites.js';
import type { MasteryRecord } from '../memory/types.js';

export const PLACEMENT_MAX_QUESTIONS = 16;

export interface PlacementAnswer {
  conceptId: string;
  exerciseId: string;
  correct: boolean;
  attemptId?: string;
  dontKnow?: boolean;
  /** Recorded from a finished skill diagnostic, so it does not use a placement question. */
  source?: 'skill_diagnostic';
}

export interface PlacementState {
  courseId: string;
  answers: PlacementAnswer[];
  known: string[];
  unknown: string[];
  /** Levels carried in from a skill diagnostic, keyed by topic id. */
  skillLevels?: Record<string, 0 | 1 | 2 | 3 | 4 | 5>;
}

function placementQuestionsAsked(state: PlacementState): number {
  return state.answers.filter((answer) => answer.source !== 'skill_diagnostic').length;
}

export type PlacementMasteryRecord = Pick<MasteryRecord, 'conceptId' | 'dimension' | 'state'>;
export type PlacementLessonRun = {
  conceptId: string;
  status: 'in_progress' | 'needs_retry' | 'quiz' | 'completed';
};

const preferredDifficulties = [2, 3, 1];
const allowedExerciseTypes = new Set(['mc', 'numeric', 'expression']);
const allowedRoles = new Set(['diagnostic', 'check', 'core']);

export function createPlacementState(courseId: string): PlacementState {
  return { courseId, answers: [], known: [], unknown: [] };
}

export function placementConceptIds(
  courseId: string,
  content: ContentIndex,
  mastery: readonly PlacementMasteryRecord[] = [],
  lessonRuns: readonly PlacementLessonRun[] = [],
): string[] {
  const course = activeCourseFor(content, courseId);
  if (!course) return [];

  const conceptIds = [
    ...new Set([
      ...courseFoundationIds(content, course.id),
      ...course.units.flatMap((unit) => unit.concepts),
    ]),
  ];
  const masteryByConcept = new Map<string, PlacementMasteryRecord[]>();
  for (const record of mastery) {
    const records = masteryByConcept.get(record.conceptId) ?? [];
    records.push(record);
    masteryByConcept.set(record.conceptId, records);
  }
  const lessonRunConcepts = new Set(lessonRuns.map((run) => run.conceptId));

  return conceptIds.filter((conceptId) => {
    const concept = content.conceptsById.get(conceptId);
    if (!concept || concept.status === 'stub' || lessonRunConcepts.has(conceptId)) return false;
    return !topicIsComplete(
      undefined,
      concept.dimensions.map(
        (dimension) =>
          masteryByConcept.get(conceptId)?.find((record) => record.dimension === dimension)
            ?.state ?? 'not_assessed',
      ),
    );
  });
}

export function placementProbeExercise(
  conceptId: string,
  content: ContentIndex,
): IndexedExercise | undefined {
  const lesson = content.lessonsByConcept.get(conceptId);
  const pool = content.exercisesByConcept.get(conceptId) ?? [];
  const stepProblems = lesson?.knowledge_points?.flatMap((point) =>
    point.problems.flatMap((id) => content.exercisesById.get(id) ?? []),
  );
  const fallback = stepProblems?.length
    ? stepProblems
    : pool.filter((item) => allowedRoles.has(item.role));
  for (const candidates of [pool.filter((item) => item.role === 'diagnostic'), fallback]) {
    const eligible = candidates.filter(
      (item) =>
        item.role !== 'recall' &&
        !item.lesson_only &&
        !isTemplate(item) &&
        allowedExerciseTypes.has(item.type),
    );
    for (const difficulty of preferredDifficulties) {
      const exercise = eligible.find((item) => item.difficulty === difficulty);
      if (exercise) return exercise;
    }
  }
  return undefined;
}

export function nextPlacementExercise(
  state: PlacementState,
  content: ContentIndex,
  mastery: readonly PlacementMasteryRecord[] = [],
  lessonRuns: readonly PlacementLessonRun[] = [],
): IndexedExercise | undefined {
  if (placementQuestionsAsked(state) >= PLACEMENT_MAX_QUESTIONS) return undefined;
  const determined = new Set([...state.known, ...state.unknown]);
  const answered = new Set(state.answers.map((answer) => answer.conceptId));
  const probeable = placementConceptIds(state.courseId, content, mastery, lessonRuns)
    .filter((conceptId) => !determined.has(conceptId) && !answered.has(conceptId))
    .flatMap((conceptId) => {
      const exercise = placementProbeExercise(conceptId, content);
      return exercise ? [{ conceptId, exercise }] : [];
    });
  const last = state.answers.at(-1);
  if (last?.correct) {
    // Test a separate prerequisite before inferring credit further down its branch.
    const ancestorIds = transitiveHardPrerequisites(
      last.conceptId,
      content,
      new Set(probeable.map((item) => item.conceptId).concat(state.known)),
    );
    for (const id of ancestorIds) {
      const followUp = probeable.find((item) => item.conceptId === id);
      if (followUp) return followUp.exercise;
    }
  }
  return probeable[Math.floor(probeable.length / 2)]?.exercise;
}

export function recordPlacementAnswer(
  state: PlacementState,
  answer: PlacementAnswer,
  content: ContentIndex,
  mastery: readonly PlacementMasteryRecord[] = [],
  lessonRuns: readonly PlacementLessonRun[] = [],
): PlacementState {
  const conceptIds = placementConceptIds(state.courseId, content, mastery, lessonRuns);
  const conceptIdSet = new Set(conceptIds);
  const known = new Set(state.known);
  const unknown = new Set(state.unknown);

  if (answer.correct) {
    known.add(answer.conceptId);
    unknown.delete(answer.conceptId);
    const corroborated = state.answers.some(
      (earlier) =>
        earlier.correct &&
        earlier.exerciseId !== answer.exerciseId &&
        transitiveHardPrerequisites(earlier.conceptId, content, conceptIdSet).includes(
          answer.conceptId,
        ),
    );
    for (const prerequisiteId of corroborated
      ? transitiveHardPrerequisites(answer.conceptId, content, conceptIdSet)
      : []) {
      if (!known.has(prerequisiteId) && !unknown.has(prerequisiteId)) {
        known.add(prerequisiteId);
      }
    }
  } else {
    for (const dependentId of [
      answer.conceptId,
      ...transitiveHardDependents(answer.conceptId, conceptIds, content),
    ]) {
      if (!known.has(dependentId) && !unknown.has(dependentId)) {
        unknown.add(dependentId);
      }
    }
  }

  return {
    ...state,
    answers: [...state.answers, answer],
    known: [...known],
    unknown: [...unknown],
  };
}

export function placementComplete(
  state: PlacementState,
  content: ContentIndex,
  mastery: readonly PlacementMasteryRecord[] = [],
  lessonRuns: readonly PlacementLessonRun[] = [],
): boolean {
  return (
    placementQuestionsAsked(state) >= PLACEMENT_MAX_QUESTIONS ||
    nextPlacementExercise(state, content, mastery, lessonRuns) === undefined
  );
}

function transitiveHardPrerequisites(
  conceptId: string,
  content: ContentIndex,
  conceptIds: ReadonlySet<string>,
): string[] {
  const found: string[] = [];
  const visited = new Set([conceptId]);
  const visit = (currentId: string) => {
    const concept = content.conceptsById.get(currentId);
    for (const prerequisite of concept?.prereqs ?? []) {
      if (prerequisite.strength !== 'hard' || !conceptIds.has(prerequisite.id)) continue;
      if (visited.has(prerequisite.id)) continue;
      visited.add(prerequisite.id);
      found.push(prerequisite.id);
      visit(prerequisite.id);
    }
  };
  visit(conceptId);
  return found;
}

function transitiveHardDependents(
  conceptId: string,
  conceptIds: readonly string[],
  content: ContentIndex,
): string[] {
  const found: string[] = [];
  const visited = new Set([conceptId]);
  const queue = [conceptId];
  while (queue.length > 0) {
    const prerequisiteId = queue.shift();
    if (!prerequisiteId) continue;
    for (const candidateId of conceptIds) {
      if (visited.has(candidateId)) continue;
      const candidate = content.conceptsById.get(candidateId);
      if (
        !candidate?.prereqs.some(
          (prerequisite) => prerequisite.id === prerequisiteId && prerequisite.strength === 'hard',
        )
      ) {
        continue;
      }
      visited.add(candidateId);
      found.push(candidateId);
      queue.push(candidateId);
    }
  }
  return found;
}
