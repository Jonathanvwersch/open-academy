import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { isMap, isSeq, parse, stringify } from 'yaml';
import { MIN_REVIEW_POOL } from '../course/review-pool.js';
import {
  fail,
  kebab,
  type loadContent,
  loadContentReport,
  loadPack,
  type parseOptions,
} from './command-context.js';
import { editYaml, walkYaml, writePackFiles } from './pack-files.js';
import { courseStarterTopic, initStarterTopic } from './starter-topics.js';

function conceptSource(file: string, domain: string, concept: unknown) {
  if (existsSync(file)) {
    const source = editYaml(file, (document) => {
      const concepts = document.get('concepts', true);
      if (!isSeq(concepts)) fail(`Expected concepts sequence in ${file}.`);
      concepts.add(concept);
    });
    return source;
  }
  return stringify({ domain, concepts: [concept] });
}

function unitSource(file: string, unit: string, topicId: string, starterIds: string[] = []) {
  const unitIndex = Number(unit) - 1;
  const source = editYaml(file, (document) => {
    const units = document.get('units', true);
    if (!isSeq(units)) fail(`Expected units sequence in ${file}.`);
    const unitNode = units.items[unitIndex];
    if (!isMap(unitNode)) fail(`Expected unit mapping in ${file}.`);
    const concepts = unitNode.get('concepts', true);
    if (!isSeq(concepts)) fail(`Expected concepts sequence in unit ${unit}.`);
    concepts.add(topicId);
    for (const starterId of starterIds) {
      for (let index = concepts.items.length - 1; index >= 0; index -= 1) {
        if (concepts.get(index) === starterId) concepts.delete(index);
      }
    }
  });
  return source;
}

function removeConceptFromFile(file: string, topicId: string) {
  const source = editYaml(file, (document) => {
    const concepts = document.get('concepts', true);
    if (!isSeq(concepts)) fail(`Expected concepts sequence in ${file}.`);
    const index = concepts.items.findIndex((node) => isMap(node) && node.get('id') === topicId);
    if (index < 0) fail(`Could not find starter topic "${topicId}" in ${file}.`);
    concepts.delete(index);
  });
  writeFileSync(file, source);
}

function snapshotFiles(files: string[]): Map<string, string | undefined> {
  const snapshots = new Map<string, string | undefined>();
  for (const file of new Set(files)) {
    snapshots.set(file, existsSync(file) ? readFileSync(file, 'utf8') : undefined);
  }
  return snapshots;
}

function restoreFiles(snapshots: Map<string, string | undefined>) {
  for (const [file, contents] of snapshots) {
    if (contents === undefined) {
      if (existsSync(file)) unlinkSync(file);
    } else {
      writeFileSync(file, contents);
    }
  }
}

function conceptFileData(file: string): { domain?: unknown; concepts?: unknown } | undefined {
  const value: unknown = parse(readFileSync(file, 'utf8'));
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  return value as { domain?: unknown; concepts?: unknown };
}

function conceptFileEntry(file: string, topicId: string): unknown {
  const concepts = conceptFileData(file)?.concepts;
  if (!Array.isArray(concepts)) return undefined;
  return concepts.find(
    (concept) =>
      Boolean(concept) &&
      typeof concept === 'object' &&
      !Array.isArray(concept) &&
      'id' in concept &&
      concept.id === topicId,
  );
}

function conceptFileContains(file: string, topicId: string): boolean {
  return conceptFileEntry(file, topicId) !== undefined;
}

function conceptFileForTopic(directory: string, topicId: string, domain: string): string {
  const conceptDirectory = join(directory, 'concepts');
  const indexedFile = join(conceptDirectory, `${domain}.yaml`);
  if (existsSync(indexedFile) && conceptFileContains(indexedFile, topicId)) return indexedFile;
  for (const file of walkYaml(conceptDirectory)) {
    if (file !== indexedFile && conceptFileContains(file, topicId)) return file;
  }
  fail(`Could not find topic "${topicId}" in concepts/*.yaml.`);
}

