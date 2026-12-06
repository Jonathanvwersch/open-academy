import { collectTimedQuizItemKeys, type TimedQuizRun } from './flow-store.js';
import type { MemoryStoreContext, MemoryStoreMethods } from './memory-store-state.js';
import { applyPatch } from './memory-store-state.js';

function compareFinalizedRuns(left: TimedQuizRun, right: TimedQuizRun) {
  return (
    (left.finalizedAt?.getTime() ?? Infinity) - (right.finalizedAt?.getTime() ?? Infinity) ||
    left.startedAt.getTime() - right.startedAt.getTime() ||
    left.seed - right.seed
  );
}

export function memoryTimedQuizStore({
  data,
  ids,
  assertOpen,
  markWrite,
  stateFor,
}: MemoryStoreContext) {
  function checkTimedQuizRun(learnerId: string, run: TimedQuizRun) {
    const runs = data.learners.get(learnerId)?.timedQuizRuns;
    if (
      run.finalizedAt === null &&
      [...(runs?.values() ?? [])].some((other) => other.id !== run.id && other.finalizedAt === null)
    )
      throw new Error('An active timed quiz already exists.');
    if (run.retakeOf !== null) {
      const allRuns = [...data.learners.values()].flatMap((state) => [
        ...state.timedQuizRuns.values(),
      ]);
      if (!allRuns.some(({ id }) => id === run.retakeOf) && run.id !== run.retakeOf) {
        throw new Error('Original timed quiz not found.');
      }
      if (allRuns.some((other) => other.id !== run.id && other.retakeOf === run.retakeOf)) {
        throw new Error('A retake already exists.');
      }
    }
    checkTimedQuizActivity(run.activityId);
  }

  function checkTimedQuizActivity(activityId: string | null) {
    if (
      activityId !== null &&
      ![...data.learners.values()].some((state) => state.activities.has(activityId))
    )
      throw new Error('Timed quiz activity not found.');
  }

  return {
    async finalizedQuizSummary(learnerId, through) {
      assertOpen();
      let count = 0;
      let latest: TimedQuizRun | undefined;
      for (const run of data.learners.get(learnerId)?.timedQuizRuns.values() ?? []) {
        if (run.retakeOf !== null || run.finalizedAt === null || run.finalizedAt > through)
          continue;
        count++;
        if (!latest || compareFinalizedRuns(latest, run) <= 0) latest = run;
      }
      return {
        count,
        latest:
          latest &&
          structuredClone({
            score: latest.score,
            difficulty: latest.difficulty,
            finalizedAt: latest.finalizedAt,
          }),
      };
    },
    async listTimedQuizRuns(
      learnerId,
      {
        id,
        activityId,
        activityIds,
        retakeOf,
        active,
        original,
        finalizedThrough,
        latestFinalized,
      },
    ) {
      assertOpen();
      const rows = [...(data.learners.get(learnerId)?.timedQuizRuns.values() ?? [])].filter(
        (run) =>
          (id === undefined || run.id === id) &&
          (activityId === undefined || run.activityId === activityId) &&
          (activityIds === undefined ||
            (run.activityId !== null && activityIds.includes(run.activityId))) &&
          (retakeOf === undefined || run.retakeOf === retakeOf) &&
          (!active || run.finalizedAt === null) &&
          (!original || run.retakeOf === null) &&
          (!latestFinalized || run.finalizedAt !== null) &&
          (finalizedThrough === undefined ||
            (run.finalizedAt !== null && run.finalizedAt <= finalizedThrough)),
      );
      if (original || latestFinalized) rows.sort(compareFinalizedRuns);
      return structuredClone(latestFinalized ? rows.slice(-1) : rows);
    },
    async listTimedQuizItems(learnerId, runIds) {
      assertOpen();
      const items = data.learners.get(learnerId)?.timedQuizItems;
      return structuredClone(
        [...new Set(runIds)]
          .flatMap((runId) => items?.get(runId) ?? [])
          .sort((left, right) => left.position - right.position),
      );
    },
    async listTimedQuizItemKeys(learnerId, runIds) {
      assertOpen();
      const items = data.learners.get(learnerId)?.timedQuizItems;
      return collectTimedQuizItemKeys(
        [...new Set(runIds)].flatMap((runId) =>
          (items?.get(runId) ?? []).map(({ conceptId, position, question, reserve, correct }) => ({
            runId,
            conceptId,
            position,
            questionKey: question.key,
            reserveKey: reserve?.key ?? null,
            previousKeys: [...(question.previousKeys ?? [])],
            withdrawn: question.withdrawn === true,
            correct,
          })),
        ),
      );
    },
    async insertTimedQuiz(learnerId, run, items) {
      assertOpen();
      const row = structuredClone({ ...run, id: `timed-quiz-${++ids.timedQuizCount}` });
      checkTimedQuizRun(learnerId, row);
      if (new Set(items.map(({ position }) => position)).size !== items.length) {
        throw new Error('A timed quiz item already exists at this position.');
      }
      for (const item of items) checkTimedQuizActivity(item.followUpActivityId);
      const state = stateFor(learnerId);
      state.timedQuizRuns.set(row.id, row);
      state.timedQuizItems.set(
        row.id,
        structuredClone(items.map((item) => ({ ...item, runId: row.id }))),
      );
      markWrite(learnerId);
      return structuredClone(row);
    },
    async patchTimedQuizRun(learnerId, runId, patch) {
      assertOpen();
      const runs = data.learners.get(learnerId)?.timedQuizRuns;
      const current = runs?.get(runId);
      if (!runs || !current) throw new Error('Timed quiz run not found.');
      const next = applyPatch(current, patch);
      checkTimedQuizRun(learnerId, next);
      runs.set(runId, next);
      markWrite(learnerId);
      return structuredClone(next);
    },
    async patchTimedQuizItem(learnerId, runId, position, patch) {
      assertOpen();
      const items = data.learners.get(learnerId)?.timedQuizItems.get(runId);
      const index = items?.findIndex((item) => item.position === position) ?? -1;
      if (!items || index < 0) return;
      const next = applyPatch(items[index], patch);
      checkTimedQuizActivity(next.followUpActivityId);
      items[index] = next;
      markWrite(learnerId);
    },
    async linkTimedQuizFollowUps(learnerId, conceptIds, activityId) {
      assertOpen();
      const state = data.learners.get(learnerId);
      if (!state) return;
      const pending = [...state.timedQuizRuns.values()]
        .filter((run) => run.finalizedAt !== null)
        .flatMap((run) => state.timedQuizItems.get(run.id) ?? [])
        .filter(
          (item) =>
            item.followUp &&
            item.followUpActivityId === null &&
            conceptIds.includes(item.conceptId),
        );
      if (!pending.length) return;
      checkTimedQuizActivity(activityId);
      for (const item of pending) item.followUpActivityId = activityId;
      markWrite(learnerId);
    },
  } satisfies MemoryStoreMethods;
}
