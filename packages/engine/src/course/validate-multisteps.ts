import { isTemplate } from './templates.js';
import type { ContentIssue, ContentSourceData } from './types.js';
import { validateExerciseRules } from './validate-exercises.js';
import { addIssue, type ConceptEntry, validateContentText } from './validate-utils.js';

export function validateMultisteps(
  data: ContentSourceData,
  issues: ContentIssue[],
  concepts: Map<string, ConceptEntry>,
  exercises: ReadonlyMap<string, unknown>,
) {
  if (!data.multisteps?.length) return;
  const partIds = new Set<string>();
  const seenMultisteps = new Set<string>();
  const coursesById = new Map(data.courses.map(({ value }) => [value.id, value]));
  for (const { value, file } of data.multisteps) {
    if (seenMultisteps.has(value.id)) {
      addIssue(issues, file, value.id, 'duplicate multistep id');
    }
    seenMultisteps.add(value.id);
    const course = coursesById.get(value.course);
    if (!course) addIssue(issues, file, value.id, `unknown course "${value.course}"`);
    const outlineConcepts = new Set(course?.units.flatMap((unit) => unit.concepts) ?? []);
    const partConcepts = new Set<string>();
    for (const { concept: conceptId, exercise } of value.parts) {
      partConcepts.add(conceptId);
      const concept = concepts.get(conceptId);
      if (!concept) {
        addIssue(issues, file, exercise.id, `unknown concept "${conceptId}"`);
      } else if (course && !outlineConcepts.has(conceptId)) {
        addIssue(
          issues,
          file,
          exercise.id,
          `concept "${conceptId}" is not in course outline "${value.course}"`,
        );
      }
      if (concept && !concept.value.dimensions.includes(exercise.dimension)) {
        addIssue(
          issues,
          file,
          exercise.id,
          `dimension "${exercise.dimension}" is not supported by concept "${conceptId}"`,
        );
      }
      if (exercises.has(exercise.id) || partIds.has(exercise.id)) {
        addIssue(issues, file, exercise.id, 'duplicate exercise id');
      }
      partIds.add(exercise.id);
      validateExerciseRules(exercise, file, issues, { sharedContext: value.context });
      if (isTemplate(exercise)) {
        addIssue(issues, file, exercise.id, 'multistep part exercise must not be a template');
      }
      if (exercise.type === 'explain') {
        addIssue(issues, file, exercise.id, 'multistep part exercise must not be type explain');
      }
    }
    if (partConcepts.size < 2) {
      addIssue(issues, file, value.id, 'multistep must have at least 2 distinct concepts');
    }
    for (const text of [value.title, value.context]) {
      validateContentText(text, file, value.id, issues);
    }
  }
}
