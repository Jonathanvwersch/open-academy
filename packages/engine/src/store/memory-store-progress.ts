import type { PaperProgressPatch, PaperProgressRecord } from './course-store.js';
import type { MemoryStoreContext, MemoryStoreMethods } from './memory-store-state.js';
import { compare } from './memory-store-state.js';

export function memoryProgressStore({ data, ids, assertOpen, markWrite }: MemoryStoreContext) {
  async function getPaperProgress(learnerId: string, paperId: string) {
    assertOpen();
    const saved = data.paperProgress.get(learnerId)?.get(paperId);
    if (saved) return structuredClone(saved);
    const projection = data.schedulerProjections
      .get(learnerId)
      ?.paperProgress.find((row) => row.paperId === paperId);
    return projection
      ? {
          userId: learnerId,
          paperId,
          lastPage: 1,
          notes: {},
          summary: null,
          summaryJudgement: null,
          completedAt: structuredClone(projection.completedAt),
          updatedAt: structuredClone(projection.completedAt ?? new Date(0)),
        }
      : undefined;
  }

  return {
    async listProjectProgress(learnerId) {
      assertOpen();
      return structuredClone(
        [...(data.schedulerProjections.get(learnerId)?.projectProgress ?? [])].sort((a, b) =>
          compare(a.projectId, b.projectId),
        ),
      );
    },
    async setProjectProgress(learnerId, { projectId, status, completedAt }) {
      assertOpen();
      const progress = data.projectProgress.get(learnerId) ?? new Map();
      progress.set(projectId, { status, completedAt: structuredClone(completedAt) });
      data.projectProgress.set(learnerId, progress);
      const projection = data.schedulerProjections.get(learnerId) ?? { paperProgress: [] };
      data.schedulerProjections.set(learnerId, {
        ...projection,
        projectProgress: [
          ...(projection.projectProgress ?? []).filter((row) => row.projectId !== projectId),
          { projectId, status },
        ].sort((left, right) => compare(left.projectId, right.projectId)),
      });
      markWrite(learnerId);
    },
    async listProjectSubmissions(learnerId, query = {}) {
      assertOpen();
      return structuredClone(
        (data.projectSubmissions.get(learnerId) ?? [])
          .filter((row) => query.projectId === undefined || row.projectId === query.projectId)
          .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime())
          .slice(0, query.limit),
      );
    },
    async addProjectSubmission(learnerId, submission) {
      assertOpen();
      const row = structuredClone({
        ...submission,
        id: `project-submission-${++ids.projectSubmissionCount}`,
        userId: learnerId,
      });
      data.projectSubmissions.set(learnerId, [
        row,
        ...(data.projectSubmissions.get(learnerId) ?? []),
      ]);
      markWrite(learnerId);
      return structuredClone(row);
    },
    async listPaperProgress(learnerId) {
      assertOpen();
      const rows = new Map(
        (data.schedulerProjections.get(learnerId)?.paperProgress ?? []).map((row) => [
          row.paperId,
          row,
        ]),
      );
      for (const row of data.paperProgress.get(learnerId)?.values() ?? []) {
        rows.set(row.paperId, { paperId: row.paperId, completedAt: row.completedAt });
      }
      return structuredClone([...rows.values()].sort((a, b) => compare(a.paperId, b.paperId)));
    },
    getPaperProgress,
    async savePaperProgress(learnerId, patch: PaperProgressPatch) {
      assertOpen();
      const rows = data.paperProgress.get(learnerId) ?? new Map();
      const existing = await getPaperProgress(learnerId, patch.paperId);
      const saved: PaperProgressRecord = structuredClone({
        userId: learnerId,
        paperId: patch.paperId,
        lastPage: patch.lastPage ?? existing?.lastPage ?? 1,
        notes: { ...(existing?.notes ?? {}), ...(patch.notes ?? {}) },
        summary: patch.summary !== undefined ? patch.summary : (existing?.summary ?? null),
        summaryJudgement:
          patch.summaryJudgement !== undefined
            ? patch.summaryJudgement
            : (existing?.summaryJudgement ?? null),
        completedAt:
          patch.completedAt !== undefined ? patch.completedAt : (existing?.completedAt ?? null),
        updatedAt: patch.updatedAt,
      });
      rows.set(patch.paperId, saved);
      data.paperProgress.set(learnerId, rows);
      const projection = data.schedulerProjections.get(learnerId) ?? { paperProgress: [] };
      data.schedulerProjections.set(learnerId, {
        ...projection,
        paperProgress: [
          ...(projection.paperProgress ?? []).filter((row) => row.paperId !== patch.paperId),
          { paperId: patch.paperId, completedAt: saved.completedAt },
        ].sort((left, right) => compare(left.paperId, right.paperId)),
      });
      markWrite(learnerId);
      return structuredClone(saved);
    },
  } satisfies MemoryStoreMethods;
}
