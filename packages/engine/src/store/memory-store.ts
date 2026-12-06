import type { FlagQuery } from './lesson-store.js';
import { memoryAccountStore } from './memory-store-account.js';
import { memoryLessonStore } from './memory-store-lesson.js';
import { memoryPlacementStore } from './memory-store-placement.js';
import { memoryProgressStore } from './memory-store-progress.js';
import { memoryReviewStore } from './memory-store-review.js';
import { memorySessionStore } from './memory-store-session.js';
import type {
  IdCounters,
  LearnerState,
  MemoryLearnerStore,
  MemorySeed,
  StoreState,
} from './memory-store-state.js';
import { LearnerSnapshots } from './memory-store-state.js';
import { memoryTimedQuizStore } from './memory-store-timed-quiz.js';
import { memoryTutoringStore } from './memory-store-tutoring.js';

export function memoryStore(seed: MemorySeed = {}): MemoryLearnerStore {
  return scopedStore(
    {
      learners: new LearnerSnapshots(),
      settings: structuredClone(new Map(seed.settings)),
      hints: structuredClone(new Map(seed.hints)),
      projectSubmissions: structuredClone(new Map(seed.projectSubmissions)),
      paperProgress: new Map(),
      revisions: new Map(),
      schedulerProjections: structuredClone(new Map(seed.schedulerProjections)),
    },
    {
      cardCount: 0,
      masteryEventCount: 0,
      reviewLogCount: 0,
      hintEventCount: 0,
      diagnosticCount: 0,
      grantCount: 0,
      flagCount: 0,
      xpCount: 0,
      sessionCount: 0,
      activityCount: 0,
      projectSubmissionCount: 0,
      seededSubmissionIds: new Set(
        Array.from(seed.projectSubmissions?.values() ?? []).flatMap((rows) =>
          rows.map((row) => row.id),
        ),
      ),
      lessonRunCount: 0,
      lessonProblemCount: 0,
      lessonQuizCount: 0,
      lessonQuizItemCount: 0,
      timedQuizCount: 0,
    },
  );
}

