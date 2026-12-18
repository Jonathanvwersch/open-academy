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

const letterOptionId = /^[a-z]$/;

/** Screen order plus a label that does not collide with a single-letter option id. */
export function screenChoices<T extends { id: string }>(
  options: readonly T[],
  exerciseId: string,
): Array<T & { label: string }> {
  const ordered = onScreenOptions(options, exerciseId);
  const numericLabels = ordered.some((option) => letterOptionId.test(option.id));
  return ordered.map((option, index) => ({
    ...option,
    label: numericLabels ? String(index + 1) : String.fromCharCode(65 + index),
  }));
}