function unusedStarterTopics(
  content: Awaited<ReturnType<typeof loadContent>>,
  directory: string,
  courseId: string,
  unitIndex: number,
  newPrerequisites: string[],
): Array<{ id: string; file: string }> {
  const course = content.coursesById.get(courseId);
  const unit = course?.units[unitIndex];
  if (!course || !unit) return [];
  const subjectTitle = content.curriculum?.subject?.title;
  const seen = new Set<string>();
  return unit.concepts.flatMap((topicId) => {
    if (seen.has(topicId)) return [];
    seen.add(topicId);
    if (!topicId.endsWith('-first-topic')) return [];
    const concept = content.conceptsById.get(topicId);
    if (concept?.status !== 'stub') return [];
    if (content.lessonsByConcept.has(topicId)) return [];
    if (content.exercises.some((exercise) => exercise.concept === topicId)) return [];
    const file = conceptFileForTopic(directory, topicId, concept.domain);
    const rawConcept = conceptFileEntry(file, topicId);
    const generatedConcepts = [
      ...(subjectTitle ? [initStarterTopic(topicId, subjectTitle)] : []),
      courseStarterTopic(topicId, course.title),
    ];
    if (!generatedConcepts.some((generated) => isDeepStrictEqual(rawConcept, generated))) return [];
    if (
      newPrerequisites.includes(topicId) ||
      content.concepts.some((item) =>
        item.prereqs.some((prerequisite) => prerequisite.id === topicId),
      )
    ) {
      return [];
    }
    const referencedElsewhere = [...content.coursesById.values()].some((otherCourse) =>
      otherCourse.units.some(
        (otherUnit, index) =>
          otherUnit.concepts.includes(topicId) &&
          !(otherCourse.id === courseId && index === unitIndex),
      ),
    );
    return referencedElsewhere ? [] : [{ id: topicId, file }];
  });
}

function conceptFileForDomain(directory: string, domain: string): string {
  const conceptDirectory = join(directory, 'concepts');
  const indexedFile = join(conceptDirectory, `${domain}.yaml`);
  const files = existsSync(conceptDirectory) ? walkYaml(conceptDirectory) : [];
  if (files.includes(indexedFile) && conceptFileData(indexedFile)?.domain === domain) {
    return indexedFile;
  }
  for (const file of files) {
    if (file !== indexedFile && conceptFileData(file)?.domain === domain) return file;
  }
  if (existsSync(indexedFile)) {
    fail(`Concept file ${indexedFile} does not declare domain "${domain}".`);
  }
  return indexedFile;
}

function courseFileForId(directory: string, courseId: string): string {
  for (const file of walkYaml(join(directory, 'courses'))) {
    const course = parse(readFileSync(file, 'utf8')) as { id?: string };
    if (course.id === courseId) return file;
  }
  fail(`Could not find course "${courseId}" in courses/*.yaml.`);
}

