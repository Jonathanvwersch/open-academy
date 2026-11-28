import { fileURLToPath } from 'node:url';
import { beforeAll, expect, it } from 'vitest';
import { loadContentFromDirectory } from '../course/load.js';
import type { ContentIndex } from '../course/types.js';
import { initialMastery } from '../memory/types.js';
import { planSession, type SchedulerState } from './scheduler.js';

let fixtureContent: ContentIndex;

beforeAll(async () => {
  fixtureContent = await loadContentFromDirectory(
    fileURLToPath(new URL('../../../../tests/fixtures/content', import.meta.url)),
  );
});

function contentWithSupplemental(supplementalIds: ReadonlySet<string>): ContentIndex {
  const concepts = fixtureContent.concepts.map((concept) =>
    supplementalIds.has(concept.id) ? { ...concept, supplemental: true as const } : concept,
  );
  return {
    ...fixtureContent,
    concepts,
    conceptsById: new Map(concepts.map((concept) => [concept.id, concept])),
  };
}

function schedulerState(content: ContentIndex, newConceptIds: ReadonlySet<string>): SchedulerState {
  return {
    activeCourseId: 'fixture-course',
    studyCourseIds: ['fixture-course'],
    recentLearnMinutesByConcept: {},
    mastery: content.concepts.flatMap((concept) =>
      newConceptIds.has(concept.id)
        ? []
        : concept.dimensions.map((dimension) => ({
            ...initialMastery(concept.id, dimension),
            state: 'retained' as const,
          })),
    ),
    cards: [],
    reviewedTodayConceptIds: [],
    recentAttempts: [],
    exerciseLastSeen: new Map(),
    remediationFlags: [],
    projectProgress: [],
    completedPaperIds: [],
    startDate: '2026-01-01',
  };
}

function plannedLearnConcepts(content: ContentIndex, state: SchedulerState): string[] {
  return planSession(state, content, new Date('2026-01-01T12:00:00.000Z'), 300)
    .activities.filter((activity) => activity.kind === 'learn')
    .map((activity) => activity.conceptId ?? '');
}

it('selects core topics before an earlier supplemental topic while preserving core order', () => {
  const supplemental = contentWithSupplemental(new Set(['derivatives']));
  const state = schedulerState(
    supplemental,
    new Set(['derivatives', 'linear-algebra', 'supervised-learning']),
  );

  expect(plannedLearnConcepts(supplemental, state)).toEqual([
    'linear-algebra',
    'supervised-learning',
  ]);
});

it('preserves outline order among supplemental topics when no core topic is available', () => {
  const supplemental = contentWithSupplemental(new Set(['derivatives', 'linear-algebra']));
  const state = schedulerState(supplemental, new Set(['derivatives', 'linear-algebra']));

  expect(plannedLearnConcepts(supplemental, state)).toEqual(['derivatives', 'linear-algebra']);
});
