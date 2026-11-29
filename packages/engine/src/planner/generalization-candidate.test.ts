import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { loadContentFromDirectory } from '../course/load.js';
import { initialMastery } from '../memory/types.js';
import { generateCandidates } from './candidate-selection.js';
import type { SchedulerState } from './types.js';

it('resumes an in-progress generalization lesson for Deep Learning learners', async () => {
  const content = await loadContentFromDirectory(
    fileURLToPath(new URL('../../../../content', import.meta.url)),
  );
  const course = content.coursesById.get('deep-learning');
  if (!course) throw new Error('Missing Deep Learning course');
  const state: SchedulerState = {
    activeCourseId: course.id,
    studyCourseIds: [course.id],
    recentLearnMinutesByConcept: {},
    mastery: content.concepts.flatMap((concept) =>
      concept.id === 'generalization'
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
    lessonRuns: [{ conceptId: 'generalization', status: 'in_progress' }],
  };

  const candidates = generateCandidates(state, content, new Date('2026-01-01T12:00:00.000Z'));

  expect(
    candidates.some(
      ({ activity }) => activity.kind === 'learn' && activity.conceptId === 'generalization',
    ),
  ).toBe(true);
});
