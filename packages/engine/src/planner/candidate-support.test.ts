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
