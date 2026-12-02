import { groupBy } from '../group-by.js';
import type { ContentIssue, ContentSourceData } from './types.js';
import {
  findCycles,
  findSupplementalPrerequisites,
  validateConceptCompleteness,
  validateConcepts,
  validateEncompassings,
} from './validate-concepts.js';
import {
  validateCourses,
  validateCurriculumGoals,
  validatePapers,
  validateProjects,
} from './validate-courses.js';
import {
  validateExerciseKnowledgePointReferences,
  validateExercises,
} from './validate-exercises.js';
import { validateKnowledgePointContent, validateLessons } from './validate-lessons.js';
import { validateMultisteps } from './validate-multisteps.js';
import { validateNotationUsage } from './validate-notation.js';
import { addIssue, type ExerciseEntry } from './validate-utils.js';

export function validateContent(data: ContentSourceData): ContentIssue[] {
  const issues: ContentIssue[] = [];
  const concepts = new Map(data.concepts.map(({ value, file }) => [value.id, { value, file }]));
  const exercises = new Map<string, ExerciseEntry>();
  const projects = new Map(data.projects.map(({ value, file }) => [value.id, { value, file }]));
  const domains = new Set(data.curriculum?.value.domains.map((domain) => domain.id) ?? []);
  const exercisesByConcept = groupBy(data.exercises, (entry) => entry.concept);
  const seenExercises = new Set<string>();
  const sourceIds = new Set<string>();

  for (const source of data.sourceIndex?.value.sources ?? []) {
    if (sourceIds.has(source.id)) {
      addIssue(
        issues,
        data.sourceIndex?.file ?? 'sources/index.yaml',
        source.id,
        'duplicate source id',
      );
    }
    sourceIds.add(source.id);
  }

  validateConcepts(data, issues, concepts, projects, domains);
  validateExercises(data, issues, concepts, seenExercises, exercises);
  validateMultisteps(data, issues, concepts, seenExercises);
  validateProjects(data, issues, concepts, exercises);
  validatePapers(data, issues, concepts);
  const lessonsByConcept = validateLessons(
    data,
    issues,
    concepts,
    exercises,
    sourceIds,
    exercisesByConcept,
  );
  validateConceptCompleteness(data, issues, lessonsByConcept, exercisesByConcept);

  if (data.curriculum) {
    validateCurriculumGoals(data, issues, concepts);
    validateCourses(data, issues, concepts, projects);
  }

  validateEncompassings(data, issues, concepts);
  const references = validateKnowledgePointContent(
    data,
    issues,
    concepts,
    exercises,
    lessonsByConcept,
  );
  validateExerciseKnowledgePointReferences(data, issues, lessonsByConcept, references);
  validateNotationUsage(data, issues, concepts, lessonsByConcept, exercisesByConcept);
  findSupplementalPrerequisites(data, issues, concepts);
  findCycles(concepts, issues);
  return issues;
}
