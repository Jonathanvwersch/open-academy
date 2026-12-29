import { serializeExercise } from '../course/serialize.js';
import type { ContentIndex } from '../course/types.js';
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
