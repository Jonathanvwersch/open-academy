import { expect, it } from 'vitest';
import type { ContentIndex, IndexedConcept } from '../course/types.js';
import { makeCandidate } from './candidate-support.js';
import type { SchedulerCourseContext } from './course-context.js';
import type { SchedulerState } from './types.js';

it('does not count stub dependents in goal-weighted unlock scores', () => {
  const concept: IndexedConcept = {
    id: 'authored-topic',
    title: 'Authored topic',
    status: 'authored',
    goal_weight: 1,
    est_minutes: 20,
    dimensions: ['conceptual'],
    prereqs: [],
  } as unknown as IndexedConcept;
  const stub: IndexedConcept = {
    ...concept,
    id: 'stub-dependent',
    title: 'Stub dependent',
    status: 'stub',
    goal_weight: 3,
    prereqs: [{ id: concept.id, strength: 'hard' }],
  };
  const content = {
    concepts: [concept, stub],
    conceptsById: new Map([
      [concept.id, concept],
      [stub.id, stub],
    ]),
    projectsById: new Map(),
  } as unknown as ContentIndex;
  const state = {} as SchedulerState;
  const courseContext = {
    course: { id: 'test-course', units: [] },
    currentUnit: 1,
    unitTitle: 'Test unit',
    unitPositions: new Map(),
    newConceptIds: new Set(),
  } as unknown as SchedulerCourseContext;

  const candidate = makeCandidate(state, content, concept, 'learn', [], courseContext);

  expect(candidate.activity.reason.terms.unlock).toBe(0);
});

it('omits stub dependents from goal-weighted unlock explanations', () => {
  const concept: IndexedConcept = {
    id: 'kv-cache',
    title: 'KV cache',
    status: 'authored',
    goal_weight: 1,
    est_minutes: 20,
    dimensions: ['conceptual'],
    prereqs: [],
  } as unknown as IndexedConcept;
  const authoredDependent: IndexedConcept = {
    ...concept,
    id: 'authored-kv-cache-feature',
    title: 'Authored KV cache feature',
    goal_weight: 2,
    prereqs: [{ id: concept.id, strength: 'hard' }],
  };
  const stub: IndexedConcept = {
    ...concept,
    id: 'kv-cache-compression',
    title: 'KV cache compression',
    status: 'stub',
    goal_weight: 3,
    prereqs: [{ id: concept.id, strength: 'hard' }],
  };
  const content = {
    concepts: [concept, authoredDependent, stub],
    conceptsById: new Map([
      [concept.id, concept],
      [authoredDependent.id, authoredDependent],
      [stub.id, stub],
    ]),
    projectsById: new Map(),
  } as unknown as ContentIndex;
  const state = {} as SchedulerState;
  const courseContext = {
    course: { id: 'test-course', units: [] },
    currentUnit: 1,
    unitTitle: 'Test unit',
    unitPositions: new Map(),
    newConceptIds: new Set(),
  } as unknown as SchedulerCourseContext;

  const candidate = makeCandidate(state, content, concept, 'learn', [], courseContext);

  expect(candidate.activity.reason.summary).toContain('Authored KV cache feature');
  expect(candidate.activity.reason.summary).not.toContain('KV cache compression');
});
