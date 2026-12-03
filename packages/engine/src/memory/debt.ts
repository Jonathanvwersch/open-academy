import type { Dimension } from '../course/schemas.js';
import { groupBy } from '../group-by.js';
import { type MasteryEvent, type MasteryRecord, masteryRank } from './types.js';

export interface DebtAttempt {
  conceptId: string;
  dimension: Dimension;
  correct: number;
  hintsUsed: number;
}

export interface OpenRemediationFlag {
  conceptId: string;
  targetPrereqId?: string;
}

export interface LabFailure {
  conceptIds: string[];
  projectId: string;
}

export interface LearningDebt {
  conceptId: string;
  dimension: Dimension;
  reason:
    | 'implementation_below_assisted'
    | 'mastery_demotion'
    | 'assisted_after_four_attempts'
    | 'high_hint_dependence'
    | 'open_remediation'
    | 'lab_test_failure';
  remediationAction: string;
}

export function deriveLearningDebt(input: {
  mastery: MasteryRecord[];
  events: MasteryEvent[];
  /** Most recent attempts first. */
  attempts: DebtAttempt[];
  remediationFlags: OpenRemediationFlag[];
  labFailures?: LabFailure[];
}): LearningDebt[] {
  const debt = new Map<string, LearningDebt>();
  const add = (entry: LearningDebt) => {
    debt.set(`${entry.conceptId}:${entry.dimension}:${entry.reason}`, entry);
  };
  const recordsByConcept = groupBy(input.mastery, (record) => record.conceptId);
  const attemptsByKey = groupBy(
    input.attempts,
    (attempt) => `${attempt.conceptId}:${attempt.dimension}`,
  );

  for (const [conceptId, records] of recordsByConcept) {
    const conceptual = records.find((record) => record.dimension === 'conceptual');
    const implementation = records.find((record) => record.dimension === 'implementation');
    if (
      conceptual &&
      implementation &&
      masteryRank(conceptual.state) >= masteryRank('independent') &&
      masteryRank(implementation.state) < masteryRank('assisted')
    ) {
      add({
        conceptId,
        dimension: 'implementation',
        reason: 'implementation_below_assisted',
        remediationAction: 'Complete an implementation exercise for this concept.',
      });
    }
  }

  for (const event of input.events) {
    if (
      (event.fromState === 'independent' || event.fromState === 'retained') &&
      masteryRank(event.toState) < masteryRank(event.fromState)
    ) {
      add({
        conceptId: event.conceptId,
        dimension: event.dimension,
        reason: 'mastery_demotion',
        remediationAction: 'Revisit the concept and complete a fresh independent item.',
      });
    }
  }

  for (const record of input.mastery) {
    const attempts = attemptsByKey.get(`${record.conceptId}:${record.dimension}`) ?? [];
    if (record.state === 'assisted' && attempts.length >= 4) {
      add({
        conceptId: record.conceptId,
        dimension: record.dimension,
        reason: 'assisted_after_four_attempts',
        remediationAction: 'Use a targeted explanation, then retry a different item.',
      });
    }
  }

  for (const [key, attempts] of attemptsByKey) {
    const lastThreeCorrect = attempts.filter((attempt) => attempt.correct > 0).slice(0, 3);
    if (
      lastThreeCorrect.length === 3 &&
      lastThreeCorrect.reduce((sum, attempt) => sum + attempt.hintsUsed, 0) / 3 >= 2
    ) {
      const [conceptId, dimension] = key.split(':') as [string, Dimension];
      add({
        conceptId,
        dimension,
        reason: 'high_hint_dependence',
        remediationAction: 'Practice the next item without hints, then request help only if stuck.',
      });
    }
  }

  const remediationTargets = new Map<string, string>();
  for (const { conceptId, targetPrereqId } of input.remediationFlags) {
    const target = targetPrereqId ?? conceptId;
    const current = remediationTargets.get(conceptId);
    if (current === undefined || target < current) remediationTargets.set(conceptId, target);
  }
  for (const [conceptId, [record]] of recordsByConcept) {
    const target = remediationTargets.get(conceptId);
    if (target !== undefined) {
      add({
        conceptId,
        dimension: record.dimension,
        reason: 'open_remediation',
        remediationAction: `Remediate ${target} before continuing.`,
      });
    }
  }

  for (const failure of input.labFailures ?? []) {
    for (const conceptId of failure.conceptIds) {
      const implementation = recordsByConcept
        .get(conceptId)
        ?.find((record) => record.dimension === 'implementation');
      if (implementation) {
        add({
          conceptId,
          dimension: 'implementation',
          reason: 'lab_test_failure',
          remediationAction: `Fix the failing ${failure.projectId} test and retry the linked task.`,
        });
      }
    }
  }
  return [...debt.values()];
}
