import { startOfNextCalendarDay } from '../memory/fsrs.js';
import { SCHEDULER_CONFIG } from '../planner/config.js';
import { multistepIdOf } from '../planner/weekday-multisteps.js';
import { localDateKey } from '../progress/xp.js';
import { compareCompletedActivities } from './course-store.js';
import type { MemoryStoreContext, MemoryStoreMethods } from './memory-store-state.js';
import { compare, compareAttempts, type Hint } from './memory-store-state.js';
import type { ActivityQuery, SchedulerFacts } from './session-store.js';

function jsonWithSortedKeys(value: unknown) {
  return JSON.stringify(value, (_, item) =>
    item && typeof item === 'object' && !Array.isArray(item)
      ? Object.fromEntries(
          Object.keys(item)
            .sort()
            .map((key) => [key, item[key]]),
        )
      : item,
  );
}

export function memorySessionStore({
  data,
  ids,
  assertOpen,
  markWrite,
  stateFor,
  matchingFlags,
}: MemoryStoreContext) {
  function matchingActivities(learnerId: string, query: ActivityQuery) {
    return [...(data.learners.get(learnerId)?.activities.values() ?? [])].filter(
      (row) =>
        (!query.ids || query.ids.includes(row.id)) &&
        (!query.sessionIds || query.sessionIds.includes(row.sessionId)) &&
        (!query.statuses || query.statuses.includes(row.status)) &&
        (query.conceptId === undefined || row.conceptId === query.conceptId),
    );
  }

  return {
    async listSessions(learnerId, query) {
      assertOpen();
      return structuredClone(
        [...(data.learners.get(learnerId)?.sessions.values() ?? [])]
          .filter(
            (row) =>
              (!query.ids || query.ids.includes(row.id)) &&
              (query.status === undefined || row.status === query.status) &&
              (!query.localDay ||
                (row.startedAt !== null &&
                  localDateKey(row.startedAt, query.localDay.timeZone) === query.localDay.date)),
          )
          .sort(
            (left, right) =>
              (right.startedAt?.getTime() ?? Infinity) - (left.startedAt?.getTime() ?? Infinity),
          )
          .slice(0, query.limit),
      );
    },
    async lockSession(learnerId, sessionId) {
      assertOpen();
      return structuredClone(data.learners.get(learnerId)?.sessions.get(sessionId));
    },
    async insertSession(learnerId, session) {
      assertOpen();
      const row = structuredClone({ ...session, id: `session-${++ids.sessionCount}` });
      stateFor(learnerId).sessions.set(row.id, row);
      markWrite(learnerId);
      return structuredClone(row);
    },
    async patchSessions(learnerId, query, patch) {
      assertOpen();
      const edit = Object.fromEntries(
        Object.entries(patch).filter(([, value]) => value !== undefined),
      );
      if (!Object.keys(edit).length) return;
      for (const row of data.learners.get(learnerId)?.sessions.values() ?? []) {
        if (
          (!query.ids || query.ids.includes(row.id)) &&
          (query.status === undefined || row.status === query.status)
        ) {
          Object.assign(row, structuredClone(edit));
          markWrite(learnerId);
        }
      }
    },
    async listActivities(learnerId, query) {
      assertOpen();
      return structuredClone(
        matchingActivities(learnerId, query).sort(
          (left, right) => compare(left.sessionId, right.sessionId) || left.idx - right.idx,
        ),
      );
    },
    async insertActivities(learnerId, sessionId, rows) {
      assertOpen();
      if (!rows.length) return [];
      const state = data.learners.get(learnerId);
      if (!state?.sessions.has(sessionId)) throw new Error('Session not found.');
      const indices = new Set(
        matchingActivities(learnerId, { sessionIds: [sessionId] }).map(({ idx }) => idx),
      );
      for (const { idx } of rows) {
        if (indices.has(idx)) throw new Error('An activity already exists at this session index.');
        indices.add(idx);
      }
      const stored = rows.map((row) =>
        structuredClone({
          ...row,
          sessionId,
          id: `activity-${++ids.activityCount}`,
        }),
      );
      for (const row of stored) state.activities.set(row.id, row);
      markWrite(learnerId);
      return structuredClone(stored);
    },
    async moveActivities(learnerId, from, to, ids) {
      assertOpen();
      const rows = matchingActivities(learnerId, { sessionIds: [from], ids });
      const occupied = matchingActivities(learnerId, { sessionIds: [to] });
      if (
        !data.learners.get(learnerId)?.sessions.has(to) ||
        rows.length !== ids.length ||
        rows.some((row) => occupied.some((other) => other.idx === row.idx))
      )
        throw new Error('Unable to move session activities');
      for (const row of rows) row.sessionId = to;
      markWrite(learnerId);
    },
    async patchActivities(learnerId, query, patch, expected) {
      assertOpen();
      const edit = Object.fromEntries(
        Object.entries(patch).filter(([, value]) => value !== undefined),
      );
      if (!Object.keys(edit).length) return [];
      const rows = matchingActivities(learnerId, query).filter(
        (row) =>
          (!expected?.statuses || expected.statuses.includes(row.status)) &&
          (expected?.reason === undefined ||
            jsonWithSortedKeys(expected.reason) === jsonWithSortedKeys(row.reason)) &&
          (!expected?.exerciseIds ||
            (expected.exerciseIds.length === row.exerciseIds.length &&
              expected.exerciseIds.every((id, i) => id === row.exerciseIds[i]))),
      );
      if (patch.idx !== undefined) {
        const seen = new Set<string>();
        for (const row of data.learners.get(learnerId)?.activities.values() ?? []) {
          const index = JSON.stringify([row.sessionId, rows.includes(row) ? patch.idx : row.idx]);
          if (seen.has(index)) throw new Error('An activity already exists at this session index.');
          seen.add(index);
        }
      }
      for (const row of rows) Object.assign(row, structuredClone(edit));
      if (rows.length) markWrite(learnerId);
      return structuredClone(rows);
    },
    async deleteActivities(learnerId, query) {
      assertOpen();
      const deleted = new Set(matchingActivities(learnerId, query).map(({ id }) => id));
      if (!deleted.size) return;
      const state = stateFor(learnerId);
      for (const id of deleted) state.activities.delete(id);
      markWrite(learnerId);
      for (const [owner, learner] of data.learners.mutableEntries()) {
        for (const run of learner.timedQuizRuns.values()) {
          if (run.activityId === null || !deleted.has(run.activityId)) continue;
          run.activityId = null;
          markWrite(owner);
        }
        for (const items of learner.timedQuizItems.values()) {
          for (const item of items) {
            if (item.followUpActivityId === null || !deleted.has(item.followUpActivityId)) continue;
            item.followUpActivityId = null;
            markWrite(owner);
          }
        }
        for (const attempt of learner.attempts) {
          if (attempt.activityId === null || !deleted.has(attempt.activityId)) continue;
          attempt.activityId = null;
          markWrite(owner);
        }
      }
      const linksToDeletedActivity = ({ activityId }: Hint) =>
        activityId !== null && deleted.has(activityId);
      for (const [owner, hints] of data.hints) {
        if (!hints.some(linksToDeletedActivity)) continue;
        data.hints.set(
          owner,
          hints.map((hint) =>
            linksToDeletedActivity(hint) ? { ...hint, activityId: null } : hint,
          ),
        );
        markWrite(owner);
      }
    },
    async listCompletedActivities(learnerId, since) {
      assertOpen();
      const sessions = data.learners.get(learnerId)?.sessions;
      return structuredClone(
        matchingActivities(learnerId, { statuses: ['completed'] })
          .filter(({ completedAt }) => completedAt !== null && completedAt >= since)
          .map((activity) => ({
            activity,
            sessionStartedAt: sessions?.get(activity.sessionId)?.startedAt ?? null,
          }))
          .sort(compareCompletedActivities)
          .map(({ activity }) => activity),
      );
    },
    async readSchedulerFacts(learnerId, query) {
      assertOpen();
      const state = data.learners.get(learnerId);
      const projection = data.schedulerProjections.get(learnerId);
      const storedLessonRuns = [...(state?.lessonRuns.values() ?? [])];
      const storedConceptIds = new Set(storedLessonRuns.map(({ conceptId }) => conceptId));
      const lessonRuns = [
        ...(projection?.lessonRuns ?? []).filter(
          ({ conceptId }) => !storedConceptIds.has(conceptId),
        ),
        ...storedLessonRuns.map(({ conceptId, status, startedAt, retryAfter }) => ({
          conceptId,
          status,
          startedAt,
          retryAfter,
        })),
      ];
      const cards = await this.listReviewCards(learnerId);
      const cardConcepts = new Map(cards.map(({ id, conceptId }) => [id, conceptId]));
      const activityIds = new Map<string, string | null>();
      const exerciseLastSeen = new Map<string, Date>();
      for (const { id, activityId, exerciseId, createdAt } of state?.attempts ?? []) {
        activityIds.set(id, activityId);
        const previous = exerciseLastSeen.get(exerciseId);
        if (!previous || createdAt > previous) exerciseLastSeen.set(exerciseId, createdAt);
      }
      const learnMinutes = new Map<string | null, number>();
      const learnSince = new Date(query.now.getTime() - 7 * 86_400_000);
      for (const activity of state?.activities.values() ?? []) {
        if (
          activity.kind !== 'learn' ||
          activity.status !== 'completed' ||
          !activity.completedAt ||
          activity.completedAt < learnSince ||
          activity.completedAt > query.now
        )
          continue;
        learnMinutes.set(
          activity.conceptId,
          (learnMinutes.get(activity.conceptId) ?? 0) + activity.plannedMinutes,
        );
      }
      const logSince = new Date(query.now.getTime() - 36 * 60 * 60 * 1000);
      const logThrough = startOfNextCalendarDay(
        query.now,
        data.settings.get(learnerId)?.timeZone ?? 'UTC',
      );
      const reviewLogFacts: SchedulerFacts['reviewLogFacts'] = [];
      const completedReviewLogFacts: SchedulerFacts['completedReviewLogFacts'] = [];
      for (const log of state?.reviewLogs ?? []) {
        const conceptId = cardConcepts.get(log.cardId);
        if (conceptId === undefined || log.createdAt < logSince || log.createdAt >= logThrough)
          continue;
        if (log.fsrsLog.source !== 'mixed_quiz')
          reviewLogFacts.push({ conceptId, createdAt: log.createdAt });
        const activityId = log.attemptId ? activityIds.get(log.attemptId) : undefined;
        const activity = activityId ? state?.activities.get(activityId) : undefined;
        if (
          (activity?.kind === 'review' || activity?.kind === 'multistep') &&
          activity.status === 'completed'
        ) {
          completedReviewLogFacts.push({
            activityId: activity.id,
            conceptId,
            rating: String(log.rating),
            createdAt: log.createdAt,
          });
        }
      }
      const multistepRepeatCutoff =
        query.now.getTime() - SCHEDULER_CONFIG.multistep.repeatDays * 86_400_000;
      const multistepCompletions = [...(state?.activities.values() ?? [])].flatMap((activity) => {
        if (
          activity.kind !== 'multistep' ||
          activity.status !== 'completed' ||
          !activity.completedAt ||
          activity.completedAt.getTime() < multistepRepeatCutoff ||
          activity.completedAt > query.now
        )
          return [];
        const multistepId = multistepIdOf(activity.reason);
        return multistepId ? [{ multistepId, completedAt: activity.completedAt }] : [];
      });
      const recall = new Set(query.recallExerciseIds);
      const recallRows = (state?.attempts ?? [])
        .filter(({ exerciseId }) => recall.has(exerciseId))
        .sort(
          (left, right) =>
            compare(left.exerciseId, right.exerciseId) ||
            compareAttempts('final_evidence', left, right) ||
            right.correct - left.correct ||
            compare(right.id, left.id),
        );
      return structuredClone({
        mastery: query.skip?.includes('mastery') ? undefined : await this.listMastery(learnerId),
        lessonRuns: query.skip?.includes('lessonRuns')
          ? undefined
          : lessonRuns.sort(
              (left, right) =>
                compare(left.conceptId, right.conceptId) ||
                (right.startedAt ? new Date(right.startedAt).getTime() : 0) -
                  (left.startedAt ? new Date(left.startedAt).getTime() : 0),
            ),
        projectProgress: query.skip?.includes('projectProgress')
          ? undefined
          : [...(projection?.projectProgress ?? [])].sort((left, right) =>
              compare(left.projectId, right.projectId),
            ),
        paperProgress: [...(projection?.paperProgress ?? [])].sort((left, right) =>
          compare(left.paperId, right.paperId),
        ),
        cards: cards.filter(({ suspendedAt }) => !suspendedAt),
        topicSpeeds: await this.listTopicSpeedEvidence(learnerId),
        recentAttempts: await this.listAttempts(learnerId, { order: 'scheduler', limit: 100 }),
        exerciseLastSeen: [...exerciseLastSeen]
          .sort(([left], [right]) => compare(left, right))
          .map(([exerciseId, lastAt]) => ({ exerciseId, lastAt })),
        flags: matchingFlags(learnerId, { status: 'open' }).sort(
          (left, right) =>
            compare(left.conceptId, right.conceptId) ||
            (left.targetPrereqId === null
              ? Number(right.targetPrereqId !== null)
              : right.targetPrereqId === null
                ? -1
                : compare(left.targetPrereqId, right.targetPrereqId)) ||
            compare(left.id, right.id),
        ),
        learnMinutes: [...learnMinutes].map(([conceptId, plannedMinutes]) => ({
          conceptId,
          plannedMinutes,
        })),
        reviewLogFacts,
        completedReviewLogFacts,
        multistepCompletions,
        recallAttempts: recallRows
          .filter(({ exerciseId }, i) => recallRows[i - 1]?.exerciseId !== exerciseId)
          .map(({ exerciseId, correct, createdAt }) => ({ exerciseId, correct, createdAt })),
      });
    },
  } satisfies MemoryStoreMethods;
}
