import { readFile } from 'node:fs/promises';
import { deserialize } from 'node:v8';
import type { ContentIndex } from '@open-academy/engine/internal/course/types';
import { loadContent, resolveContentDirectory } from '../src/content/load.js';

const contentFixtures = new Map<string, Promise<ContentIndex>>();

export async function loadContentFixture(directory?: string): Promise<ContentIndex> {
  const path = resolveContentDirectory(directory);
  let fixture = contentFixtures.get(path);
  if (!fixture) {
    const snapshot = process.env.ACADEMY_CI_AUTHORED_FIXTURE;
    fixture =
      snapshot && path === resolveContentDirectory('content')
        ? readFile(snapshot).then((bytes) => deserialize(bytes) as ContentIndex)
        : loadContent(path);
    contentFixtures.set(path, fixture);
  }
  return structuredClone(await fixture);
}

export function withStubConcept(content: ContentIndex, conceptId: string): ContentIndex {
  const concept = content.conceptsById.get(conceptId);
  if (!concept) throw new Error(`Missing concept ${conceptId}`);

  const stub = { ...concept, status: 'stub' as const };
  const concepts = content.concepts.map((candidate) =>
    candidate.id === conceptId ? stub : candidate,
  );

  return {
    ...content,
    concepts,
    conceptsById: new Map(content.conceptsById).set(conceptId, stub),
  };
}

export function hardPrerequisiteAncestors(content: ContentIndex, conceptId: string): Set<string> {
  const ancestors = new Set<string>();
  const visited = new Set([conceptId]);
  const visit = (currentId: string) => {
    const concept = content.conceptsById.get(currentId);
    if (!concept) return;
    for (const prerequisite of concept.prereqs) {
      if (prerequisite.strength !== 'hard' || visited.has(prerequisite.id)) continue;
      visited.add(prerequisite.id);
      ancestors.add(prerequisite.id);
      visit(prerequisite.id);
    }
  };
  visit(conceptId);
  return ancestors;
}

export function hasAuthoredTopicBlockedByStub(content: ContentIndex, courseId: string): boolean {
  const course = content.coursesById.get(courseId);
  if (!course) throw new Error(`Missing course ${courseId}`);

  return course.units
    .flatMap(({ concepts }) => concepts)
    .filter((id) => content.conceptsById.get(id)?.status === 'authored')
    .some((id) =>
      [...hardPrerequisiteAncestors(content, id)].some(
        (ancestorId) => content.conceptsById.get(ancestorId)?.status === 'stub',
      ),
    );
}

export function foundationGroupFixture(fixture: ContentIndex): ContentIndex {
  if (!fixture.curriculum) throw new Error('Missing fixture curriculum');
  const math = { id: 'math', title: 'Math' };
  const ml = { id: 'ml', title: 'ML' };
  const outlines: Record<string, string[]> = {
    'fixture-course': ['vectors', 'derivatives'],
    'fixture-switching-course': ['linear-models'],
    'fixture-third-course': ['loss-functions', 'gradients'],
  };
  const courses = fixture.courses.map((course) => ({
    ...course,
    units: [{ title: 'Topics', concepts: outlines[course.id] ?? [] }],
  }));
  return {
    ...fixture,
    courses,
    coursesById: new Map(courses.map((course) => [course.id, course])),
    curriculum: { ...fixture.curriculum, subjects: [ml, math] },
    subjectsByCourseId: new Map([
      ['fixture-course', math],
      ['fixture-switching-course', ml],
      ['fixture-third-course', ml],
    ]),
  };
}
