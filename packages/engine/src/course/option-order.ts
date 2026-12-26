import { seededRandom } from '../seeded-random.js';

function hashSeed(seed: string): number {
  let hash = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(seed)) {
    hash = Math.imul(hash ^ byte, 0x01000193);
  }
  return hash >>> 0;
}

export function seededOrder<T>(items: readonly T[], seed: string): T[] {
  const result = [...items];
  const random = seededRandom(hashSeed(seed));
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    const current = result[index] as T;
    result[index] = result[swapIndex] as T;
    result[swapIndex] = current;
  }
  return result;
}

export function onScreenOptions<T>(options: readonly T[], exerciseId: string): T[] {
  return seededOrder(options, exerciseId);
}

export function optionText(text: string) {
  return text.replace(/^\s*(?:(?:\(?[A-D1-4][.)]|[A-D1-4] ·)\s+)+(?=\S)/i, '');
}

export function screenChoices<T extends { id: string }>(
  options: readonly T[],
  exerciseId: string,
): Array<T & { label: string }> {
  return onScreenOptions(options, exerciseId).map((option, index) => ({
    ...option,
    label: String.fromCharCode(65 + index),
    ...('text' in option && typeof option.text === 'string'
      ? { text: optionText(option.text) }
      : {}),
  }));
}

export function choiceIds(
  options: readonly { id: string; text: string }[],
  exerciseId: string,
  answer: unknown,
) {
  const shown = screenChoices(options, exerciseId);
  function resolve(value: unknown) {
    if (typeof value !== 'string' && typeof value !== 'number') return value;
    const token = String(value).trim();
    // Exact IDs from clients take precedence over ambiguous lowercase aliases.
    if (typeof value === 'string' && shown.some((option) => option.id === token)) return token;
    if (typeof value === 'string' && /^\d+$/.test(token)) {
      const matches = shown.filter((option) => option.text === token);
      if (matches.length > 1) return undefined;
      if (matches[0]) return matches[0].id;
    }
    return (
      shown.find(
        (option, index) => option.label === token.toUpperCase() || String(index + 1) === token,
      )?.id ?? value
    );
  }
  return Array.isArray(answer) ? answer.map(resolve) : resolve(answer);
}
