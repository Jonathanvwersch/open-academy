import { instantiateExercise, isTemplate } from '../course/templates.js';
import type { IndexedExercise } from '../course/types.js';

export function resolveLessonExercise(
  exercise: IndexedExercise,
  seed: number | null,
): IndexedExercise | undefined {
  if (!isTemplate(exercise)) return exercise;
  if (seed === null) return undefined;
  return {
    ...instantiateExercise(exercise, seed).exercise,
    concept: exercise.concept,
    contentVersion: exercise.contentVersion,
  } as IndexedExercise;
}
