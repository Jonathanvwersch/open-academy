import type { LessonPrerequisite } from '../api/lessons.js';
import { contentVersion } from './hash.js';
import type { Dimension, ExerciseRole } from './schemas.js';
import type {
  ContentIndex,
  ContentSourceData,
  IndexedCourse,
  IndexedExercise,
  IndexedMultistep,
  IndexedPaper,
} from './types.js';

function appendToMap<Key, Value>(map: Map<Key, Value[]>, key: Key, value: Value) {
  const values = map.get(key) ?? [];
  values.push(value);
  map.set(key, values);
}

export function getLessonPrerequisites(
  index: ContentIndex,
  conceptId: string,
): LessonPrerequisite[] {
  const concept = index.conceptsById.get(conceptId);
  if (!concept) return [];
  const lessonRecap = index.lessonsByConcept.get(conceptId)?.recap;
  return concept.prereqs.flatMap(({ id }) => {
    const prerequisite = index.conceptsById.get(id);
    const prerequisiteLesson = index.lessonsByConcept.get(id);
    const recap = lessonRecap?.find((entry) => entry.concept === id)?.text;
    return prerequisite && prerequisiteLesson
      ? [
          {
            id,
            title: prerequisite.title,
            ...(recap === undefined ? {} : { recap }),
          },
        ]
      : [];
  });
}

export function buildContentIndex(data: ContentSourceData): ContentIndex {
  const courses: IndexedCourse[] = data.courses.map(({ value }) => ({
    ...value,
    contentVersion: contentVersion(value),
  }));
  const coursesById = new Map(courses.map((course) => [course.id, course]));
  const subjects = data.curriculum?.value.subjects ?? [];
  const fallbackSubjectTitle = data.curriculum?.value.subject?.title ?? 'Courses';
  const subjectsByCourseId = new Map(
    courses.map((course) => {
      const subject = subjects.find((candidate) => candidate.id === course.subject);
      return [
        course.id,
        subject
          ? { id: subject.id, title: subject.title }
          : { id: 'default', title: fallbackSubjectTitle },
      ] as const;
    }),
  );
  const orderedCourses = (data.curriculum?.value.courses ?? []).flatMap((courseId) => {
    const course = coursesById.get(courseId);
    return course ? [course] : [];
  });
  const concepts = data.concepts.map(({ value, domain }) => ({
    ...value,
    domain,
    contentVersion: contentVersion({ ...value, domain }),
  }));
  const conceptsById = new Map(concepts.map((concept) => [concept.id, concept]));
  const confusablesById = new Map(
    concepts.map((concept) => [concept.id, new Set<string>()] as const),
  );
  for (const concept of concepts) {
    for (const confusableId of concept.confused_with ?? []) {
      confusablesById.get(concept.id)?.add(confusableId);
      confusablesById.get(confusableId)?.add(concept.id);
    }
  }
  const edges = concepts.flatMap((concept) =>
    concept.prereqs.map((prerequisite) => ({
      conceptId: concept.id,
      prerequisiteId: prerequisite.id,
      strength: prerequisite.strength,
    })),
  );

  const exercises: IndexedExercise[] = data.exercises.map(({ value, concept }) => ({
    ...value,
    concept,
    contentVersion: contentVersion({ ...value, concept }),
  }));
  const multisteps: IndexedMultistep[] = (data.multisteps ?? []).map(({ value }) => ({
    ...value,
    parts: value.parts.map(({ concept, exercise }) => ({
      concept,
      exercise: {
        ...exercise,
        concept,
        contentVersion: contentVersion({ ...exercise, concept }),
      },
    })),
    contentVersion: contentVersion(value),
  }));
  const exercisesById = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  for (const multistep of multisteps) {
    for (const { exercise } of multistep.parts) {
      exercisesById.set(exercise.id, exercise);
    }
  }
  const multistepsById = new Map(multisteps.map((multistep) => [multistep.id, multistep]));
  const exercisesByConcept = new Map<string, IndexedExercise[]>();
  const exercisesByDimension = new Map<Dimension, IndexedExercise[]>();
  const exercisesByRole = new Map<ExerciseRole, IndexedExercise[]>();

  for (const exercise of exercises) {
    appendToMap(exercisesByConcept, exercise.concept, exercise);
    appendToMap(exercisesByDimension, exercise.dimension, exercise);
    appendToMap(exercisesByRole, exercise.role, exercise);
  }

  const lessons = data.lessons.map(({ value }) => ({
    ...value,
    contentVersion: contentVersion(value),
  }));
  const lessonsByConcept = new Map(lessons.map((lesson) => [lesson.concept, lesson]));
  const projects = data.projects.map(({ value }) => ({
    ...value,
    contentVersion: contentVersion(value),
  }));
  const projectsById = new Map(projects.map((project) => [project.id, project]));
  const papers: IndexedPaper[] = data.papers.map(({ value }) => ({
    ...value,
    contentVersion: contentVersion(value),
  }));
  const papersById = new Map(papers.map((paper) => [paper.id, paper]));

  return {
    curriculum: data.curriculum
      ? { ...data.curriculum.value, contentVersion: contentVersion(data.curriculum.value) }
      : undefined,
    subjectsByCourseId,
    courses: orderedCourses,
    coursesById,
    concepts,
    conceptsById,
    confusablesById,
    edges,
    exercises,
    exercisesById,
    exercisesByConcept,
    exercisesByDimension,
    exercisesByRole,
    lessons,
    lessonsByConcept,
    multisteps,
    multistepsById,
    projects,
    projectsById,
    papers,
    papersById,
    sourceIndex: data.sourceIndex?.value,
  };
}

export function subjectForCourse(
  content: Pick<ContentIndex, 'curriculum' | 'subjectsByCourseId'>,
  courseId: string,
): { id: string; title: string } {
  return (
    content.subjectsByCourseId.get(courseId) ?? {
      id: 'default',
      title: content.curriculum?.subject?.title ?? 'Courses',
    }
  );
}
