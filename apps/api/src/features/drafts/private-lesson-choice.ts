import { optionText } from '@open-academy/engine/api';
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
