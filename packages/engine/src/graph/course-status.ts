import type { MasteryState } from '../memory/types.js';
import { masteryRank } from '../memory/types.js';

export type CourseTopicStatus = 'locked' | 'not_started' | 'in_progress' | 'quiz' | 'complete';

const masteryLabels = {
  not_assessed: 'Not started',
  introduced: 'Attempted',
  assisted: 'Familiar',
  independent: 'Proficient',
  retained: 'Proficient',
} as const satisfies Record<MasteryState, string>;

type MasteryLabel = (typeof masteryLabels)[MasteryState];

export function lowestMasteryState(states: readonly MasteryState[]): MasteryState {
  return states.length
    ? states.reduce((lowest, state) => (masteryRank(state) < masteryRank(lowest) ? state : lowest))
    : 'not_assessed';
}

export function masteryLabel(state: MasteryState): MasteryLabel {
  return masteryLabels[state];
}

export function topicIsComplete(
  lessonRunStatus: 'in_progress' | 'needs_retry' | 'quiz' | 'completed' | undefined,
  dimensionStates: readonly MasteryState[],
): boolean {
  if (lessonRunStatus) return lessonRunStatus === 'completed';
  return (
    dimensionStates.length > 0 &&
    dimensionStates.every((state) => masteryRank(state) >= masteryRank('assisted'))
  );
}

export function topicStatus(input: {
  lessonRunStatus?: 'in_progress' | 'needs_retry' | 'quiz' | 'completed';
  dimensionStates: readonly MasteryState[];
  chainReady: boolean;
}): CourseTopicStatus {
  if (topicIsComplete(input.lessonRunStatus, input.dimensionStates)) return 'complete';

  if (!input.chainReady) return 'locked';

  const started =
    input.lessonRunStatus !== undefined ||
    input.dimensionStates.some((state) => state !== 'not_assessed');
  if (input.lessonRunStatus === 'quiz') return 'quiz';
  return started ? 'in_progress' : 'not_started';
}
