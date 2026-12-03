import type { HintEventInput, HintEventReceipt, Settings } from './core-store.js';
import type { XpSummaryRow } from './course-store.js';
import type { MemoryStoreContext, MemoryStoreMethods } from './memory-store-state.js';
import { compareAttempts } from './memory-store-state.js';

export function memoryAccountStore({
  data,
  ids,
  assertOpen,
  markWrite,
  stateFor,
}: MemoryStoreContext) {
  return {
    async listAttempts(learnerId, query) {
      assertOpen();
      const rows = (data.learners.get(learnerId)?.attempts ?? []).filter(
        (row) =>
          (!query.ids || query.ids.includes(row.id)) &&
          (!query.activityIds ||
            (row.activityId !== null && query.activityIds.includes(row.activityId))) &&
          (!query.exerciseIds || query.exerciseIds.includes(row.exerciseId)) &&
          (query.conceptId === undefined || row.conceptId === query.conceptId) &&
          (!query.since || row.createdAt >= query.since) &&
          (!query.through || row.createdAt <= query.through),
      );
      rows.sort((left, right) => compareAttempts(query.order, left, right));
      return structuredClone(query.limit === undefined ? rows : rows.slice(0, query.limit));
    },
    async listActivityAttemptKeys(learnerId, activityIds) {
      assertOpen();
      if (!activityIds.length) return [];
      const ids = new Set(activityIds);
      return (data.learners.get(learnerId)?.attempts ?? [])
        .filter(({ activityId }) => activityId !== null && ids.has(activityId))
        .map(({ activityId, exerciseId }) => ({ activityId, exerciseId }));
    },
    async insertAttempt(learnerId, attempt) {
      assertOpen();
      if (
        [...data.learners.values()].some(({ attempts }) =>
          attempts.some(({ id }) => id === attempt.id),
        )
      ) {
        throw new Error('An attempt already exists with this ID.');
      }
      stateFor(learnerId).attempts.push(structuredClone(attempt));
      markWrite(learnerId);
      return structuredClone(attempt);
    },
    async readHintEvidence(learnerId, exerciseId, activityId) {
      assertOpen();
      const inScope = (row: { exerciseId: string; activityId: string | null }) =>
        row.exerciseId === exerciseId &&
        (activityId === undefined || row.activityId === activityId);
      return structuredClone({
        attempts: (data.learners.get(learnerId)?.attempts ?? [])
          .filter(inScope)
          .map(({ activityId, createdAt }) => ({ activityId, createdAt })),
        hints: (data.hints.get(learnerId) ?? [])
          .filter(inScope)
          .map(({ activityId, createdAt, level }) => ({ activityId, createdAt, level })),
      });
    },
    async insertHintEvent(learnerId, event: HintEventInput): Promise<HintEventReceipt> {
      assertOpen();
      const inserted = { ...structuredClone(event), id: `hint-event-${++ids.hintEventCount}` };
      data.hints.set(learnerId, [...(data.hints.get(learnerId) ?? []), inserted]);
      markWrite(learnerId);
      return { id: inserted.id };
    },
    async listProgressXpDays(learnerId) {
      assertOpen();
      const days = new Map<string, Pick<XpSummaryRow, 'localDate' | 'amount' | 'hasPositiveXp'>>();
      for (const { localDate, amount, reason } of data.learners.get(learnerId)?.xpEvents.values() ??
        []) {
        const day = days.get(localDate) ?? { localDate, amount: 0, hasPositiveXp: false };
        if (reason !== 'rushed_answers') day.amount += amount;
        day.hasPositiveXp ||= amount > 0;
        days.set(localDate, day);
      }
      return [...days.values()];
    },
    async listXpSummary(learnerId, detailDate) {
      assertOpen();
      const daily = new Map<string, XpSummaryRow>();
      const details: XpSummaryRow[] = [];
      for (const { localDate, amount, sourceKey } of data.learners
        .get(learnerId)
        ?.xpEvents.values() ?? []) {
        if (localDate === detailDate) {
          details.push({ localDate, sourceKey, amount, hasPositiveXp: amount > 0 });
        } else {
          const day = daily.get(localDate) ?? {
            localDate,
            sourceKey: null,
            amount: 0,
            hasPositiveXp: false,
          };
          day.amount += amount;
          day.hasPositiveXp ||= amount > 0;
          daily.set(localDate, day);
        }
      }
      return [...daily.values(), ...details];
    },
    async listXpEvents(learnerId, query) {
      assertOpen();
      return structuredClone(
        [...(data.learners.get(learnerId)?.xpEvents.values() ?? [])].filter(
          (row) =>
            (query.localDate === undefined || row.localDate === query.localDate) &&
            (query.since === undefined || row.earnedAt >= query.since) &&
            (!query.through || row.earnedAt <= query.through) &&
            (query.sourcePrefix === undefined || row.sourceKey.startsWith(query.sourcePrefix)) &&
            (query.sourceKey === undefined || row.sourceKey === query.sourceKey),
        ),
      );
    },
    async sumQuizEligibleXp(learnerId, through, lastQuizAt) {
      assertOpen();
      const state = data.learners.get(learnerId);
      let total = 0;
      let throughLastQuiz = 0;
      const prefix = 'activity:';
      for (const event of state?.xpEvents.values() ?? []) {
        if (event.earnedAt > through) continue;
        const activity =
          event.kind === 'activity' && event.sourceKey.startsWith(prefix)
            ? state?.activities.get(event.sourceKey.slice(prefix.length))
            : undefined;
        if (
          event.kind === 'knowledge_point' ||
          event.kind === 'review' ||
          ((activity?.kind === 'learn' ||
            activity?.kind === 'review' ||
            activity?.kind === 'multistep') &&
            state?.sessions.has(activity.sessionId))
        ) {
          total += event.amount;
          if (lastQuizAt && event.earnedAt <= lastQuizAt) throughLastQuiz += event.amount;
        }
      }
      return { throughLastQuiz, sinceLastQuiz: total - throughLastQuiz };
    },
    async insertXpEventOnce(learnerId, event) {
      assertOpen();
      const { xpEvents } = stateFor(learnerId);
      if (xpEvents.has(event.sourceKey)) return false;
      const id = `00000000-0000-4000-8000-${(++ids.xpCount).toString(16).padStart(12, '0')}`;
      xpEvents.set(
        event.sourceKey,
        structuredClone({ ...event, reason: event.reason ?? null, id }),
      );
      markWrite(learnerId);
      return true;
    },
    async getSettings(learnerId) {
      assertOpen();
      return structuredClone(data.settings.get(learnerId));
    },
    async patchSettings(learnerId, patch) {
      assertOpen();
      const settings = data.settings.get(learnerId);
      if (settings) {
        const updated = { ...settings };
        let changed = false;
        for (const key of Object.keys(settings) as (keyof Settings)[]) {
          if (patch[key] !== undefined) {
            Object.assign(updated, { [key]: structuredClone(patch[key]) });
            changed = true;
          }
        }
        if (changed) {
          markWrite(learnerId);
          data.settings.set(learnerId, updated);
        }
      }
    },
    async listEnrollments(learnerId) {
      assertOpen();
      return structuredClone([...(data.learners.get(learnerId)?.enrollments.values() ?? [])]);
    },
    async writeEnrollments(learnerId, change) {
      assertOpen();
      const { enrollments } = stateFor(learnerId);
      switch (change.kind) {
        case 'insert_missing':
          for (const row of change.rows) {
            if (enrollments.has(row.courseId)) continue;
            enrollments.set(row.courseId, structuredClone(row));
            markWrite(learnerId);
          }
          break;
        case 'start': {
          const current = enrollments.get(change.row.courseId);
          if (current) current.status = 'active';
          else enrollments.set(change.row.courseId, structuredClone(change.row));
          markWrite(learnerId);
          break;
        }
        case 'complete':
          if (new Set(change.courseIds).size !== change.courseIds.length) {
            throw new Error('A course cannot be completed twice in one write.');
          }
          for (const courseId of change.courseIds) {
            const current = enrollments.get(courseId);
            if (current) {
              current.status = 'completed';
              current.completedAt = structuredClone(change.now);
            } else {
              enrollments.set(
                courseId,
                structuredClone({
                  courseId,
                  status: 'completed',
                  startMethod: 'beginning',
                  startedAt: change.now,
                  completedAt: change.now,
                }),
              );
            }
            markWrite(learnerId);
          }
          break;
        case 'set_status':
          for (const courseId of change.courseIds) {
            const current = enrollments.get(courseId);
            if (current && (change.ifStatus === undefined || current.status === change.ifStatus)) {
              current.status = change.status;
              current.completedAt = structuredClone(change.completedAt);
              markWrite(learnerId);
            }
          }
          break;
      }
    },
  } satisfies MemoryStoreMethods;
}
