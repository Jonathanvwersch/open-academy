import { choiceIds } from './option-order.js';
import type { IndexedConcept, IndexedExercise, IndexedLesson } from './types.js';

const privateFields = new Set([
  'answer',
  'answer_expr',
  'params',
  'constraints',
  'accept',
  'regex',
  'exact_match',
  'tolerance',
  'solution',
  'hints',
  'correct',
  'category',
  'common_wrong',
  'buggy_line',
  'exemplar',
  'misconceptions',
  'feedback',
]);

function stripPrivateFields(value: unknown, omitWeight = false): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => stripPrivateFields(item, omitWeight));
  }
  if (typeof value !== 'object' || value === null) {
    return value;
  }
  const entries = Object.entries(value).filter(([key]) => {
    return !privateFields.has(key) && !(omitWeight && key === 'weight');
  });
  return Object.fromEntries(
    entries.map(([key, item]) => [key, stripPrivateFields(item, key === 'rubric')]),
  );
}

export function serializedOptionOrder<T>(
  options: readonly T[],
  userId: string,
  exerciseId: string,
): T[] {
  return [...options].sort(
    (left, right) => seededOrder(userId, exerciseId, left) - seededOrder(userId, exerciseId, right),
  );
}

// Resolve aliases before both persistence and grading, using the learner's displayed order.
export function canonicalAnswer(exercise: IndexedExercise, userId: string, answer: unknown) {
  return exercise.type === 'mc'
    ? choiceIds(serializedOptionOrder(exercise.options, userId, exercise.id), exercise.id, answer)
    : answer;
}

export function serializeExercise(exercise: IndexedExercise, userId = ''): Record<string, unknown> {
  const serialized = stripPrivateFields(exercise) as Record<string, unknown>;
  serialized.concept = exercise.concept;
  serialized.hintCount = exercise.hints.length;
  const options = serialized.options;
  if (Array.isArray(options)) {
    serialized.options = serializedOptionOrder(options, userId, exercise.id);
  }
  return serialized;
}

function seededOrder(userId: string, exerciseId: string, option: unknown): number {
  const id =
    typeof option === 'object' && option !== null && 'id' in option
      ? String(option.id)
      : String(option);
  const input = `${userId}:${exerciseId}:${id}`;
  let hash = 2166136261;
  for (const char of input) {
    hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  }
  return hash >>> 0;
}

export function serializeLesson(lesson: IndexedLesson): Record<string, unknown> {
  return stripPrivateFields(lesson) as Record<string, unknown>;
}

export function serializeConcept(concept: IndexedConcept): Record<string, unknown> {
  return stripPrivateFields(concept) as Record<string, unknown>;
}
