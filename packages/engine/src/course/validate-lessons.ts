import { isReviewPoolExercise } from './review-pool.js';
import { isTemplate } from './templates.js';
import type { ContentIssue, ContentSourceData } from './types.js';
import {
  addIssue,
  type ConceptEntry,
  type ExerciseEntry,
  type LessonEntry,
  stringValues,
  validateCurrencyText,
  validateSvgText,
} from './validate-utils.js';

export function validateLessons(
  data: ContentSourceData,
  issues: ContentIssue[],
  concepts: Map<string, ConceptEntry>,
  exercises: Map<string, ExerciseEntry>,
  sourceIds: Set<string>,
): Map<string, LessonEntry> {
  const lessonsByConcept = new Map<string, LessonEntry>();
  for (const { value, file } of data.lessons) {
    if (!value.knowledge_points) {
      addIssue(issues, file, value.concept, 'authored lessons must use knowledge_points');
    }
    if (
      data.curriculum?.value.grounded &&
      concepts.get(value.concept)?.value.status === 'authored' &&
      (value.sources?.length ?? 0) === 0
    ) {
      addIssue(
        issues,
        file,
        value.concept,
        'grounded curriculum requires at least one source citation in the "sources" field',
      );
    }
    for (const citation of value.sources ?? []) {
      if (!sourceIds.has(citation.source)) {
        addIssue(issues, file, value.concept, `lesson cites unknown source "${citation.source}"`);
      }
    }
    for (const text of new Set(stringValues(value))) {
      validateSvgText(text, file, value.concept, issues);
      validateCurrencyText(text, file, value.concept, issues);
    }
    if (lessonsByConcept.has(value.concept)) {
      addIssue(issues, file, value.concept, 'duplicate lesson for concept');
    }
    lessonsByConcept.set(value.concept, { file, value });
    if (value.blocks[0]?.kind !== 'objective') {
      addIssue(issues, file, value.concept, 'lesson must start with an objective block');
    }
    if (value.blocks[value.blocks.length - 1]?.kind !== 'summary') {
      addIssue(issues, file, value.concept, 'lesson must end with a summary block');
    }
    if (!concepts.has(value.concept)) {
      addIssue(issues, file, value.concept, 'lesson references an unknown concept');
    }
    for (const block of value.blocks) {
      if (block.kind === 'check' || block.kind === 'faded') {
        const exercise = exercises.get(block.exercise);
        if (!exercise) {
          addIssue(
            issues,
            file,
            value.concept,
            `${block.kind} block references missing exercise "${block.exercise}"`,
          );
        } else if (exercise.concept !== value.concept) {
          addIssue(
            issues,
            file,
            value.concept,
            `${block.kind} block exercise "${block.exercise}" belongs to "${exercise.concept}"`,
          );
        }
      }
    }
  }

  for (const { value: lesson, file } of data.lessons) {
    const conceptExercises = data.exercises.filter((entry) => entry.concept === lesson.concept);
    const dimensions = new Set(conceptExercises.map((entry) => entry.value.dimension));
    for (const dimension of dimensions) {
      const hasReviewableExercise = conceptExercises.some(
        (entry) =>
          entry.value.dimension === dimension &&
          (isReviewPoolExercise(entry.value) ||
            (entry.value.role === 'recall' &&
              !entry.value.lesson_only &&
              !isTemplate(entry.value))),
      );
      if (!hasReviewableExercise) {
        addIssue(
          issues,
          file,
          lesson.concept,
          `dimension "${dimension}" has exercises but no non-template review-compatible exercise`,
        );
      }
    }
  }

  return lessonsByConcept;
}

