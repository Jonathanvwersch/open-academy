import { contentVersion } from './hash.js';
import { buildContentIndex } from './index.js';
import { ContentValidationError, parseCourseExtensionFiles } from './load.js';
import { mergePublishedContent } from './published-content.js';
import type { ContentIndex, ContentSourceData } from './types.js';
import { validateContent } from './validate.js';

export type CourseExtension = {
  courseId: string;
  placements: ({
    topicIds: string[];
  } & (
    | { beforeTopicId: string }
    | { afterTopicId: string }
    | { unitNumber: number; position: 'start' | 'end' }
  ))[];
  files: Record<string, string>;
};

const existing = 'existing curriculum';
const outline = 'extended course outline';
const newFiles =
  /^(?:(?:concepts|lessons|exercises)\/[a-z0-9][a-z0-9-]{0,100}|sources\/index)\.yaml$/;

function invalid(id: string, message: string): never {
  throw new ContentValidationError([{ file: outline, id, message }]);
}

function entry<T extends { contentVersion: string }>({ contentVersion: _, ...value }: T) {
  return { file: existing, value };
}

export function applyCourseExtension(
  base: ContentIndex,
  { courseId, placements, files }: CourseExtension,
  { validate = true }: { validate?: boolean } = {},
) {
  const course = base.coursesById.get(courseId);
  if (!course) invalid(courseId, 'Course unavailable.');
  if (Object.keys(files).some((path) => !newFiles.test(path))) {
    invalid(courseId, 'Include only new concept, lesson and exercise files, and a source index.');
  }
  const fragment = parseCourseExtensionFiles(files);
  const added = new Set(fragment.concepts.map(({ value }) => value.id));
  const placed = new Set(placements.flatMap(({ topicIds }) => topicIds));
  if (!added.size || added.size !== placed.size || [...placed].some((id) => !added.has(id))) {
    invalid(courseId, 'Place every new topic exactly once in the course outline.');
  }
  for (const id of added) {
    if (base.conceptsById.has(id)) invalid(id, 'Use a new topic ID.');
    const lesson = fragment.lessons.find(({ value }) => value.concept === id)?.value;
    if (!lesson?.sources?.length || !lesson.final) {
      invalid(id, 'Include a lesson with source citations and a final assessment.');
    }
  }
  for (const { value } of fragment.lessons) {
    if (!added.has(value.concept)) invalid(value.concept, 'Only new lessons can be added.');
  }
  for (const { value, concept } of fragment.exercises) {
    if (!added.has(concept) || base.exercisesById.has(value.id)) {
      invalid(value.id, 'Use a new question ID and a new topic.');
    }
  }
  for (const source of fragment.sourceIndex?.value.sources ?? []) {
    if (base.sourceIndex?.sources.some(({ id }) => id === source.id)) {
      invalid(source.id, 'Use an existing citation by ID or register a new source ID.');
    }
  }
  for (const { value } of fragment.concepts) {
    for (const { id } of value.prereqs) {
      if (!added.has(id) && !base.conceptsById.has(id)) {
        invalid(value.id, `Prerequisite "${id}" is unavailable.`);
      }
    }
  }
  const units = course.units.map((unit) => ({ ...unit, concepts: [...unit.concepts] }));
  for (const placement of placements) {
    if ('unitNumber' in placement) {
      const unit = units[placement.unitNumber - 1];
      if (!unit) invalid(courseId, `Unit ${placement.unitNumber} is unavailable.`);
      const start = placement.position === 'start' ? 0 : unit.concepts.length;
      unit.concepts.splice(start, 0, ...placement.topicIds);
      continue;
    }
    const after = 'afterTopicId' in placement;
    const anchor = after ? placement.afterTopicId : placement.beforeTopicId;
    const unit = units.find(({ concepts }) => concepts.includes(anchor));
    if (!unit) invalid(anchor, 'Use a placement anchor in this course.');
    const position = unit.concepts.indexOf(anchor) + (after ? 1 : 0);
    unit.concepts.splice(position, 0, ...placement.topicIds);
  }
  const count = units.reduce(
    (total, unit) => total + unit.concepts.filter((id) => added.has(id)).length,
    0,
  );
  if (count !== added.size) invalid(courseId, 'Place each new topic exactly once.');
  const updatedCourse = {
    ...course,
    units,
    contentVersion: contentVersion(entry({ ...course, units }).value),
  };
  const sources = [
    ...(base.sourceIndex?.sources ?? []),
    ...(fragment.sourceIndex?.value.sources ?? []),
  ];
  if (validate) {
    const courses = base.courses.map((item) =>
      item.id === courseId ? { ...entry(updatedCourse), file: outline } : entry(item),
    );
    const data: ContentSourceData = {
      curriculum: base.curriculum && entry(base.curriculum),
      courses,
      concepts: [
        ...base.concepts.map(({ domain, ...concept }) => ({ ...entry(concept), domain })),
        ...fragment.concepts,
      ],
      exercises: [
        ...base.exercises.map((value) => ({ file: existing, concept: value.concept, value })),
        ...fragment.exercises,
      ],
      lessons: [...base.lessons.map(entry), ...fragment.lessons],
      projects: base.projects.map(entry),
      papers: base.papers.map(entry),
      multisteps: base.multisteps.map((value) => ({ file: existing, value })),
      sourceIndex: { file: 'sources/index.yaml', value: { sources } },
    };
    const issues = validateContent(data).filter(
      ({ file, id }) => file !== existing && (file !== outline || id !== courseId),
    );
    if (issues.length) throw new ContentValidationError(issues);
  }

  const addition = buildContentIndex(fragment);
  const content = mergePublishedContent(base, addition);
  content.courses = base.courses.map((item) => (item.id === courseId ? updatedCourse : item));
  content.coursesById.set(courseId, updatedCourse);
  content.sourceIndex = { sources };
  for (const concept of addition.concepts) {
    for (const prerequisite of new Set(concept.prereqs.map(({ id }) => id))) {
      const dependents = content.outlineDependentsById.get(prerequisite) ?? [];
      content.outlineDependentsById.set(prerequisite, [...dependents, concept]);
    }
    for (const relatedId of concept.confused_with ?? []) {
      const related = content.confusablesById.get(relatedId);
      if (related) content.confusablesById.set(relatedId, new Set([...related, concept.id]));
      const peers = content.confusablesById.get(concept.id) ?? [];
      content.confusablesById.set(concept.id, new Set([...peers, relatedId]));
    }
  }
  return content;
}
