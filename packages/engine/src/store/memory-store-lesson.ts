import type { LessonProblem, LessonQuizAttempt } from './lesson-store.js';
import type { MemoryStoreContext, MemoryStoreMethods } from './memory-store-state.js';
import { applyPatch, compare, type LearnerState } from './memory-store-state.js';

export function memoryLessonStore({
  data,
  ids,
  assertOpen,
  markWrite,
  stateFor,
  assertAttemptExists,
}: MemoryStoreContext) {
  function deleteQuizRows(
    learnerId: string,
    runId: string,
    { itemIds, attemptIds }: { itemIds?: readonly string[]; attemptIds?: readonly string[] },
  ) {
    assertOpen();
    const state = data.learners.get(learnerId);
    if (!state) return;
    for (const [id, item] of state.lessonQuizItems) {
      if (state.lessonQuizAttempts.get(item.quizAttemptId)?.runId !== runId) continue;
      if (itemIds?.includes(id) || attemptIds?.includes(item.quizAttemptId)) {
        state.lessonQuizItems.delete(id);
        markWrite(learnerId);
      }
    }
    for (const id of attemptIds ?? []) {
      if (state.lessonQuizAttempts.get(id)?.runId !== runId) continue;
      state.lessonQuizAttempts.delete(id);
      markWrite(learnerId);
    }
  }

  function assertUniqueProblem(state: LearnerState, row: LessonProblem) {
    if (
      [...state.lessonProblems.values()].some(
        (other) =>
          other.id !== row.id &&
          other.runId === row.runId &&
          other.knowledgePointId === row.knowledgePointId &&
          other.round === row.round &&
          other.position === row.position,
      )
    )
      throw new Error('Lesson problem position already exists');
  }

  function assertUniqueQuiz(state: LearnerState, row: LessonQuizAttempt) {
    if (row.score !== null && !(row.score >= 0 && row.score <= 1)) {
      throw new Error('Lesson quiz score is out of range');
    }
    if (
      [...state.lessonQuizAttempts.values()].some(
        (other) =>
          other.id !== row.id && other.runId === row.runId && other.attemptNo === row.attemptNo,
      )
    )
      throw new Error('Lesson quiz attempt already exists');
  }

  return {
    async listLessonRuns(learnerId) {
      assertOpen();
      return structuredClone([...(data.learners.get(learnerId)?.lessonRuns.values() ?? [])]);
    },
    async getLessonRun(learnerId, key) {
      assertOpen();
      const state = data.learners.get(learnerId);
      if (!state) return;
      const run =
        'runId' in key
          ? state.lessonRuns.get(key.runId)
          : [...state.lessonRuns.values()].find(({ conceptId }) => conceptId === key.conceptId);
      if (run && 'conceptId' in key && key.quizItemId !== undefined) {
        const item = state.lessonQuizItems.get(key.quizItemId);
        if (!item || state.lessonQuizAttempts.get(item.quizAttemptId)?.runId !== run.id) return;
      }
      return structuredClone(run);
    },
    async lockLessonProblem(learnerId, conceptId, problemId) {
      assertOpen();
      const state = data.learners.get(learnerId);
      const problem = state?.lessonProblems.get(problemId);
      const run = problem && state?.lessonRuns.get(problem.runId);
      if (!run || !problem || run.conceptId !== conceptId) return;
      return structuredClone({ run, problem });
    },
    async insertLessonRunIfAbsent(learnerId, input) {
      assertOpen();
      const state = stateFor(learnerId);
      if ([...state.lessonRuns.values()].some(({ conceptId }) => input.conceptId === conceptId))
        return;
      const row = structuredClone({ ...input, id: `lesson-run-${++ids.lessonRunCount}` });
      state.lessonRuns.set(row.id, row);
      markWrite(learnerId);
      return structuredClone(row);
    },
    async patchLessonRun(learnerId, runId, patch) {
      assertOpen();
      const state = stateFor(learnerId);
      const row = state.lessonRuns.get(runId);
      if (!row) throw new Error('Lesson run not found');
      const next = applyPatch(row, patch);
      state.lessonRuns.set(runId, next);
      markWrite(learnerId);
      return structuredClone(next);
    },
    async listLessonProblems(learnerId, runId) {
      assertOpen();
      return structuredClone(
        [...(data.learners.get(learnerId)?.lessonProblems.values() ?? [])]
          .filter((row) => row.runId === runId)
          .sort(
            (left, right) =>
              left.servedAt.getTime() - right.servedAt.getTime() ||
              left.position - right.position ||
              compare(left.id, right.id),
          ),
      );
    },
    async insertLessonProblem(learnerId, runId, problem) {
      assertOpen();
      const state = stateFor(learnerId);
      if (!state.lessonRuns.has(runId)) throw new Error('Lesson run not found');
      assertAttemptExists(problem.attemptId);
      const row = structuredClone({
        applicationCheck: false,
        ...problem,
        runId,
        id: `lesson-problem-${++ids.lessonProblemCount}`,
      });
      assertUniqueProblem(state, row);
      state.lessonProblems.set(row.id, row);
      markWrite(learnerId);
      return structuredClone(row);
    },
    async patchLessonProblem(learnerId, runId, problemId, patch) {
      assertOpen();
      const state = data.learners.get(learnerId);
      const row = state?.lessonProblems.get(problemId);
      if (!state || !row || row.runId !== runId) return;
      const next = applyPatch(row, patch);
      assertAttemptExists(next.attemptId);
      assertUniqueProblem(state, next);
      state.lessonProblems.set(problemId, next);
      markWrite(learnerId);
    },
    async deleteLessonProblems(learnerId, runId, problemIds) {
      assertOpen();
      const state = data.learners.get(learnerId);
      for (const id of problemIds) {
        if (state?.lessonProblems.get(id)?.runId !== runId) continue;
        state.lessonProblems.delete(id);
        markWrite(learnerId);
      }
    },
    async readLessonQuiz(learnerId, runId) {
      assertOpen();
      const state = data.learners.get(learnerId);
      const quizAttempts = [...(state?.lessonQuizAttempts.values() ?? [])]
        .filter((row) => row.runId === runId)
        .sort((left, right) => left.attemptNo - right.attemptNo);
      const items = [...(state?.lessonQuizItems.values() ?? [])];
      const quizItems = quizAttempts.flatMap(({ id }) =>
        items
          .filter((row) => row.quizAttemptId === id)
          .sort((left, right) => left.position - right.position || compare(left.id, right.id)),
      );
      return structuredClone({ quizAttempts, quizItems });
    },
    async insertLessonQuiz(learnerId, runId, attempt, items) {
      assertOpen();
      const state = stateFor(learnerId);
      if (!state.lessonRuns.has(runId)) throw new Error('Lesson run not found');
      const row = structuredClone({
        ...attempt,
        runId,
        id: `lesson-quiz-${++ids.lessonQuizCount}`,
      });
      assertUniqueQuiz(state, row);
      state.lessonQuizAttempts.set(row.id, row);
      markWrite(learnerId);
      if (new Set(items.map(({ position }) => position)).size !== items.length) {
        throw new Error('Lesson quiz item position already exists');
      }
      const inserted = items.map((item) => {
        assertAttemptExists(item.attemptId);
        const id = `lesson-quiz-item-${++ids.lessonQuizItemCount}`;
        if ([...data.learners.values()].some(({ lessonQuizItems }) => lessonQuizItems.has(id))) {
          throw new Error('Lesson quiz item ID already exists');
        }
        return structuredClone({ ...item, quizAttemptId: row.id, id });
      });
      for (const item of inserted) state.lessonQuizItems.set(item.id, item);
      return structuredClone(row);
    },
    async patchLessonQuizAttempt(learnerId, runId, attemptId, patch) {
      assertOpen();
      const state = data.learners.get(learnerId);
      const row = state?.lessonQuizAttempts.get(attemptId);
      if (!state || !row || row.runId !== runId) return;
      const next = applyPatch(row, patch);
      assertUniqueQuiz(state, next);
      state.lessonQuizAttempts.set(attemptId, next);
      markWrite(learnerId);
    },
    async patchLessonQuizItem(learnerId, runId, itemId, { replacementId, ...patch }, expected) {
      assertOpen();
      const state = data.learners.get(learnerId);
      const row = state?.lessonQuizItems.get(itemId);
      if (!state || !row || state.lessonQuizAttempts.get(row.quizAttemptId)?.runId !== runId)
        return;
      if (expected?.unanswered && row.answeredAt !== null) return;
      if (
        replacementId &&
        replacementId !== itemId &&
        [...data.learners.values()].some(({ lessonQuizItems }) =>
          lessonQuizItems.has(replacementId),
        )
      ) {
        throw new Error('Lesson quiz item ID already exists');
      }
      const next = applyPatch(row, { ...patch, id: replacementId ?? itemId });
      assertAttemptExists(next.attemptId);
      if (
        [...state.lessonQuizItems.values()].some(
          (other) =>
            other.id !== itemId &&
            other.quizAttemptId === next.quizAttemptId &&
            other.position === next.position,
        )
      )
        throw new Error('Lesson quiz item position already exists');
      state.lessonQuizItems.delete(itemId);
      state.lessonQuizItems.set(next.id, next);
      markWrite(learnerId);
      return structuredClone(next);
    },
    async deleteLessonQuizRows(learnerId, runId, query) {
      deleteQuizRows(learnerId, runId, query);
    },
    async clearTopicProgress(learnerId, conceptId) {
      assertOpen();
      const state = data.learners.get(learnerId);
      if (!state) return;
      state.events = state.events.filter((event) => event.conceptId !== conceptId);
      for (const [id, mastery] of state.mastery) {
        if (mastery.conceptId === conceptId) state.mastery.delete(id);
      }
      const cardIds = new Set<string>();
      for (const [id, card] of state.cards) {
        if (card.conceptId !== conceptId) continue;
        cardIds.add(card.id);
        state.cards.delete(id);
      }
      state.reviewLogs = state.reviewLogs.filter(({ cardId }) => !cardIds.has(cardId));
      for (const [id, run] of state.lessonRuns) {
        if (run.conceptId !== conceptId) continue;
        for (const [problemId, problem] of state.lessonProblems) {
          if (problem.runId === id) state.lessonProblems.delete(problemId);
        }
        const attemptIds = [...state.lessonQuizAttempts.values()]
          .filter(({ runId }) => runId === id)
          .map(({ id }) => id);
        deleteQuizRows(learnerId, id, { attemptIds });
        state.lessonRuns.delete(id);
      }
      for (const [id, flag] of state.flags) {
        if (flag.conceptId === conceptId || flag.targetPrereqId === conceptId)
          state.flags.delete(id);
      }
      markWrite(learnerId);
    },
    async listCourseLessonProblems(learnerId, runIds) {
      assertOpen();
      const state = data.learners.get(learnerId);
      if (!state || !runIds.length) return [];
      return structuredClone(
        [...state.lessonProblems.values()]
          .filter(({ runId }) => runIds.includes(runId) && state.lessonRuns.has(runId))
          .sort(
            (a, b) =>
              compare(
                state.lessonRuns.get(a.runId)?.conceptId ?? '',
                state.lessonRuns.get(b.runId)?.conceptId ?? '',
              ) ||
              a.servedAt.getTime() - b.servedAt.getTime() ||
              compare(a.knowledgePointId, b.knowledgePointId) ||
              a.round - b.round ||
              a.position - b.position,
          ),
      );
    },
  } satisfies MemoryStoreMethods;
}
