import type { ContentIssue, ContentSourceData } from './types.js';
import {
  addIssue,
  type ConceptEntry,
  type ExerciseEntry,
  type ProjectEntry,
  validateContentText,
} from './validate-utils.js';

export function validateProjects(
  data: ContentSourceData,
  issues: ContentIssue[],
  concepts: Map<string, ConceptEntry>,
  exercises: Map<string, ExerciseEntry>,
) {
  const seenProjects = new Set<string>();
  for (const { value, file } of data.projects) {
    if (seenProjects.has(value.id)) {
      addIssue(issues, file, value.id, 'duplicate project id');
    }
    seenProjects.add(value.id);
    for (const prerequisiteId of value.prereqs) {
      if (!concepts.has(prerequisiteId)) {
        addIssue(issues, file, value.id, `unknown prerequisite concept "${prerequisiteId}"`);
      }
    }
    for (const test of value.tests) {
      for (const conceptId of test.concepts) {
        if (!concepts.has(conceptId)) {
          addIssue(
            issues,
            file,
            value.id,
            `test "${test.id}" references unknown concept "${conceptId}"`,
          );
        }
      }
    }
    for (const exerciseId of value.reflection) {
      if (!exercises.has(exerciseId)) {
        addIssue(issues, file, value.id, `reflection references unknown exercise "${exerciseId}"`);
      }
    }
  }
}

export function validatePapers(
  data: ContentSourceData,
  issues: ContentIssue[],
  concepts: Map<string, ConceptEntry>,
) {
  const seenPaperIds = new Set<string>();
  const questionKinds = ['claim', 'method', 'evidence', 'limitations'];
  for (const { value, file } of data.papers) {
    if (seenPaperIds.has(value.id)) addIssue(issues, file, value.id, 'duplicate paper id');
    seenPaperIds.add(value.id);
    for (const conceptId of value.concepts) {
      if (!concepts.has(conceptId)) {
        addIssue(issues, file, value.id, `unknown concept "${conceptId}"`);
      }
    }
    const questionIds = new Set<string>();
    const kinds = new Map<string, number>();
    for (const question of value.questions) {
      if (questionIds.has(question.id)) {
        addIssue(issues, file, value.id, `duplicate question id "${question.id}"`);
      }
      questionIds.add(question.id);
      kinds.set(question.kind, (kinds.get(question.kind) ?? 0) + 1);
    }
    for (const kind of questionKinds) {
      if (kinds.get(kind) !== 1) {
        addIssue(issues, file, value.id, `paper must have exactly one "${kind}" question`);
      }
    }
    const rubricIds = new Set<string>();
    for (const criterion of value.summary.rubric) {
      if (rubricIds.has(criterion.id)) {
        addIssue(issues, file, value.id, `duplicate summary rubric id "${criterion.id}"`);
      }
      rubricIds.add(criterion.id);
    }
    if ('url' in value.source) {
      const url = new URL(value.source.url);
      if (
        url.protocol !== 'https:' ||
        ![
          'arxiv.org',
          'homes.cs.washington.edu',
          'proceedings.neurips.cc',
          'people.math.harvard.edu',
        ].includes(url.hostname) ||
        !url.pathname.toLowerCase().endsWith('.pdf')
      ) {
        addIssue(
          issues,
          file,
          value.id,
          'paper URL must be an HTTPS PDF on arxiv.org, homes.cs.washington.edu, proceedings.neurips.cc or people.math.harvard.edu',
        );
      }
    }
    for (const text of [
      value.title,
      value.authors,
      value.why_this_week,
      value.how_to_read,
      ...value.questions.map((question) => question.prompt),
      value.summary.prompt,
      value.summary.exemplar,
      ...value.summary.rubric.map((criterion) => criterion.criterion),
    ]) {
      validateContentText(text, file, value.id, issues);
    }
  }
}

export function validateCurriculumGoals(
  data: ContentSourceData,
  issues: ContentIssue[],
  concepts: Map<string, ConceptEntry>,
) {
  if (!data.curriculum) return;
  const curriculum = data.curriculum.value;
  const seenGoals = new Set<string>();
  for (const goal of curriculum.goals) {
    if (seenGoals.has(goal.id)) {
      addIssue(issues, data.curriculum.file, goal.id, 'duplicate goal id');
    }
    seenGoals.add(goal.id);
    for (const conceptId of goal.concepts) {
      if (!concepts.has(conceptId)) {
        addIssue(
          issues,
          data.curriculum.file,
          goal.id,
          `references unknown concept "${conceptId}"`,
        );
      }
    }
  }
}