export function validateKnowledgePointContent(
  data: ContentSourceData,
  issues: ContentIssue[],
): { lessonsByConcept: Map<string, LessonEntry>; references: Map<string, number> } {
  const exercises = new Map(data.exercises.map((entry) => [entry.value.id, entry]));
  const concepts = new Map(data.concepts.map(({ value }) => [value.id, value]));
  const lessonsByConcept = new Map(
    data.lessons.map(({ value, file }) => [value.concept, { value, file }]),
  );
  const authoredLessons = new Set(data.lessons.map(({ value }) => value.concept));
  const knowledgePointIds = new Set<string>();
  const references = new Map<string, number>();
  const hardAncestorsFor = (conceptId: string) => {
    const ancestors = new Set<string>();
    const visited = new Set<string>();
    const visit = (id: string) => {
      if (visited.has(id)) return;
      visited.add(id);
      for (const prerequisite of concepts.get(id)?.prereqs ?? []) {
        if (prerequisite.strength !== 'hard') continue;
        ancestors.add(prerequisite.id);
        visit(prerequisite.id);
      }
    };
    visit(conceptId);
    return ancestors;
  };

  for (const { value: lesson, file } of data.lessons) {
    if (lesson.knowledge_points) {
      const hardAncestors = hardAncestorsFor(lesson.concept);
      for (const point of lesson.knowledge_points) {
        for (const prerequisiteId of point.key_prereqs ?? []) {
          if (!concepts.has(prerequisiteId)) {
            addIssue(issues, file, point.id, `key prerequisite "${prerequisiteId}" does not exist`);
          } else if (!hardAncestors.has(prerequisiteId)) {
            addIssue(
              issues,
              file,
              point.id,
              `key prerequisite "${prerequisiteId}" is not a transitive hard ancestor of "${lesson.concept}"`,
            );
          }
        }
      }
      if (lesson.recap) {
        const prerequisites = concepts.get(lesson.concept)?.prereqs ?? [];
        const prerequisiteIds = new Set(prerequisites.map(({ id }) => id));
        const recapConcepts = new Set<string>();
        for (const recap of lesson.recap) {
          if (!prerequisiteIds.has(recap.concept)) {
            addIssue(
              issues,
              file,
              lesson.concept,
              `lesson recap concept "${recap.concept}" is not a prerequisite`,
            );
          }
          if (!authoredLessons.has(recap.concept)) {
            addIssue(
              issues,
              file,
              lesson.concept,
              `lesson recap concept "${recap.concept}" has no authored lesson`,
            );
          }
          if (recapConcepts.has(recap.concept)) {
            addIssue(
              issues,
              file,
              lesson.concept,
              `lesson recap concept "${recap.concept}" is listed more than once`,
            );
          }
          recapConcepts.add(recap.concept);
          const recapWords = countKnowledgePointWords(recap.text);
          if (recapWords > 40) {
            addIssue(
              issues,
              file,
              lesson.concept,
              `lesson recap for concept "${recap.concept}" has ${recapWords} words; maximum is 40`,
            );
          }
        }
        for (const prerequisite of prerequisites) {
          if (authoredLessons.has(prerequisite.id) && !recapConcepts.has(prerequisite.id)) {
            addIssue(
              issues,
              file,
              lesson.concept,
              `lesson recap for prerequisite "${prerequisite.id}" is missing`,
            );
          }
        }
      }
      const openingWords = countKnowledgePointWords(lesson.where_this_fits ?? '');
      if (openingWords < 30 || openingWords > 130) {
        addIssue(
          issues,
          file,
          lesson.concept,
          `lesson where_this_fits has ${openingWords} words; expected 30–130`,
        );
      }
      if (
        !(lesson.summary ?? '')
          .split(/\r?\n/)
          .some((line) => line.trimStart().startsWith('**Next:**'))
      ) {
        addIssue(
          issues,
          file,
          lesson.concept,
          'lesson summary must contain a line starting with "**Next:**"',
        );
      }
      const final = exercises.get(lesson.final ?? '');
      if (!final) {
        addIssue(issues, file, lesson.concept, `final exercise "${lesson.final}" does not exist`);
      } else {
        if (final.concept !== lesson.concept)
          addIssue(
            issues,
            file,
            lesson.concept,
            'final exercise must belong to the lesson concept',
          );
        if (final.value.type !== 'explain')
          addIssue(issues, file, lesson.concept, 'final exercise must be type explain');
        if (final.value.role !== 'core')
          addIssue(issues, file, lesson.concept, 'final exercise must have core role');
        if (final.value.role === 'basics')
          addIssue(issues, file, lesson.concept, 'basics exercise cannot be a lesson final');
      }
      if (lesson.knowledge_points.some((point) => point.problems.includes(lesson.final ?? ''))) {
        addIssue(
          issues,
          file,
          lesson.concept,
          'final exercise must not be listed in knowledge-point problems',
        );
      }
    }
    if (
      lesson.knowledge_points &&
      (lesson.knowledge_points.length < 1 || lesson.knowledge_points.length > 4)
    ) {
      addIssue(
        issues,
        file,
        lesson.concept,
        'knowledge-point lessons must have 1–4 knowledge points',
      );
    }
    for (const point of lesson.knowledge_points ?? []) {
      if (knowledgePointIds.has(point.id)) {
        addIssue(issues, file, point.id, 'duplicate knowledge-point id');
      }
      knowledgePointIds.add(point.id);
      if (!point.title.trim())
        addIssue(issues, file, point.id, 'knowledge-point title must not be empty');
      if (point.title.includes('$'))
        addIssue(issues, file, point.id, 'knowledge-point title must not contain "$"');
      if (!point.explain.trim())
        addIssue(issues, file, point.id, 'knowledge-point explain must not be empty');
      const explanationWords = countKnowledgePointWords(point.explain);
      if (explanationWords > 380) {
        addIssue(
          issues,
          file,
          point.id,
          `knowledge-point explain has ${explanationWords} words; maximum is 380`,
        );
      }
      if (!point.worked.trim())
        addIssue(issues, file, point.id, 'knowledge-point worked must not be empty');
      if (point.problems.length < 3) {
        addIssue(issues, file, point.id, 'knowledge point must reference at least 3 problems');
      }
      if (
        !point.problems.some((problemId) => exercises.get(problemId)?.value.lesson_only === true)
      ) {
        addIssue(
          issues,
          file,
          point.id,
          `knowledge point "${point.id}" has no lesson_only self-explanation question about its worked example`,
        );
      }
      const firstProblemId = point.problems[0];
      const firstProblem = firstProblemId ? exercises.get(firstProblemId) : undefined;
      if (firstProblem?.value.role !== 'basics') {
        addIssue(issues, file, point.id, 'knowledge point first problem must have basics role');
      } else if (
        firstProblem.value.type !== 'mc' ||
        firstProblem.value.dimension !== 'conceptual'
      ) {
        addIssue(
          issues,
          file,
          point.id,
          'knowledge point first problem must be a conceptual multiple-choice basics exercise',
        );
      }
      const fixedProblems = point.problems.filter((problemId) => {
        const problem = exercises.get(problemId)?.value;
        return problem !== undefined && !isTemplate(problem);
      });
      const hasTemplate = point.problems.some((problemId) => {
        const problem = exercises.get(problemId)?.value;
        return problem !== undefined && isTemplate(problem);
      });
      if (fixedProblems.length < 1) {
        addIssue(issues, file, point.id, 'knowledge point must include at least 1 fixed problem');
      }
      if (fixedProblems.length < 3 && !hasTemplate) {
        addIssue(
          issues,
          file,
          point.id,
          'knowledge point needs 3 fixed problems or at least 1 template',
        );
      }
      const listed = new Set<string>();
      for (const problemId of point.problems) {
        if (references.has(problemId)) {
          addIssue(
            issues,
            file,
            point.id,
            `problem "${problemId}" is listed more than once across knowledge points`,
          );
        }
        references.set(problemId, (references.get(problemId) ?? 0) + 1);
        if (listed.has(problemId)) {
          addIssue(issues, file, point.id, `problem "${problemId}" is listed more than once`);
        }
        listed.add(problemId);
        const problem = exercises.get(problemId);
        if (!problem) {
          addIssue(issues, file, point.id, `references missing problem "${problemId}"`);
          continue;
        }
        if (problem.concept !== lesson.concept) {
          addIssue(
            issues,
            file,
            point.id,
            `problem "${problemId}" belongs to "${problem.concept}"`,
          );
        }
        if (problem.value.type === 'explain') {
          addIssue(
            issues,
            file,
            point.id,
            `knowledge-point problem ${problemId} is type explain; only the lesson final may be explain`,
          );
        }
        if (
          problem.value.role !== 'practice' &&
          problem.value.role !== 'check' &&
          !(problemId === firstProblemId && problem.value.role === 'basics')
        ) {
          addIssue(
            issues,
            file,
            point.id,
            `problem "${problemId}" must have practice or check role`,
          );
        }
      }
    }
  }

  return { lessonsByConcept, references };
}

function countKnowledgePointWords(text: string): number {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$|\$[^$\n]+\$/g, ' math ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}
