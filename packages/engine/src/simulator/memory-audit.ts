import { EngineLearnerRepository } from '../engine/repository.js';
import type { MasteryRecord } from '../memory/types.js';
import type { MemoryLearnerStore } from '../store/memory-store-state.js';
import type {
  AuditAttemptRow,
  AuditLessonRunRow,
  AuditMasteryRow,
  AuditPlacementGrantRow,
  AuditQuizItemRow,
  AuditRemediationFlagRow,
  AuditReviewCardRow,
  AuditSessionActivityRow,
  SimulatorAudit,
} from './audit.js';

const learnerId = '00000000-0000-4000-8000-000000000001';

/**
 * The value a Drizzle `jsonb` column returns: plain JSON with keys ordered by length, then bytes.
 * Drizzle parses a top-level string once more, keeping its text order, so "0" reads back as 0.
 */
function jsonb(value: unknown): unknown {
  const order = (entry: unknown): unknown => {
    if (Array.isArray(entry)) return entry.map(order);
    if (entry === null || typeof entry !== 'object') return entry;
    const keys = Object.keys(entry).sort((left, right) =>
      left.length !== right.length
        ? left.length - right.length
        : Buffer.compare(Buffer.from(left), Buffer.from(right)),
    );
    return Object.fromEntries(
      keys.map((key) => [key, order((entry as Record<string, unknown>)[key])]),
    );
  };
  if (value === undefined) return null;
  const json: unknown = JSON.parse(JSON.stringify(value));
  if (typeof json !== 'string') return order(json);
  try {
    return JSON.parse(json);
  } catch {
    return json;
  }
}

const date = (value: Date | string | null | undefined) =>
  value === null || value === undefined ? null : new Date(value);

function masteryRow(userId: string, record: MasteryRecord): AuditMasteryRow {
  return {
    userId,
    conceptId: record.conceptId,
    dimension: record.dimension,
    state: record.state,
    provisional: record.provisional,
    inferred: record.inferred,
    evidence: jsonb({
      independentItemIds: record.independentItemIds,
      independentDeterministicCount: record.independentDeterministicCount,
      lastIndependentCorrect: record.lastIndependentCorrect,
      attempts: record.attempts,
    }),
    lastAssessedAt: date(record.lastAssessedAt),
    lastIndependentAt: date(record.lastIndependentAt),
    firstIndependentAt: date(record.firstIndependentAt),
  };
}

const jsonbRows = <R>(rows: readonly object[], jsonbFields: readonly string[], extra = {}) =>
  rows.map((row) => {
    const copy: Record<string, unknown> = { ...row, ...extra };
    for (const field of jsonbFields) if (field in copy) copy[field] = jsonb(copy[field]);
    return copy as R;
  });

const withUser = <T extends object, R>(
  userId: string,
  rows: readonly T[],
  jsonbFields: readonly string[] = [],
) => jsonbRows<R>(rows, jsonbFields, { userId });

const compare = (...pairs: Array<[string | number, string | number]>) => {
  for (const [left, right] of pairs) {
    if (left < right) return -1;
    if (left > right) return 1;
  }
  return 0;
};

const time = (value: Date | string | null | undefined) =>
  value === null || value === undefined ? 0 : new Date(value).getTime();