export function validateCourses(
  data: ContentSourceData,
  issues: ContentIssue[],
  concepts: Map<string, ConceptEntry>,
  projects: Map<string, ProjectEntry>,
) {
  const curriculum = data.curriculum?.value;
  if (!curriculum) return;
  const subjectsConfigured = curriculum.subjects !== undefined;
  const subjects = new Map((curriculum.subjects ?? []).map((subject) => [subject.id, subject]));

  const courseFiles = new Map<
    string,
    { value: ContentSourceData['courses'][number]['value']; file: string }
  >();
  for (const course of data.courses) {
    if (courseFiles.has(course.value.id)) {
      addIssue(issues, course.file, course.value.id, 'duplicate course id');
    } else {
      courseFiles.set(course.value.id, course);
    }
  }

  const listedCourses = new Set<string>();
  for (const courseId of curriculum.courses) {
    if (listedCourses.has(courseId)) {
      addIssue(
        issues,
        data.curriculum?.file ?? 'curriculum.yaml',
        courseId,
        'duplicate course in curriculum',
      );
    }
    listedCourses.add(courseId);
    if (!courseFiles.has(courseId)) {
      addIssue(
        issues,
        data.curriculum?.file ?? 'curriculum.yaml',
        courseId,
        'course is listed but has no course file',
      );
    }
  }
  for (const course of data.courses) {
    for (const entry of course.value.entrySkills ?? []) {
      if (entry.topicId && !concepts.has(entry.topicId))
        addIssue(issues, course.file, course.value.id, `unknown entry topic "${entry.topicId}"`);
      if (
        entry.courseId &&
        (!listedCourses.has(entry.courseId) || entry.courseId === course.value.id)
      )
        addIssue(issues, course.file, course.value.id, `invalid entry course "${entry.courseId}"`);
    }
    if (!listedCourses.has(course.value.id)) {
      addIssue(issues, course.file, course.value.id, 'course id is not listed in curriculum');
    }
    if (subjectsConfigured && !course.value.subject) {
      addIssue(issues, course.file, course.value.id, 'course must name a curriculum subject');
    } else if (subjectsConfigured && !subjects.has(course.value.subject ?? '')) {
      addIssue(
        issues,
        course.file,
        course.value.id,
        `course references unknown subject "${course.value.subject}"`,
      );
    } else if (!subjectsConfigured && course.value.subject) {
      addIssue(issues, course.file, course.value.id, 'course subject requires curriculum.subjects');
    }
  }
  if (
    !courseFiles.has(curriculum.default_course) ||
    !listedCourses.has(curriculum.default_course)
  ) {
    addIssue(
      issues,
      data.curriculum?.file ?? 'curriculum.yaml',
      curriculum.default_course,
      'default_course is not a listed course',
    );
  }

  const outlinedConcepts = new Set<string>();
  const assignedProjects = new Set<string>();
  const assignedPapers = new Set<string>();
  for (const course of data.courses) {
    const positions = new Map<string, [number, number]>();
    course.value.units.forEach((unit, unitIndex) => {
      unit.concepts.forEach((conceptId, topicIndex) => {
        if (!concepts.has(conceptId)) {
          addIssue(
            issues,
            course.file,
            course.value.id,
            `unit ${unitIndex + 1} references unknown concept "${conceptId}"`,
          );
        }
        if (positions.has(conceptId)) {
          addIssue(
            issues,
            course.file,
            course.value.id,
            `concept "${conceptId}" appears more than once in this course`,
          );
        } else {
          positions.set(conceptId, [unitIndex, topicIndex]);
        }
        outlinedConcepts.add(conceptId);
      });
      if (unit.project) {
        if (!projects.has(unit.project)) {
          addIssue(
            issues,
            course.file,
            course.value.id,
            `unit ${unitIndex + 1} references unknown project "${unit.project}"`,
          );
        }
        assignedProjects.add(unit.project);
      }
      for (const paperId of unit.papers ?? []) {
        if (!data.papers.some(({ value }) => value.id === paperId)) {
          addIssue(
            issues,
            course.file,
            course.value.id,
            `unit ${unitIndex + 1} references unknown paper "${paperId}"`,
          );
        }
        assignedPapers.add(paperId);
      }
    });
    for (const conceptId of positions.keys()) {
      const concept = concepts.get(conceptId);
      const conceptPosition = positions.get(conceptId);
      if (!concept || !conceptPosition) continue;
      for (const prerequisite of concept.value.prereqs) {
        if (prerequisite.strength !== 'hard') continue;
        const prerequisitePosition = positions.get(prerequisite.id);
        if (
          prerequisitePosition &&
          (prerequisitePosition[0] > conceptPosition[0] ||
            (prerequisitePosition[0] === conceptPosition[0] &&
              prerequisitePosition[1] > conceptPosition[1]))
        ) {
          addIssue(
            issues,
            course.file,
            conceptId,
            `hard prerequisite "${prerequisite.id}" appears later in course outline`,
          );
        }
      }
    }
  }

  for (const { value, file } of data.concepts) {
    if (!outlinedConcepts.has(value.id)) {
      addIssue(issues, file, value.id, 'concept is not listed in any course');
    }
  }
  for (const { value, file } of data.projects) {
    if (!assignedProjects.has(value.id))
      addIssue(issues, file, value.id, 'project is not assigned to a course unit');
  }
  for (const { value, file } of data.papers) {
    if (!assignedPapers.has(value.id))
      addIssue(issues, file, value.id, 'paper is not assigned to a course unit');
  }
}
