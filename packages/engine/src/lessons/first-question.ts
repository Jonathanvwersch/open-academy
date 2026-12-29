import { serializeExercise } from '../course/serialize.js';
import type { ContentIndex } from '../course/types.js';
import type { LessonStore } from '../store/lesson-store.js';
import { selectNextProblem } from './lesson-runner.js';

// A preview has no persisted seed. Only offer a question the runner can reproduce.
export function firstLessonQuestion(index: ContentIndex, conceptId: string, userId?: string) {
  const point = index.lessonsByConcept.get(conceptId)?.knowledge_points?.[0];
  if (!point) return;
  const pick = selectNextProblem(point, index.exercisesById, [], 0);
  if (!pick || pick.seed !== null) return;
  const exercise = index.exercisesById.get(pick.exerciseId);
  if (exercise) return { ...serializeExercise(exercise, userId), id: exercise.id };
}

// The normal lesson read can repair a run. Inspect only persisted rows for a preview.
export async function canStartLesson(
  store: LessonStore,
  userId: string,
  index: ContentIndex,
  conceptId: string,
  exerciseId: string,
) {
  if (firstLessonQuestion(index, conceptId, userId)?.id !== exerciseId) return false;
  const run = await store.getLessonRun(userId, { conceptId });
  if (!run) return true;
  if (run.status !== 'in_progress' || run.haltedAt || run.attempt !== 1) return false;
  const problems = await store.listLessonProblems(userId, run.id);
  const first = problems[0];
  return (
    problems.length === 1 &&
    first?.answeredAt === null &&
    !first.mcpSubmissionHeld &&
    !first.practiceOnly &&
    first.seed === null &&
    first.exerciseId === exerciseId &&
    first.knowledgePointId === index.lessonsByConcept.get(conceptId)?.knowledge_points?.[0]?.id
  );
}