/** Reads the same audit facts as the PostgreSQL audit, in the same row order. */
export function memorySimulatorAudit(store: () => MemoryLearnerStore): SimulatorAudit {
  const masteryRows = async (userId: string) =>
    (await store().listMastery(userId))
      .map((record) => masteryRow(userId, record))
      .sort((left, right) =>
        compare([left.conceptId, right.conceptId], [left.dimension, right.dimension]),
      );
  const lessonRuns = async (userId: string) =>
    withUser<object, AuditLessonRunRow>(userId, await store().listLessonRuns(userId));
  const grants = async (userId: string) =>
    withUser<object, AuditPlacementGrantRow>(userId, await store().listPlacementGrants(userId), [
      'evidenceAttemptIds',
    ]).sort((left, right) =>
      compare([time(left.createdAt), time(right.createdAt)], [left.id, right.id]),
    );
  const flags = async (userId: string) =>
    withUser<object, AuditRemediationFlagRow>(
      userId,
      await store().listRemediationFlags(userId, {}),
    );
  const cards = async (userId: string) =>
    withUser<object, AuditReviewCardRow>(userId, await store().listReviewCards(userId), [
      'fsrs',
    ]).sort((left, right) =>
      compare(
        [left.conceptId, right.conceptId],
        [left.dimension, right.dimension],
        [left.id, right.id],
      ),
    );
  const logs = async (userId: string) => {
    const all = await cards(userId);
    const byId = new Map(all.map((card) => [card.id, card]));
    const rows = await store().listReviewLogs(userId, { cardIds: [...byId.keys()] });
    return rows.flatMap((log) => {
      const card = byId.get(log.cardId);
      return card ? [{ log, card }] : [];
    });
  };
  const attemptRows = async (userId: string) =>
    withUser<object, AuditAttemptRow>(userId, await store().listAttempts(userId, {}), [
      'answer',
      'feedback',
    ]);
  const xpRows = async (userId: string) =>
    withUser<object, { id: string; amount: number; sourceKey: string }>(
      userId,
      await store().listXpEvents(userId, {}),
    );
  const attemptHistory = async (userId: string) => {
    const [attemptList, xpList] = await Promise.all([attemptRows(userId), xpRows(userId)]);
    return {
      attempts: new Map(attemptList.map((row) => [row.id, JSON.stringify(row)])),
      xp: new Map(xpList.map((row) => [row.id, JSON.stringify(row)])),
    };
  };
  const repository = (userId: string) =>
    new EngineLearnerRepository(
      store(),
      userId,
      undefined,
      undefined,
      process.env.NODE_ENV !== 'test',
    );
  const audit: SimulatorAudit = {
    async progressRows(userId) {
      const [mastery, runs, placements, open] = await Promise.all([
        masteryRows(userId),
        lessonRuns(userId),
        grants(userId),
        flags(userId),
      ]);
      return {
        mastery,
        lessonRuns: runs.sort((left, right) =>
          compare(
            [left.conceptId, right.conceptId],
            [time(right.startedAt), time(left.startedAt)],
            [right.id, left.id],
          ),
        ),
        placements: placements.map(({ conceptId, state }) => ({ conceptId, state })),
        openFlags: open
          .filter((flag) => flag.status === 'open')
          .sort((left, right) =>
            compare(
              [left.conceptId, right.conceptId],
              [left.targetPrereqId ?? '\uffff', right.targetPrereqId ?? '\uffff'],
              [left.id, right.id],
            ),
          ),
      };
    },
    schedulerState: (userId, now, content) => repository(userId).schedulerState(now, content),
    reviewCards: cards,
    async reviewCardDueDates(userId, conceptIds) {
      return (await cards(userId))
        .filter((card) => conceptIds.includes(card.conceptId))
        .map(({ conceptId, dueAt }) => ({ conceptId, dueAt }));
    },
    async firstReviewCardsAt(userId, now) {
      return (await cards(userId)).filter(
        (card) => time(card.lastReviewAt) === now.getTime() && card.reps === 1,
      );
    },
    async activityReviewLogsAt(userId, now) {
      return (await logs(userId))
        .filter(({ log }) => time(log.createdAt) === now.getTime())
        .sort((left, right) =>
          compare(
            [left.card.conceptId, right.card.conceptId],
            [left.card.dimension, right.card.dimension],
            [left.log.rating, right.log.rating],
            [left.log.id, right.log.id],
          ),
        )
        .map(({ log, card }) => ({
          id: log.id,
          cardId: log.cardId,
          rating: String(log.rating),
          conceptId: card.conceptId,
          dimension: card.dimension,
        }));
    },
    async timedReviewLogsAt(userId, now) {
      return (await logs(userId))
        .filter(({ log }) => time(log.createdAt) === now.getTime())
        .sort((left, right) =>
          compare(
            [left.card.conceptId, right.card.conceptId],
            [left.card.dimension, right.card.dimension],
          ),
        )
        .map(({ log, card }) => ({
          id: log.id,
          cardId: log.cardId,
          rating: String(log.rating),
          speed: log.speed,
          rawDueAt: date(log.rawDueAt),
          fsrsLog: jsonb(log.fsrsLog),
          cardDueAt: new Date(card.dueAt),
          conceptId: card.conceptId,
          dimension: card.dimension,
        }));
    },
    async reviewLogHistory(cardIds) {
      const userId = learnerOf(cardIds);
      const rows = await store().listReviewLogs(userId, { cardIds });
      return rows
        .map(({ cardId, rating, createdAt: at }) => ({
          cardId,
          rating: String(rating),
          createdAt: new Date(at),
        }))
        .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime());
    },
    async attemptsAt(userId, now) {
      const runs = await store().listLessonRuns(userId);
      const positions = new Map<string, number>();
      for (const run of runs) {
        const quiz = await store().readLessonQuiz(userId, run.id);
        for (const item of quiz.quizItems) {
          if (item.attemptId) positions.set(item.attemptId, item.position);
        }
      }
      const position = (id: string) => positions.get(id) ?? Number.POSITIVE_INFINITY;
      return (await attemptRows(userId))
        .filter((attempt) => time(attempt.createdAt) === now.getTime())
        .sort((left, right) =>
          compare(
            [position(left.id), position(right.id)],
            [left.conceptId, right.conceptId],
            [left.id, right.id],
          ),
        )
        .map(({ id, conceptId, correct, gradedBy, hintsUsed, attemptNo, answer }) => ({
          id,
          conceptId,
          correct,
          gradedBy,
          hintsUsed,
          attemptNo,
          answer,
          tutorHelped: false,
        }));
    },
    async latestLessonRun(userId, conceptId) {
      const [run] = (await lessonRuns(userId))
        .filter((row) => row.conceptId === conceptId)
        .sort((left, right) =>
          compare([time(right.updatedAt), time(left.updatedAt)], [right.id, left.id]),
        );
      return run && { id: run.id, status: run.status };
    },
    async lessonRunTopics(userId) {
      return (await lessonRuns(userId)).map((run) => run.conceptId);
    },
    async completedLessonTopics(userId) {
      return (await lessonRuns(userId))
        .filter((run) => run.status === 'completed')
        .map((run) => run.conceptId);
    },
    async lessonQuizAttempts(runId) {
      const quiz = await store().readLessonQuiz(learnerId, runId);
      return [...quiz.quizAttempts].sort((left, right) => left.attemptNo - right.attemptNo);
    },
    async lessonQuizItems(quizAttemptId) {
      return (await allLessonQuizItems())
        .filter((item) => item.quizAttemptId === quizAttemptId)
        .sort((left, right) => compare([left.position, right.position], [left.id, right.id]));
    },
    async lessonQuizItem(itemId) {
      return (await allLessonQuizItems()).find((item) => item.id === itemId);
    },
    async timedQuizRuns(userId) {
      return (await store().listTimedQuizRuns(userId, {})).map(({ finalizedAt, retakeOf }) => ({
        finalizedAt: date(finalizedAt),
        retakeOf,
      }));
    },
    async timedQuizItems(runId) {
      return jsonbRows<AuditQuizItemRow>(await store().listTimedQuizItems(learnerId, [runId]), [
        'question',
        'submission',
      ]).sort((left, right) => left.position - right.position);
    },
    async timedQuizHistory(userId) {
      const runs = await store().listTimedQuizRuns(userId, {});
      const items = await store().listTimedQuizItems(
        userId,
        runs.map((run) => run.id),
      );
      return items.map(({ question, runId }) => ({ question, runId })) as Awaited<
        ReturnType<SimulatorAudit['timedQuizHistory']>
      >;
    },
    async openTimedQuizActivityIds(userId) {
      const sessions = await store().listSessions(userId, { status: 'active' });
      if (sessions.length === 0) return [];
      const activities = await store().listActivities(userId, {
        sessionIds: sessions.map((session) => session.id),
        statuses: ['planned', 'in_progress'],
      });
      return activities.filter((row) => row.kind === 'mixed_quiz').map(({ id }) => id);
    },
    async xpAmounts(userId, sourceKey) {
      return (await store().listXpEvents(userId, { sourceKey })).map(({ amount }) => amount);
    },
    async activityPenaltyCount(userId) {
      return (await store().listXpEvents(userId, {})).filter(
        ({ reason }) => reason === 'rushed_answers',
      ).length;
    },
    async activityStatus(activityId) {
      const [row] = await store().listActivities(learnerId, { ids: [activityId] });
      return row?.status;
    },
    async sessionActivities(sessionId) {
      return jsonbRows<AuditSessionActivityRow>(
        await store().listActivities(learnerId, { sessionIds: [sessionId] }),
        ['progress', 'reason'],
      ).sort((left, right) => left.idx - right.idx);
    },
    placementGrants: grants,
    async confirmedGrantTopics(userId) {
      return (await grants(userId))
        .filter(
          (grant) =>
            grant.state === 'confirmed' &&
            grant.reason !== 'legacy_confirmed' &&
            grant.reason !== 'legacy_provisional',
        )
        .map((grant) => grant.conceptId);
    },
    async withdrawnGrants(userId) {
      return (await grants(userId))
        .filter((grant) => grant.state === 'withdrawn')
        .map(({ id, conceptId }) => ({ id, conceptId }));
    },
    lessonRuns,
    attempts: attemptRows,
    remediationFlags: flags,
    attemptHistory,
    async learnerSnapshot(userId) {
      const [grantRows, mastery, cardRows, flagRows, history] = await Promise.all([
        grants(userId),
        masteryRows(userId),
        cards(userId),
        flags(userId),
        attemptHistory(userId),
      ]);
      const content = await store().listMastery(userId);
      const events = await store().listCourseMasteryEvents(userId, [
        ...new Set(content.map((record) => record.conceptId)),
      ]);
      return JSON.stringify({
        grants: [...grantRows].sort((left, right) => compare([left.id, right.id])),
        mastery,
        masteryEvents: events.length,
        cards: [...cardRows].sort((left, right) => compare([left.id, right.id])),
        flags: [...flagRows].sort((left, right) => compare([left.id, right.id])),
        attempts: [...history.attempts].sort(),
        xp: [...history.xp].sort(),
      });
    },
    store: () => store(),
  };
  const allLessonQuizItems = async () => {
    const items = [];
    for (const run of await store().listLessonRuns(learnerId)) {
      items.push(...(await store().readLessonQuiz(learnerId, run.id)).quizItems);
    }
    return items;
  };
  const learnerOf = (_cardIds: readonly string[]) => learnerId;
  return audit;
}
