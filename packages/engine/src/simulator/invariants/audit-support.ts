import type { SimulationPlacementGrantEvidence } from '../placement.js';
import type {
  CheckedInvariantId,
  InvariantId,
  SimulationViolation,
  SimulationViolationEvidence,
} from '../report-types.js';
import type { ProfileRuntime } from '../runtime-types.js';

export function addViolation(
  runtime: ProfileRuntime,
  day: number,
  invariant: InvariantId,
  entityId: string,
  missingAncestors: string[],
  fields: Pick<
    SimulationViolation,
    'courseId' | 'conceptId' | 'projectId' | 'startable' | 'details'
  > & { evidenceConceptIds?: string[]; placementGrants?: SimulationPlacementGrantEvidence[] } = {},
) {
  const key = `${day}|${invariant}|${entityId}|${fields.details ?? ''}`;
  if (runtime.violationKeys.has(key)) return;
  runtime.violationKeys.add(key);
  const { evidenceConceptIds = [], placementGrants: grantEvidence, ...violationFields } = fields;
  const context = runtime.violationEvidenceContext;
  const relatedConceptIds = new Set([
    fields.conceptId ?? entityId.split('/')[0] ?? entityId,
    ...missingAncestors,
    ...evidenceConceptIds,
  ]);
  const schedulerExplanations = context.schedulerExplanations.filter(
    ({ conceptId, coveringConceptId }) =>
      relatedConceptIds.has(conceptId) ||
      (coveringConceptId !== undefined && relatedConceptIds.has(coveringConceptId)),
  );
  const relatedCardIds = new Set(
    [...context.beforeCards, ...context.afterCards]
      .filter((card) => relatedConceptIds.has(card.conceptId))
      .map(({ cardId }) => cardId),
  );
  for (const explanation of schedulerExplanations) {
    relatedConceptIds.add(explanation.conceptId);
    if (explanation.coveringConceptId) relatedConceptIds.add(explanation.coveringConceptId);
  }
  const evidence: SimulationViolationEvidence = {
    ...context,
    beforeCards: context.beforeCards.filter((card) => relatedConceptIds.has(card.conceptId)),
    afterCards: context.afterCards.filter((card) => relatedConceptIds.has(card.conceptId)),
    implicitRepetitionTrace:
      invariant === 'P15'
        ? context.implicitRepetitionTrace.filter(
            (event) =>
              relatedConceptIds.has(event.sourceConceptId) &&
              relatedCardIds.has(event.targetCardId),
          )
        : [],
    prerequisiteResetEvidence:
      invariant === 'P15'
        ? context.prerequisiteResetEvidence.filter(
            (reset) =>
              relatedConceptIds.has(reset.sourceConceptId) ||
              reset.candidateCardIds.some((cardId) => relatedCardIds.has(cardId)),
          )
        : [],
    activityLogs: context.activityLogs.filter((log) => relatedConceptIds.has(log.conceptId)),
    mastery: context.mastery.filter((record) => relatedConceptIds.has(record.conceptId)),
    schedulerExplanations,
    retryDecisions:
      invariant === 'P10'
        ? context.retryDecisions.filter(({ conceptId }) => relatedConceptIds.has(conceptId))
        : [],
    ...(grantEvidence ? { placementGrants: grantEvidence } : {}),
  };
  runtime.report.violations.push({
    profile: runtime.profile,
    day,
    invariant,
    entityId,
    missingAncestors,
    ...violationFields,
    evidence,
  });
}

export function markChecked(runtime: ProfileRuntime, invariant: CheckedInvariantId) {
  runtime.report.checkedCounts[invariant] += 1;
}
