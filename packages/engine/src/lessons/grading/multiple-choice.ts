import type { Exercise } from '../../course/exercise-schemas.js';
import { screenChoices } from '../../course/option-order.js';
import { graded, invalid } from './shared.js';
import type { GradeResult } from './types.js';

type MultipleChoiceExercise = Extract<Exercise, { type: 'mc' }>;

export const MULTIPLE_CHOICE_FALLBACK_FEEDBACK = 'Review the options and try again.';

export function gradeMultipleChoice(
  exercise: MultipleChoiceExercise,
  answer: unknown,
): GradeResult {
  const problem = multipleChoiceSelectionError(exercise, answer);
  if (problem) return invalid(problem);
  const selectedIds = selectedOptionIds(answer);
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

function multipleChoiceSelectionError(
  exercise: MultipleChoiceExercise,
  answer: unknown,
): string | null {
  const shown = screenChoices(exercise.options, exercise.id);
  const ids = new Set(shown.map((option) => option.id));
  const selections = Array.isArray(answer) ? answer : [answer];
  if (
    selections.length > 0 &&
    selections.every((selection) => typeof selection === 'string' && ids.has(selection.trim()))
  ) {
    return null;
  }
  const hints = selections.flatMap((selection) => {
    if (typeof selection !== 'string') return [];
    const token = selection.trim();
    const match = shown.find(
      (option) => option.label === token || option.label.toLowerCase() === token.toLowerCase(),
    );
    return match && match.id !== token
      ? [`${token} is the display label for option id ${match.id}.`]
      : [];
  });
  const valid = shown.map((option) => option.id).join(', ');
  const lead = hints.length > 0 ? hints.join(' ') : 'That is not an option id.';
  return `${lead} Pass each option's id, never its display label. Valid option ids: ${valid}.`;
}

function selectedOptionIds(answer: unknown): string[] {
  const selections = Array.isArray(answer) ? answer : [answer];
  return [
    ...new Set(
      selections.flatMap((entry) =>
        typeof entry === 'string' && entry.trim() ? [entry.trim()] : [],
      ),
    ),
  ].sort();
}