function scopedStore(
  data: StoreState,
  ids: IdCounters,
  assertOpen: () => void = () => {},
): MemoryLearnerStore {
  let pending = Promise.resolve();
  function markWrite(learnerId: string) {
    data.revisions.set(learnerId, (data.revisions.get(learnerId) ?? 0) + 1);
  }
  function stateFor(learnerId: string): LearnerState {
    let state = data.learners.get(learnerId);
    if (!state) {
      state = {
        reviewPausedUntil: null,
        studyMemories: new Map(),
        tutoringOverrides: new Map(),
        mastery: new Map(),
        topicSpeed: new Map(),
        events: [],
        cards: new Map(),
        reviewLogs: [],
        diagnosticRuns: new Map(),
        placementGrants: new Map(),
        flags: new Map(),
        attempts: [],
        xpEvents: new Map(),
        enrollments: new Map(),
        sessions: new Map(),
        activities: new Map(),
        lessonRuns: new Map(),
        lessonProblems: new Map(),
        lessonQuizAttempts: new Map(),
        lessonQuizItems: new Map(),
        timedQuizRuns: new Map(),
        timedQuizItems: new Map(),
      };
      data.learners.set(learnerId, state);
    }
    return state;
  }

  function matchingFlags(learnerId: string, query: FlagQuery) {
    const state = data.learners.get(learnerId);
    const excluded =
      query.excludeOpenedByActivityId === undefined
        ? undefined
        : new Set(
            [...data.learners.values()].flatMap(({ attempts }) =>
              attempts
                .filter(({ activityId }) => activityId === query.excludeOpenedByActivityId)
                .map(({ id }) => id),
            ),
          );
    return [...(state?.flags.values() ?? [])].filter(
      (flag) =>
        (query.conceptId === undefined || query.conceptId === flag.conceptId) &&
        (query.status === undefined || query.status === flag.status) &&
        (query.targetPrereqIds === undefined ||
          (flag.targetPrereqId !== null && query.targetPrereqIds.includes(flag.targetPrereqId))) &&
        (flag.openedByAttemptId === null || !excluded?.has(flag.openedByAttemptId)),
    );
  }

  function assertAttemptExists(id: string | null | undefined) {
    if (id == null) return;
    if ([...data.learners.values()].some(({ attempts }) => attempts.some((row) => row.id === id)))
      return;
    throw new Error('Attempt not found');
  }

  const context = {
    data,
    ids,
    assertOpen,
    markWrite,
    stateFor,
    matchingFlags,
    assertAttemptExists,
  };

  return {
    async transaction(fn) {
      assertOpen();
      const run = async () => {
        assertOpen();
        const original = new Map(data.revisions);
        const snapshot: StoreState = {
          learners: data.learners.fork(),
          settings: new Map(data.settings),
          hints: new Map(data.hints),
          projectSubmissions: new Map(data.projectSubmissions),
          paperProgress: new Map(data.paperProgress),
          revisions: new Map(original),
          schedulerProjections: new Map(data.schedulerProjections),
        };
        let open = true;
        const tx = scopedStore(snapshot, ids, () => {
          if (!open) throw new Error('This memory store transaction is closed.');
          assertOpen();
        });
        const result = await (async () => {
          try {
            return await fn(tx as typeof this);
          } finally {
            open = false;
          }
        })();
        assertOpen();
        const changed = new Set<string>();
        for (const [learnerId, revision] of snapshot.revisions) {
          if (revision === original.get(learnerId)) continue;
          if (data.revisions.get(learnerId) !== original.get(learnerId)) {
            throw new Error('Learner state changed outside this transaction.');
          }
          changed.add(learnerId);
        }
        if (changed.size) {
          const attemptIds = new Set<string>();
          for (const [learnerId, state] of data.learners.entries()) {
            if (changed.has(learnerId)) continue;
            for (const attempt of state.attempts) attemptIds.add(attempt.id);
          }
          for (const learnerId of changed) {
            if (snapshot.learners.get(learnerId)?.attempts.some(({ id }) => attemptIds.has(id))) {
              throw new Error('An attempt already exists with this ID.');
            }
          }
        }
        for (const learnerId of changed) {
          const state = snapshot.learners.get(learnerId);
          if (state) data.learners.set(learnerId, state);
          const settings = snapshot.settings.get(learnerId);
          if (settings) data.settings.set(learnerId, settings);
          const hints = snapshot.hints.get(learnerId);
          if (hints) data.hints.set(learnerId, hints);
          if (snapshot.projectSubmissions.has(learnerId)) {
            data.projectSubmissions.set(
              learnerId,
              snapshot.projectSubmissions.get(learnerId) ?? [],
            );
          }
          if (snapshot.paperProgress.has(learnerId)) {
            data.paperProgress.set(learnerId, snapshot.paperProgress.get(learnerId) ?? new Map());
          }
          if (snapshot.schedulerProjections.has(learnerId)) {
            data.schedulerProjections.set(
              learnerId,
              snapshot.schedulerProjections.get(learnerId) ?? { paperProgress: [] },
            );
          }
          data.revisions.set(learnerId, snapshot.revisions.get(learnerId) ?? 0);
        }
        return result;
      };
      const result = pending.then(run);
      pending = result.then(
        () => undefined,
        () => undefined,
      );
      return result;
    },
    async lockLearner(learnerId) {
      assertOpen();
      data.settings.get(learnerId);
    },
    ...memoryTutoringStore({ data, stateFor, markWrite, assertOpen }),
    ...memoryAccountStore(context),
    ...memoryReviewStore(context),
    ...memoryTimedQuizStore(context),
    ...memoryPlacementStore(context),
    ...memorySessionStore(context),
    ...memoryLessonStore(context),
    ...memoryProgressStore(context),
  };
}
