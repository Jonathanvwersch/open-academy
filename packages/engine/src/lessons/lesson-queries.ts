import type { LessonStore } from '../store/lesson-store.js';

export async function listProblemsByPoint(store: LessonStore, learnerId: string, runId: string) {
  return (await store.listLessonProblems(learnerId, runId)).sort(
    (left, right) =>
      left.servedAt.getTime() - right.servedAt.getTime() ||
      (left.knowledgePointId < right.knowledgePointId
        ? -1
        : left.knowledgePointId > right.knowledgePointId
          ? 1
          : 0) ||
      left.round - right.round,
  );
}
