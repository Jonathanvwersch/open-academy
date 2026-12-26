import type { Exercise } from '../../course/exercise-schemas.js';
import { choiceIds } from '../../course/option-order.js';
import { graded, invalid } from './shared.js';
import type { GradeResult } from './types.js';

type MultipleChoiceExercise = Extract<Exercise, { type: 'mc' }>;

export const MULTIPLE_CHOICE_FALLBACK_FEEDBACK = 'Review the options and try again.';

export function gradeMultipleChoice(
  exercise: MultipleChoiceExercise,
  answer: unknown,
): GradeResult {
  const normalized = choiceIds(exercise.options, exercise.id, answer);
  const selections = Array.isArray(normalized) ? normalized : [normalized];
  if (
    !selections.length ||
    selections.some((value) => !exercise.options.some((option) => option.id === value))
  ) {
    return invalid('Choose a listed option by letter or option ID.');
  }
  const selectedIds = [...new Set<string>(selections)].sort();
  const correctIds = exercise.options
    .filter((option) => option.correct)
    .map((option) => option.id)
    .sort();
  const isCorrect =
    selectedIds.length === correctIds.length &&
    selectedIds.every((optionId, index) => optionId === correctIds[index]);
  if (isCorrect) {
    const feedback = selectedIds
      .map((optionId) => exercise.options.find((option) => option.id === optionId)?.feedback)
      .filter((entry): entry is string => Boolean(entry));
    return graded(1, feedback.join(' ') || 'Correct.');
  }
  const selectedWrong = selectedIds
    .map((optionId) => exercise.options.find((option) => option.id === optionId))
    .filter((option) => option && !option.correct);
  const feedback = selectedWrong
    .map((option) => option?.feedback)
    .filter((entry): entry is string => Boolean(entry));
  if (exercise.multi) {
    const missedCount = correctIds.filter((id) => !selectedIds.includes(id)).length;
    if (missedCount > 0) {
      feedback.push(`You missed ${missedCount} correct option${missedCount === 1 ? '' : 's'}.`);
    }
  }
  return graded(0, feedback.join(' ') || MULTIPLE_CHOICE_FALLBACK_FEEDBACK, {
    mistake_category: selectedWrong[0]?.category,
  });
}