export async function newTopic(
  id: string,
  title: string,
  values: ReturnType<typeof parseOptions>['values'],
  directory: string,
) {
  kebab(id, 'Topic id');
  if (!title.trim()) fail('Pass a non-empty --title.');
  const content = await loadPack(directory);
  if (content.conceptsById.has(id)) fail(`Topic "${id}" already exists.`);
  const domain = values.domain ?? content.curriculum?.domains[0]?.id;
  if (!domain || !content.curriculum?.domains.some((item) => item.id === domain)) {
    fail(`Unknown domain "${domain ?? ''}".`);
  }
  const prerequisites = (values.requires ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  for (const prerequisite of prerequisites) {
    kebab(prerequisite, 'Prerequisite id');
    if (!content.conceptsById.has(prerequisite)) fail(`Unknown prerequisite "${prerequisite}".`);
  }
  let courseId = values.course;
  let unit = values.unit;
  let defaultCourse: Awaited<ReturnType<typeof loadContent>>['courses'][number] | undefined;
  if (courseId || unit) {
    if (!courseId || !unit) fail('Use --course and --unit together.');
    const course = content.coursesById.get(courseId);
    const index = Number(unit) - 1;
    if (!Number.isInteger(index) || index < 0 || !course?.units[index]) {
      fail(`Unknown course unit "${courseId}" #${unit}.`);
    }
  } else {
    courseId = content.curriculum?.default_course;
    defaultCourse = courseId ? content.coursesById.get(courseId) : undefined;
    if (!courseId || !defaultCourse?.units.length) {
      fail('The curriculum must define a default course with at least one unit.');
    }
    unit = String(defaultCourse.units.length);
  }
  const conceptFile = conceptFileForDomain(directory, domain);
  const concept = {
    id,
    title,
    description: `${title}.`,
    difficulty: 1,
    est_minutes: 30,
    goal_weight: 0,
    dimensions: ['conceptual'],
    prereqs: prerequisites.map((prereq) => ({ id: prereq })),
    related: [],
    objectives: [{ text: `Understand ${title}.`, dimension: 'conceptual' }],
    projects: [],
    sources: [],
    status: 'stub',
  };
  const selectedCourseId = courseId;
  const selectedUnit = unit;
  if (!selectedCourseId || !selectedUnit) fail('The curriculum must define a course unit.');
  const courseFile = courseFileForId(directory, selectedCourseId);
  const startersToRemove = unusedStarterTopics(
    content,
    directory,
    selectedCourseId,
    Number(selectedUnit) - 1,
    prerequisites,
  );
  const addTopic = (starterIds: string[] = []) => {
    writePackFiles([
      { file: conceptFile, contents: conceptSource(conceptFile, domain, concept) },
      { file: courseFile, contents: unitSource(courseFile, selectedUnit, id, starterIds) },
    ]);
  };
  if (startersToRemove.length === 0) {
    addTopic();
  } else {
    const snapshots = snapshotFiles([
      courseFile,
      conceptFile,
      ...startersToRemove.map((starter) => starter.file),
    ]);
    try {
      addTopic(startersToRemove.map((starter) => starter.id));
      for (const starter of startersToRemove) {
        removeConceptFromFile(starter.file, starter.id);
      }
      await loadContentReport(directory);
      for (const starter of startersToRemove) {
        console.log(`Removed the starter topic ${starter.id}.`);
      }
    } catch {
      restoreFiles(snapshots);
      addTopic();
    }
  }
  if (defaultCourse) console.log(`Added ${id} to ${defaultCourse.title}, unit ${unit}.`);
}

export async function newLesson(topicId: string, directory: string) {
  const content = await loadPack(directory);
  const concept = content.conceptsById.get(topicId);
  if (!concept) fail(`Unknown topic "${topicId}".`);
  if (content.lessonsByConcept.has(topicId)) fail(`Lesson for "${topicId}" already exists.`);
  if (existsSync(join(directory, 'lessons', `${topicId}.yaml`))) {
    fail(`Refusing to overwrite existing lesson file: ${topicId}.yaml`);
  }
  const usedExerciseIds = new Set(content.exercisesById.keys());
  function uniqueExerciseId(baseId: string): string {
    let id = baseId;
    for (let suffix = 2; usedExerciseIds.has(id); suffix += 1) {
      id = `${baseId}-${suffix}`;
    }
    usedExerciseIds.add(id);
    return id;
  }
  const problemIds = Array.from({ length: MIN_REVIEW_POOL }, (_, index) =>
    uniqueExerciseId(`${topicId}-problem-${index + 1}`),
  );
  const selfExplanationId = uniqueExerciseId(`${topicId}-self-explanation`);
  const finalId = uniqueExerciseId(`${topicId}-explain`);
  const conceptFile = conceptFileForTopic(directory, topicId, concept.domain);
  const source = editYaml(conceptFile, (document) => {
    const concepts = document.get('concepts', true);
    if (!isSeq(concepts)) fail(`Expected concepts sequence in ${conceptFile}.`);
    const item = concepts.items.find((node) => isMap(node) && node.get('id') === topicId);
    if (!isMap(item)) fail(`Could not find topic "${topicId}" in ${conceptFile}.`);
    item.set('status', 'authored');
  });
  const lesson = {
    concept: topicId,
    version: 1,
    objective: 'TODO: Write the lesson objective.',
    where_this_fits:
      'TODO: Explain how this topic connects to prior knowledge, what new idea it introduces, why that idea matters, and how the learner will use it in later lessons, exercises, projects, and real work across the rest of the course.',
    knowledge_points: [
      {
        id: `${topicId}-core-idea`,
        title: 'TODO: Name this knowledge point.',
        tldr: '- TODO: Write a short summary of this step.\n',
        explain: 'TODO: Explain the idea.',
        worked: 'TODO: Write a worked example.',
        problems: [...problemIds, selfExplanationId],
      },
    ],
    final: finalId,
    summary: 'TODO: Summarize the lesson.\n\n**Next:** TODO: Name the next topic.',
  };
  const questionSkeleton = (id: string, dimension: string, index: number, role: string) => ({
    id,
    dimension,
    type: 'mc',
    role,
    difficulty: (index % 3) + 1,
    est_minutes: 2,
    prompt: 'TODO: Write a practice question.',
    hints: [],
    solution: 'TODO: Explain the answer.',
    options: [
      {
        id: 'answer',
        text: 'TODO: Correct answer.',
        correct: true,
        feedback: 'TODO: Explain why this is correct.',
      },
      {
        id: 'distractor',
        text: 'TODO: Plausible alternative.',
        correct: false,
        feedback: 'TODO: Explain why this is not the answer.',
      },
    ],
  });
  const skeletonExercises = [
    ...problemIds.map((id, index) =>
      questionSkeleton(id, 'conceptual', index, index === 0 ? 'basics' : 'practice'),
    ),
    {
      id: selfExplanationId,
      dimension: 'conceptual',
      type: 'mc',
      role: 'check',
      difficulty: 1,
      est_minutes: 2,
      lesson_only: true,
      prompt: 'TODO: Ask the learner to explain the worked example.',
      hints: [],
      solution: 'TODO: Explain the worked example.',
      options: [
        {
          id: 'answer',
          text: 'TODO: Correct explanation.',
          correct: true,
          feedback: 'TODO: Explain why this is correct.',
        },
        {
          id: 'distractor',
          text: 'TODO: Plausible alternative.',
          correct: false,
          feedback: 'TODO: Explain why this is not the answer.',
        },
      ],
    },
    {
      id: finalId,
      dimension: 'conceptual',
      type: 'explain',
      role: 'core',
      difficulty: 2,
      est_minutes: 3,
      prompt: 'TODO: Ask the learner to explain the key idea.',
      hints: [],
      solution: 'TODO: Explain what a strong answer includes.',
      rubric: [{ id: 'key-idea', criterion: 'TODO: Identify the core idea.', weight: 1 }],
      exemplar: 'TODO: Write an exemplar answer.',
    },
    ...[...new Set(concept.dimensions)]
      .filter((dimension) => dimension !== 'conceptual')
      .flatMap((dimension) =>
        Array.from({ length: MIN_REVIEW_POOL }, (_, index) =>
          questionSkeleton(
            uniqueExerciseId(`${topicId}-${dimension}-review-${index + 1}`),
            dimension,
            index,
            'review',
          ),
        ),
      ),
  ];
  const exerciseFile = join(directory, 'exercises', `${topicId}.yaml`);
  const exerciseSource = existsSync(exerciseFile)
    ? editYaml(exerciseFile, (document) => {
        const exercises = document.get('exercises', true);
        if (!isSeq(exercises)) fail(`Expected exercises sequence in ${exerciseFile}.`);
        for (const exercise of skeletonExercises) exercises.add(exercise);
      })
    : stringify({ concept: topicId, exercises: skeletonExercises });
  writePackFiles([
    {
      file: join(directory, 'lessons', `${topicId}.yaml`),
      contents: stringify(lesson),
      create: true,
    },
    { file: exerciseFile, contents: exerciseSource },
    { file: conceptFile, contents: source },
  ]);
  console.log('Write it with .agents/skills/write-lesson/SKILL.md, then run academy check.');
}

export async function newCourse(id: string, title: string, directory: string) {
  kebab(id, 'Course id');
  if (!title.trim()) fail('Pass a non-empty --title.');
  const content = await loadPack(directory);
  if (content.coursesById.has(id)) fail(`Course "${id}" already exists.`);
  if (existsSync(join(directory, 'courses', `${id}.yaml`))) {
    fail(`Refusing to overwrite existing course file: ${id}.yaml`);
  }
  const domain = content.curriculum?.domains[0]?.id;
  if (!domain) fail('The curriculum must define a domain.');
  const placeholderId = `${id}-first-topic`;
  const conceptFile = conceptFileForDomain(directory, domain);
  const subjectId = content.curriculum?.subjects?.[0]?.id;
  const course = {
    id,
    title,
    description: `A course in ${title}.`,
    ...(subjectId ? { subject: subjectId } : {}),
    units: [{ title: 'Unit 1', concepts: [placeholderId] }],
  };
  const curriculumFile = join(directory, 'curriculum.yaml');
  const source = editYaml(curriculumFile, (document) => {
    const courses = document.get('courses', true);
    if (!isSeq(courses)) fail('Expected courses sequence in curriculum.yaml.');
    courses.add(id);
  });
  writePackFiles([
    ...(!content.conceptsById.has(placeholderId)
      ? [
          {
            file: conceptFile,
            contents: conceptSource(conceptFile, domain, courseStarterTopic(placeholderId, title)),
          },
        ]
      : []),
    { file: join(directory, 'courses', `${id}.yaml`), contents: stringify(course), create: true },
    { file: curriculumFile, contents: source },
  ]);
}
