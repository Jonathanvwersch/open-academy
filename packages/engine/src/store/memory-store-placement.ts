import {
  applyPatch,
  type MemoryStoreContext,
  type MemoryStoreMethods,
} from './memory-store-state.js';

export function memoryPlacementStore({
  data,
  ids,
  assertOpen,
  markWrite,
  stateFor,
  matchingFlags,
  assertAttemptExists,
}: MemoryStoreContext) {
  return {
    async listDiagnosticRuns(learnerId, { id, courseId, status }) {
      assertOpen();
      return structuredClone(
        [...(data.learners.get(learnerId)?.diagnosticRuns.values() ?? [])]
          .filter(
            (run) =>
              (id === undefined || run.id === id) &&
              (courseId === undefined || run.courseId === courseId) &&
              (status === undefined || run.status === status),
          )
          .sort((left, right) => right.startedAt.getTime() - left.startedAt.getTime()),
      );
    },
    async insertDiagnosticRun(learnerId, run) {
      assertOpen();
      const courseId = (run.state as { courseId?: unknown } | null)?.courseId;
      const row = structuredClone({
        ...run,
        id: `diagnostic-${++ids.diagnosticCount}`,
        courseId: typeof courseId === 'string' ? courseId : null,
      });
      stateFor(learnerId).diagnosticRuns.set(row.id, row);
      markWrite(learnerId);
      return structuredClone(row);
    },
    async patchDiagnosticRun(learnerId, runId, patch) {
      assertOpen();
      const runs = data.learners.get(learnerId)?.diagnosticRuns;
      const current = runs?.get(runId);
      if (!runs || !current) return;
      const next = applyPatch(current, patch);
      const courseId = (next.state as { courseId?: unknown } | null)?.courseId;
      runs.set(runId, { ...next, courseId: typeof courseId === 'string' ? courseId : null });
      markWrite(learnerId);
    },
    async listPlacementGrants(learnerId, query = {}) {
      assertOpen();
      return structuredClone(
        [...(data.learners.get(learnerId)?.placementGrants.values() ?? [])].filter(
          (row) =>
            (query.conceptIds === undefined || query.conceptIds.includes(row.conceptId)) &&
            (query.state === undefined || query.state === row.state) &&
            !query.excludeReasons?.includes(row.reason),
        ),
      );
    },
    async insertPlacementGrantsOnce(learnerId, grants) {
      assertOpen();
      if (grants.length === 0) return;
      const { placementGrants } = stateFor(learnerId);
      const existing = new Set(
        [...placementGrants.values()].map(({ runId, conceptId }) =>
          JSON.stringify([runId, conceptId]),
        ),
      );
      const inserts = grants.filter(({ runId, conceptId }) => {
        const grantKey = JSON.stringify([runId, conceptId]);
        if (existing.has(grantKey)) return false;
        existing.add(grantKey);
        return true;
      });
      for (const row of inserts) {
        if (
          ![...data.learners.values()].some(({ diagnosticRuns }) => diagnosticRuns.has(row.runId))
        ) {
          throw new Error('Diagnostic run not found');
        }
        assertAttemptExists(row.confirmedByAttemptId);
        assertAttemptExists(row.withdrawnByAttemptId);
      }
      for (const row of inserts) {
        const id = `grant-${++ids.grantCount}`;
        placementGrants.set(id, structuredClone({ ...row, id }));
        markWrite(learnerId);
      }
    },
    async patchPlacementGrants(learnerId, { ids, conceptId, ifState }, patch) {
      assertOpen();
      const grants = data.learners.get(learnerId)?.placementGrants;
      if (!grants) return;
      for (const [id, row] of grants) {
        if (
          (ids !== undefined && !ids.includes(id)) ||
          (conceptId !== undefined && conceptId !== row.conceptId) ||
          (ifState !== undefined && ifState !== row.state)
        )
          continue;
        assertAttemptExists(patch.confirmedByAttemptId);
        assertAttemptExists(patch.withdrawnByAttemptId);
        grants.set(id, applyPatch(row, patch));
        markWrite(learnerId);
      }
    },
    async listRemediationFlags(learnerId, query) {
      assertOpen();
      return structuredClone(matchingFlags(learnerId, query));
    },
    async insertRemediationFlags(learnerId, flags) {
      assertOpen();
      if (!flags.length) return;
      const state = stateFor(learnerId);
      const rows = flags.map((flag) => {
        assertAttemptExists(flag.openedByAttemptId);
        return structuredClone({ ...flag, id: `flag-${++ids.flagCount}` });
      });
      for (const row of rows) state.flags.set(row.id, row);
      markWrite(learnerId);
    },
    async resolveRemediationFlags(learnerId, query, now) {
      assertOpen();
      if (query.status === 'resolved') return;
      for (const flag of matchingFlags(learnerId, { ...query, status: 'open' })) {
        flag.status = 'resolved';
        flag.resolvedAt = new Date(now);
        markWrite(learnerId);
      }
    },
    async listOpenRemediationFlags(learnerId) {
      assertOpen();
      return matchingFlags(learnerId, { status: 'open' }).map(
        ({ id, conceptId, targetPrereqId }) => ({ id, conceptId, targetPrereqId }),
      );
    },
    addRemediationFlag(learnerId, flag) {
      assertOpen();
      const { conceptId, targetPrereqId, createdAt = new Date(0) } = flag;
      const stored = { id: `flag-${++ids.flagCount}`, conceptId, targetPrereqId };
      stateFor(learnerId).flags.set(
        stored.id,
        structuredClone({
          ...stored,
          createdAt,
          status: 'open',
          openedByAttemptId: null,
          resolvedAt: null,
        }),
      );
      markWrite(learnerId);
      return structuredClone(stored);
    },
    resolveRemediationFlag(learnerId, id) {
      assertOpen();
      if (data.learners.get(learnerId)?.flags.delete(id)) markWrite(learnerId);
    },
  } satisfies MemoryStoreMethods;
}
