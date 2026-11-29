import { isReviewPoolExercise, MIN_REVIEW_POOL } from './review-pool.js';
import type { ContentIssue, ContentSourceData } from './types.js';
import { hardAncestors } from './validate-notation.js';
import {
  addIssue,
  type ConceptEntry,
  type LessonEntry,
  type ProjectEntry,
  valueDomain,
} from './validate-utils.js';

export function validateConcepts(
  data: ContentSourceData,
  issues: ContentIssue[],
  concepts: Map<string, ConceptEntry>,
  projects: Map<string, ProjectEntry>,
  domains: Set<string>,
) {
  const seenConcepts = new Set<string>();
  for (const { value, file } of data.concepts) {
    if (seenConcepts.has(value.id)) {
      addIssue(issues, file, value.id, 'duplicate concept id');
    }
    seenConcepts.add(value.id);
    if (domains.size > 0 && !domains.has(valueDomain(value, data))) {
      addIssue(issues, file, value.id, `unknown domain "${valueDomain(value, data)}"`);
    }
  }

  for (const { value, domain, file } of data.concepts) {
    for (const prerequisite of value.prereqs) {
      if (!concepts.has(prerequisite.id)) {
        addIssue(
          issues,
          data.concepts.find((entry) => entry.value.id === value.id)?.file ?? 'concepts',
          value.id,
          `missing prerequisite "${prerequisite.id}"`,
        );
      }
    }
    for (const confusedId of value.confused_with ?? []) {
      if (confusedId === value.id) {
        addIssue(issues, file, value.id, 'concept cannot be confused with itself');
      } else if (!concepts.has(confusedId)) {
        addIssue(issues, file, value.id, `unknown confused-with concept "${confusedId}"`);
      }
    }
    for (const relatedId of value.related) {
      if (!concepts.has(relatedId)) {
        addIssue(
          issues,
          data.concepts.find((entry) => entry.value.id === value.id)?.file ?? 'concepts',
          value.id,
          `unknown related concept "${relatedId}"`,
        );
      }
    }
    for (const projectId of value.projects) {
      if (!projects.has(projectId)) {
        addIssue(
          issues,
          data.concepts.find((entry) => entry.value.id === value.id)?.file ?? 'concepts',
          value.id,
          `unknown project "${projectId}"`,
        );
      }
    }
    if (domains.size > 0 && !domains.has(domain)) {
      addIssue(
        issues,
        data.concepts.find((entry) => entry.value.id === value.id)?.file ?? 'concepts',
        value.id,
        `domain "${domain}" is missing from the curriculum`,
      );
    }
  }
}

export function validateConceptCompleteness(
  data: ContentSourceData,
  issues: ContentIssue[],
  lessonsByConcept: Map<string, LessonEntry>,
) {
  for (const { value, file } of data.concepts) {
    if (value.status === 'authored') {
      if (!lessonsByConcept.has(value.id)) {
        addIssue(issues, file, value.id, 'authored concept is missing its lesson');
      }
      const conceptExercises = data.exercises.filter((entry) => entry.concept === value.id);
      for (const dimension of value.dimensions) {
        const count = conceptExercises.filter(
          (entry) => entry.value.dimension === dimension && isReviewPoolExercise(entry.value),
        ).length;
        if (count < MIN_REVIEW_POOL) {
          addIssue(
            issues,
            file,
            value.id,
            `dimension "${dimension}" has ${count} review questions; reviews need at least ${MIN_REVIEW_POOL} (role review, core, practice, transfer or basics; not lesson_only; not a template)`,
          );
        }
      }
      if (conceptExercises.length < 3) {
        addIssue(
          issues,
          file,
          value.id,
          `authored concept has ${conceptExercises.length} exercises; at least 3 are required`,
        );
      }
      if (
        !conceptExercises.some(
          (entry) => entry.value.role === 'core' || entry.value.role === 'review',
        )
      ) {
        addIssue(issues, file, value.id, 'authored concept has no review-eligible exercise');
      }
    } else {
      if (lessonsByConcept.has(value.id)) {
        addIssue(
          issues,
          lessonsByConcept.get(value.id)?.file ?? 'lessons',
          value.id,
          'stub concept must not have a lesson',
        );
      }
      for (const exercise of data.exercises.filter((entry) => entry.concept === value.id)) {
        if (exercise.value.role !== 'diagnostic') {
          addIssue(
            issues,
            exercise.file,
            exercise.value.id,
            'stub concepts may only have diagnostic exercises',
          );
        }
      }
    }
  }
}

