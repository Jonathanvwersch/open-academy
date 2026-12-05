import { buildContentIndex } from './index.js';
import type { ContentIndex } from './types.js';

export function scopePublishedContent(index: ContentIndex, prefix: string) {
  const id = (value: string) => prefix + value;
  const optionalId = (value: string | undefined) => value && id(value);
  const withId = <T extends { id: string }>(value: T) => ({ ...value, id: id(value.id) });
  const exercise = (value: ContentIndex['exercises'][number]) => ({
    ...withId(value),
    concept: id(value.concept),
    knowledge_point: optionalId(value.knowledge_point),
  });
  const file = 'published course';
  const result = buildContentIndex({
    ...(index.curriculum && {
      curriculum: {
        file,
        value: {
          ...index.curriculum,
          courses: index.courses.map((course) => id(course.id)),
          default_course: id(index.curriculum.default_course),
          domains: index.curriculum.domains.map(withId),
          goals: index.curriculum.goals.map((goal) => ({
            ...withId(goal),
            concepts: goal.concepts.map(id),
          })),
        },
      },
    }),
    courses: index.courses.map((course) => ({
      file,
      value: {
        ...withId(course),
        entrySkills: course.entrySkills?.map((skill) => ({
          ...skill,
          topicId: optionalId(skill.topicId),
          courseId: optionalId(skill.courseId),
        })),
        units: course.units.map((unit) => ({
          ...unit,
          concepts: unit.concepts.map(id),
          project: optionalId(unit.project),
          papers: unit.papers?.map(id),
        })),
      },
    })),
    concepts: index.concepts.map((concept) => ({
      file,
      domain: id(concept.domain),
      value: {
        ...withId(concept),
        prereqs: concept.prereqs.map(withId),
        encompassings: concept.encompassings?.map(withId),
        confused_with: concept.confused_with?.map(id),
        related: concept.related.map(id),
        projects: concept.projects.map(id),
      },
    })),
    exercises: index.exercises.map((item) => ({
      file,
      concept: id(item.concept),
      value: exercise(item),
    })),
    multisteps: index.multisteps.map((item) => ({
      file,
      value: {
        ...withId(item),
        course: id(item.course),
        parts: item.parts.map((part) => ({
          concept: id(part.concept),
          exercise: exercise(part.exercise),
        })),
      },
    })),
    lessons: index.lessons.map((lesson) => ({
      file,
      value: {
        ...lesson,
        concept: id(lesson.concept),
        ...(lesson.blocks && {
          blocks: lesson.blocks.map((block) =>
            'exercise' in block ? { ...block, exercise: id(block.exercise) } : block,
          ),
        }),
        ...(lesson.knowledge_points && {
          final: optionalId(lesson.final),
          recap: lesson.recap?.map((entry) => ({ ...entry, concept: id(entry.concept) })),
          knowledge_points: lesson.knowledge_points.map((point) => ({
            ...withId(point),
            problems: point.problems.map(id),
            key_prereqs: point.key_prereqs?.map(id),
          })),
        }),
      },
    })),
    projects: index.projects.map((project) => ({
      file,
      value: {
        ...withId(project),
        prereqs: project.prereqs.map(id),
        tests: project.tests.map((test) => ({ ...test, concepts: test.concepts.map(id) })),
        reflection: project.reflection.map(id),
      },
    })),
    papers: index.papers.map((paper) => ({
      file,
      value: { ...withId(paper), concepts: paper.concepts.map(id) },
    })),
  });
  result.subjectsByCourseId = new Map(
    Array.from(index.subjectsByCourseId, ([course, subject]) => [
      id(course),
      { id: id(subject.id), title: subject.title },
    ]),
  );
  return result;
}

export function mergePublishedContent(base: ContentIndex, extra: ContentIndex): ContentIndex {
  const join = <K, V>(a: Map<K, V>, b: Map<K, V>) => new Map([...a, ...b]);
  const group = <K, V>(a: Map<K, V[]>, b: Map<K, V[]>) => {
    const merged = new Map(a);
    for (const [key, values] of b) merged.set(key, [...(a.get(key) ?? []), ...values]);
    return merged;
  };
  return {
    ...base,
    curriculum: base.curriculum && {
      ...base.curriculum,
      courses: [...base.curriculum.courses, ...extra.courses.map(({ id }) => id)],
      domains: [...base.curriculum.domains, ...(extra.curriculum?.domains ?? [])],
      goals: [...base.curriculum.goals, ...(extra.curriculum?.goals ?? [])],
    },
    subjectsByCourseId: join(base.subjectsByCourseId, extra.subjectsByCourseId),
    courses: [...base.courses, ...extra.courses],
    coursesById: join(base.coursesById, extra.coursesById),
    concepts: [...base.concepts, ...extra.concepts],
    conceptsById: join(base.conceptsById, extra.conceptsById),
    outlineDependentsById: join(base.outlineDependentsById, extra.outlineDependentsById),
    confusablesById: join(base.confusablesById, extra.confusablesById),
    edges: [...base.edges, ...extra.edges],
    exercises: [...base.exercises, ...extra.exercises],
    exercisesById: join(base.exercisesById, extra.exercisesById),
    exercisesByConcept: join(base.exercisesByConcept, extra.exercisesByConcept),
    exercisesByDimension: group(base.exercisesByDimension, extra.exercisesByDimension),
    exercisesByRole: group(base.exercisesByRole, extra.exercisesByRole),
    lessons: [...base.lessons, ...extra.lessons],
    lessonsByConcept: join(base.lessonsByConcept, extra.lessonsByConcept),
    multisteps: [...base.multisteps, ...extra.multisteps],
    multistepsById: join(base.multistepsById, extra.multistepsById),
    projects: [...base.projects, ...extra.projects],
    projectsById: join(base.projectsById, extra.projectsById),
    papers: [...base.papers, ...extra.papers],
    papersById: join(base.papersById, extra.papersById),
  };
}
