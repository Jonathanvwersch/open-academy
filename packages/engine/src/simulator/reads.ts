import { masteryKey } from '../graph/prerequisites.js';
import type { SimulatorAudit } from './audit.js';
import type { LearnerProgress } from './runtime-types.js';

export async function readProgress(
  audit: SimulatorAudit,
  userId: string,
): Promise<LearnerProgress> {
  const {
    mastery: masteryRows,
    lessonRuns: runs,
    placements,
    openFlags: flags,
  } = await audit.progressRows(userId);
  const placedOut = new Set<string>();
  for (const grant of placements) {
    if (grant.state === 'withdrawn') placedOut.delete(grant.conceptId);
    else placedOut.add(grant.conceptId);
  }
  return {
    masteryByKey: new Map(
      masteryRows.map((record) => [
        masteryKey(record.conceptId, record.dimension),
        { state: record.state, inferred: record.inferred },
      ]),
    ),
    lessonRuns: runs.map(({ conceptId, status, retryAfter, haltedAt }) => ({
      conceptId,
      status,
      retryAfter,
      haltedAt,
    })),
    remediationFlags: flags.flatMap((flag) =>
      flag.targetPrereqId
        ? [{ conceptId: flag.conceptId, targetPrereqId: flag.targetPrereqId }]
        : [],
    ),
    placedOut,
  };
}
