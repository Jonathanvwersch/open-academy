import { optionText } from '@open-academy/engine/api';
import { reviewDraft } from '../authoring-review.js';
import { DraftError } from './draft-conflicts.js';

export interface PrivateLessonChoice {
  id: string;
  label: string;
  text: string;
}

export function privateLessonChoices(options: readonly string[]): PrivateLessonChoice[] {
  return options.map((text, index) => ({
    id: String.fromCharCode(97 + index),
    label: String.fromCharCode(65 + index),
    text: optionText(text),
  }));
}

export function resolvePrivateLessonOption(
  options: readonly string[],
  option: number | string,
): { index: number } | { error: string } {
  const choices = privateLessonChoices(options);
  if (typeof option === 'number') {
    if (Number.isInteger(option) && option >= 0 && option < options.length)
      return { index: option };
    return { error: rejection(choices) };
  }
  const token = option.trim();
  const byLetter = choices.find(
    (choice) => choice.id === token || choice.label.toLowerCase() === token.toLowerCase(),
  );
  if (byLetter) return { index: choices.indexOf(byLetter) };
  const byText = choices.filter((choice) => choice.text === token);
  if (byText.length > 1) return { error: rejection(choices) };
  if (byText.length === 1) {
    const match = byText[0];
    if (match) return { index: choices.indexOf(match) };
  }
  if (/^[1-9]$/.test(token) && Number(token) <= options.length) return { index: Number(token) - 1 };
  return { error: rejection(choices) };
}

function rejection(choices: readonly PrivateLessonChoice[]): string {
  const ids = choices.map((choice) => choice.id).join(', ');
  const letters = choices.map((choice) => choice.label).join(', ');
  const last = Math.max(0, choices.length - 1);
  return `Choose an option by its id (${ids}), its display letter (${letters}), or its 0-based index (0-${last}).`;
}

type PrivateQuestion = { options: string[]; correctIndex: number };

export function gradePrivateAnswer(question: PrivateQuestion, token: string | number) {
  const answer = resolvePrivateLessonOption(question.options, token);
  if ('error' in answer) throw new DraftError(answer.error);
  return answer.index === question.correctIndex;
}

export function checkPrivateAnswers(questions: PrivateQuestion[]) {
  const issues: string[] = [];
  for (const [index, question] of questions.entries()) {
    const choices = privateLessonChoices(question.options);
    const seen = new Set<string>();
    for (const [position, choice] of choices.entries()) {
      const text = choice.text.normalize('NFC').trim();
      if (seen.has(text))
        issues.push(
          `Check lesson.questions.${index}.options.${position}. Give each option distinct text after removing labels.`,
        );
      seen.add(text);
      for (const token of [choice.id, choice.label, position]) {
        if (gradePrivateAnswer(question, token) !== (position === question.correctIndex))
          issues.push(
            `Check lesson.questions.${index}.correctIndex. Make sure only the correct option grades as correct.`,
          );
      }
    }
  }
  if (issues.length) throw new DraftError(`${[...new Set(issues)].join(' ')} ${reviewDraft}`);
}
