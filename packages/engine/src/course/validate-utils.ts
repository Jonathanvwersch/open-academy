import type { ContentIssue, ContentSourceData } from './types.js';

const STRING_VALUE_METADATA_KEYS = new Set([
  'id',
  'type',
  'role',
  'dimension',
  'category',
  'knowledge_point',
]);

export function addIssue(issues: ContentIssue[], file: string, id: string, message: string) {
  issues.push({ file, id: id || '<file>', message });
}

export function stringValues(
  value: unknown,
  excludedKeys: ReadonlySet<string> = new Set(),
): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap((entry) => stringValues(entry, excludedKeys));
  if (typeof value === 'object' && value !== null) {
    return Object.entries(value)
      .filter(([key]) => !STRING_VALUE_METADATA_KEYS.has(key) && !excludedKeys.has(key))
      .flatMap(([, child]) => stringValues(child, excludedKeys));
  }
  return [];
}

export function valueDomain(concept: { id: string }, data: ContentSourceData): string {
  return data.concepts.find((entry) => entry.value.id === concept.id)?.domain ?? '<unknown>';
}

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
