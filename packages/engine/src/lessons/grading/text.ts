import type { Exercise } from '../../course/exercise-schemas.js';
import { graded, normalizeText } from './shared.js';
import type { GradeResult, TextExercise } from './types.js';

type TextLikeExercise = TextExercise | Extract<Exercise, { type: 'code_read'; accept: string[] }>;

export function gradeText(exercise: TextLikeExercise, answer: unknown): GradeResult {
  if (typeof answer !== 'string') {
    return graded(0, 'Enter a text response.');
  }
  const exact = exercise.exact_match === true;
  const normalize = exact ? (value: string) => value.trim() : normalizeText;
  const candidates = exact ? [answer.trim()] : [answer, answer.replace(/[\s.!。]+$/u, '')];
  if (
    candidates.some((candidate) =>
      exercise.accept.some((accepted) => normalize(accepted) === normalize(candidate)),
    )
  ) {
    return graded(1, 'Correct.');
  }
  if (exercise.regex) {
    try {
      const pattern = new RegExp(exercise.regex, exact ? '' : 'i');
      if (candidates.some((candidate) => pattern.test(candidate))) {
        return graded(1, 'Correct.');
      }
    } catch {
      return graded(0, 'The authored answer pattern is invalid.');
    }
  }
  return graded(0, 'That response does not match an accepted answer.');
}