export function validateEncompassings(data: ContentSourceData, issues: ContentIssue[]) {
  const concepts = new Map(data.concepts.map((entry) => [entry.value.id, entry]));
  for (const { value, file } of data.concepts) {
    const ancestors = hardAncestors(value.id, concepts);
    const seen = new Set<string>();
    for (const encompassing of value.encompassings ?? []) {
      if (seen.has(encompassing.id)) {
        addIssue(issues, file, value.id, `duplicate encompassing id "${encompassing.id}"`);
      }
      seen.add(encompassing.id);
      if (!concepts.has(encompassing.id)) {
        addIssue(
          issues,
          file,
          value.id,
          `encompassing concept "${encompassing.id}" does not exist`,
        );
      } else if (!ancestors.has(encompassing.id)) {
        addIssue(
          issues,
          file,
          value.id,
          `encompassing "${encompassing.id}" is not a transitive hard ancestor of "${value.id}"`,
        );
      }
    }
  }
}

export function findSupplementalPrerequisites(data: ContentSourceData, issues: ContentIssue[]) {
  const concepts = new Map(data.concepts.map(({ value, file }) => [value.id, { value, file }]));

  for (const { value: coreConcept, file } of data.concepts) {
    if (coreConcept.supplemental) continue;
    const visited = new Set<string>();
    const reported = new Set<string>();

    const visit = (conceptId: string, path: string[]) => {
      const entry = concepts.get(conceptId);
      if (!entry) return;
      if (entry.value.supplemental && !reported.has(conceptId)) {
        reported.add(conceptId);
        addIssue(
          issues,
          file,
          coreConcept.id,
          `core topic "${coreConcept.title}" (${coreConcept.id}) has supplemental hard prerequisite "${entry.value.title}" (${conceptId}) through ${[...path, conceptId].join(' -> ')}`,
        );
      }
      if (visited.has(conceptId)) return;
      visited.add(conceptId);
      for (const prerequisite of entry.value.prereqs) {
        if (prerequisite.strength === 'hard') {
          visit(prerequisite.id, [...path, conceptId]);
        }
      }
    };

    for (const prerequisite of coreConcept.prereqs) {
      if (prerequisite.strength === 'hard') {
        visit(prerequisite.id, [coreConcept.id]);
      }
    }
  }
}

export function findCycles(data: ContentSourceData, issues: ContentIssue[]) {
  const concepts = new Map(data.concepts.map(({ value, file }) => [value.id, { value, file }]));
  const active = new Set<string>();
  const visited = new Set<string>();
  const reported = new Set<string>();
  const stack: string[] = [];

  function visit(id: string) {
    if (active.has(id)) {
      const cycleStart = stack.indexOf(id);
      const cycle = [...stack.slice(cycleStart), id];
      const key = [...new Set(cycle)].sort().join('|');
      if (!reported.has(key)) {
        reported.add(key);
        const entry = concepts.get(id);
        addIssue(
          issues,
          entry?.file ?? 'concepts',
          id,
          `hard prerequisite cycle: ${cycle.join(' -> ')}`,
        );
      }
      return;
    }
    if (visited.has(id)) {
      return;
    }
    const entry = concepts.get(id);
    if (!entry) {
      return;
    }
    active.add(id);
    stack.push(id);
    for (const prerequisite of entry.value.prereqs) {
      if (prerequisite.strength === 'hard' && concepts.has(prerequisite.id)) {
        visit(prerequisite.id);
      }
    }
    stack.pop();
    active.delete(id);
    visited.add(id);
  }

  for (const id of concepts.keys()) {
    visit(id);
  }
}
