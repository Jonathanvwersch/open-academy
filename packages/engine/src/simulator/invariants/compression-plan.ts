import type { ContentIndex } from '../../course/types.js';
import { isDueToday } from '../../memory/fsrs.js';
import type { SchedulerState } from '../../planner/types.js';
import type { SimulatorAudit } from '../audit.js';
import type { ProfileRuntime, SimActivity } from '../runtime-types.js';
import { isReviewActivity } from '../runtime-types.js';
import { addViolation } from './audit-support.js';
import { dueTopicsCoveredByForAudit } from './review-coverage.js';

export async function auditCompressionPlan(
  audit: SimulatorAudit,
  runtime: ProfileRuntime,
  userId: string,
  content: ContentIndex,
  now: Date,
  day: number,
  courseId: string,
  activities: SimActivity[],
  phase: 'home' | 'replan' = 'home',
): Promise<number> {
  const state = await audit.schedulerState(userId, now, content);
  const { coveredSkips, redundantReviews } = compressionPlanEvidence(
    state,
    content,
    now,
    activities,
    phase,
  );
  for (const [conceptId, coveringConceptId] of redundantReviews) {
    addViolation(runtime, day, 'P12', conceptId, [], {
      courseId,
      conceptId,
      details: `explicit review was planned with covering task ${coveringConceptId}`,
    });
  }
  return coveredSkips;
}

export function compressionPlanEvidence(
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
  executionActivities: readonly Pick<
    SimActivity,
    'kind' | 'conceptId' | 'exerciseIds' | 'status'
  >[],
  phase: 'home' | 'replan',
) {
  const activities =
    phase === 'replan'
      ? executionActivities.filter(({ status }) => status === 'planned')
      : executionActivities;
  const dueConceptIds = new Set(
    state.cards
      .filter((card) => isDueToday(card.dueAt, now, state.timezone ?? 'UTC'))
      .map((card) => card.conceptId),
  );
  const remediationConceptIds = new Set(
    state.remediationFlags.flatMap((flag) =>
      flag.status !== 'resolved' && flag.targetPrereqId ? [flag.targetPrereqId] : [],
    ),
  );
  const conceptIdsForActivity = (activity: (typeof executionActivities)[number]) => [
    ...(activity.conceptId ? [activity.conceptId] : []),
    ...(activity.exerciseIds ?? []).flatMap((exerciseId) => {
      const conceptId = content.exercisesById.get(exerciseId)?.concept;
      return conceptId ? [conceptId] : [];
    }),
  ];
  const executionReviewConceptIds = new Set(
    executionActivities.filter(isReviewActivity).flatMap(conceptIdsForActivity),
  );
  // A fixed multistep part cannot be dropped as a redundant standalone review.
  const standaloneReviewIds = new Set(
    activities.filter(({ kind }) => kind === 'review').flatMap(conceptIdsForActivity),
  );
  const reviewConceptIds = new Set(
    activities.filter(isReviewActivity).flatMap(conceptIdsForActivity),
  );
  const taskConceptIds = activities.flatMap((activity) =>
    activity.kind === 'learn' || isReviewActivity(activity) ? conceptIdsForActivity(activity) : [],
  );
  const coverageByTask = new Map(
    [...new Set(taskConceptIds)].map((conceptId) => [
      conceptId,
      new Set([
        ...dueTopicsCoveredByForAudit(conceptId, state, content, now),
        ...(reviewConceptIds.has(conceptId) && dueConceptIds.has(conceptId) ? [conceptId] : []),
      ]),
    ]),
  );
  let coveredSkips = 0;
  const redundantReviews = new Map<string, string>();
  for (const dueConceptId of dueConceptIds) {
    const coveringConceptIds = [...coverageByTask]
      .filter(([conceptId, covered]) => conceptId !== dueConceptId && covered.has(dueConceptId))
      .map(([conceptId]) => conceptId);
    if (standaloneReviewIds.has(dueConceptId)) {
      const dueReviewTopics = [
        dueConceptId,
        ...dueTopicsCoveredByForAudit(dueConceptId, state, content, now),
      ];
      const reviewIsRedundant = dueReviewTopics.every((reviewTopicId) =>
        [...coverageByTask].some(
          ([conceptId, covered]) => conceptId !== dueConceptId && covered.has(reviewTopicId),
        ),
      );
      const coveringConceptId = coveringConceptIds[0];
      if (!remediationConceptIds.has(dueConceptId) && reviewIsRedundant && coveringConceptId) {
        redundantReviews.set(dueConceptId, coveringConceptId);
      }
    } else if (!executionReviewConceptIds.has(dueConceptId) && coveringConceptIds.length > 0) {
      coveredSkips += 1;
    }
  }
  return { coveredSkips, redundantReviews };
}
