import type { ContentIndex, IndexedConcept, IndexedExercise } from '../course/types.js';
import { SCHEDULER_CONFIG } from './config.js';
import type { SchedulerCourseContext } from './course-context.js';
import { noTerms } from './course-context.js';
import { adjustedMinutesForLearnerPace } from './minute-budget.js';
import type {
  ActivityKind,
  ActivityReason,
  Candidate,
  PlannedActivity,
  PriorityTerms,
  SchedulerState,
} from './types.js';

export function makeCandidate(
  state: SchedulerState,
  content: ContentIndex,
  concept: IndexedConcept,
  kind: ActivityKind,
  exercises: IndexedExercise[],
  courseContext: SchedulerCourseContext,
  project?: { id: string; prereqs: string[] },
  newConcept = false,
  gap = 0,
  summary?: string,
): Candidate {
  const baseMinutes =
    kind === 'learn'
      ? concept.est_minutes
      : exercises.length > 0
        ? exercises.reduce((sum, exercise) => sum + exercise.est_minutes, 0)
        : concept.est_minutes;
  const adjustedMinutes = adjustedMinutesForLearnerPace(baseMinutes, state.actualEstimateRatio);
  const terms = noTerms();
  terms.goal = concept.goal_weight;
  const unitPosition = courseContext.unitPositions.get(concept.id);
  terms.week_fit =
    unitPosition === undefined
      ? 0
      : unitPosition === courseContext.currentUnit
        ? 3
        : unitPosition === courseContext.currentUnit + 1
          ? 1
          : unitPosition > courseContext.currentUnit + 1
            ? -2 * (unitPosition - courseContext.currentUnit)
            : 0;
  terms.project = project?.prereqs.includes(concept.id) ? 3 : 0;
  terms.unlock = Math.log2(1 + goalWeightedUnlocks(concept.id, content));
  terms.gap = gap;
  terms.cost = -adjustedMinutes / 10;
  const reason: ActivityReason = {
    courseId: courseContext.course.id,
    terms,
    summary: summary ?? candidateSummary(kind, concept, terms, courseContext, project, content),
  };
  const activity: PlannedActivity = {
    kind,
    conceptId: concept.id,
    exerciseIds: exercises.map((exercise) => exercise.id),
    plannedMinutes: adjustedMinutes,
    reason,
  };
  return {
    activity,
    adjustedMinutes,
    newConcept,
    courseId: courseContext.course.id,
    score: scoreTerms(terms, adjustedMinutes),
  };
}

function candidateSummary(
  kind: ActivityKind,
  concept: IndexedConcept,
  terms: PriorityTerms,
  courseContext: SchedulerCourseContext,
  project: { id: string; prereqs: string[] } | undefined,
  content: ContentIndex,
): string {
  const parts: string[] = [];
  if (
    terms.week_fit > 0 &&
    courseContext.unitPositions.get(concept.id) === courseContext.currentUnit
  ) {
    parts.push(`${courseContext.unitTitle} focus`);
  }
  if (terms.unlock > 0) {
    const unlocked = goalWeightedUnlockTitles(concept.id, content);
    if (unlocked.length) parts.push(`unlocks ${unlocked.join(', ')}`);
  }
  if (terms.project > 0 && project) {
    const projectTitle = content.projectsById.get(project.id)?.title ?? project.id;
    parts.push(`needed for the optional project (${projectTitle})`);
  }
  if (terms.goal > 0 && parts.length === 0) parts.push('supports your learning goal');
  if (terms.gap > 0) parts.push('addresses a learning gap');
  return parts.length
    ? parts.join(' · ')
    : `${kind === 'learn' ? 'Learn' : 'Practice'} ${concept.title}.`;
}

export function chooseExercise(
  state: SchedulerState,
  content: ContentIndex,
  concept: IndexedConcept,
  dimension: string | undefined,
  recent: Set<string>,
  {
    roles,
    eligible,
    strict,
  }: {
    roles: readonly string[];
    eligible: (exercise: IndexedExercise) => boolean;
    strict: boolean;
  },
): IndexedExercise | undefined {
  const used = new Set(state.usedExerciseIds ?? []);
  const pool = (content.exercisesByConcept.get(concept.id) ?? []).filter(
    (exercise) =>
      (!dimension || exercise.dimension === dimension) &&
      !used.has(exercise.id) &&
      eligible(exercise),
  );
  const lastSeen = (id: string) => state.exerciseLastSeen.get(id) ?? Number.MIN_SAFE_INTEGER;
  return pool.sort((left, right) => {
    const roleOrder = roles.indexOf(left.role) - roles.indexOf(right.role);
    return (
      Number(recent.has(left.id)) - Number(recent.has(right.id)) ||
      (strict ? roleOrder : 0) ||
      lastSeen(left.id) - lastSeen(right.id) ||
      roleOrder ||
      (left.id === right.id ? 0 : left.id < right.id ? -1 : 1)
    );
  })[0];
}

export function staticReason(summary: string): ActivityReason {
  return { terms: noTerms(), summary };
}

export function usesSelectedExercise(candidate: Candidate, selected: Candidate[]): boolean {
  const used = new Set(selected.flatMap((entry) => entry.activity.exerciseIds));
  return candidate.activity.exerciseIds.some((exerciseId) => used.has(exerciseId));
}

export function scoreTerms(terms: PriorityTerms, minutes: number): number {
  const weighted = Object.entries(terms).reduce(
    (total, [key, value]) => total + value * SCHEDULER_CONFIG.weights[key as keyof PriorityTerms],
    0,
  );
  return weighted / Math.sqrt(Math.max(1, minutes));
}

function goalWeightedUnlockTitles(conceptId: string, content: ContentIndex): string[] {
  const unlocked = new Set<string>();
  const frontier = [conceptId];
  while (frontier.length > 0) {
    const current = frontier.shift();
    if (!current) continue;
    for (const concept of content.concepts) {
      if (
        concept.prereqs.some(
          (prerequisite) => prerequisite.strength === 'hard' && prerequisite.id === current,
        ) &&
        !unlocked.has(concept.id)
      ) {
        unlocked.add(concept.id);
        frontier.push(concept.id);
      }
    }
  }
  return [...unlocked]
    .map((id) => content.conceptsById.get(id))
    .filter((concept): concept is IndexedConcept => Boolean(concept?.goal_weight))
    .sort((left, right) => right.goal_weight - left.goal_weight)
    .slice(0, 2)
    .map((concept) => concept.title);
}

function goalWeightedUnlocks(conceptId: string, content: ContentIndex): number {
  const unlocked = new Set<string>();
  const frontier = [conceptId];
  while (frontier.length > 0) {
    const current = frontier.shift();
    if (!current) {
      continue;
    }
    for (const concept of content.concepts) {
      if (
        concept.status !== 'stub' &&
        concept.prereqs.some(
          (prerequisite) => prerequisite.strength === 'hard' && prerequisite.id === current,
        )
      ) {
        if (!unlocked.has(concept.id)) {
          unlocked.add(concept.id);
          frontier.push(concept.id);
        }
      }
    }
  }
  return [...unlocked].filter((id) => (content.conceptsById.get(id)?.goal_weight ?? 0) > 0).length;
}

export function recentlySeenExerciseIds(state: SchedulerState, now: Date): Set<string> {
  const cutoff = now.getTime() - SCHEDULER_CONFIG.repeatWindowDays * 86_400_000;
  return new Set(
    [...state.exerciseLastSeen].filter(([, lastAt]) => lastAt > cutoff).map(([id]) => id),
  );
}
