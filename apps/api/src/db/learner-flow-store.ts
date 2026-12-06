import { collectTimedQuizItemKeys, type FlowStore } from '@open-academy/engine/store';
import {
  and,
  asc,
  desc,
  eq,
  getTableColumns,
  inArray,
  isNotNull,
  isNull,
  lte,
  or,
  sql,
} from 'drizzle-orm';
import type { DrizzleConnection } from './learner-core-store.js';
import { quizItems, quizRuns, sessionActivities, studySessions, xpEvents } from './schema.js';

const { userId: _timedQuizOwner, ...timedQuizFields } = getTableColumns(quizRuns);

export type DrizzleFlowStore = Pick<
  FlowStore,
  | 'sumQuizEligibleXp'
  | 'finalizedQuizSummary'
  | 'listTimedQuizRunKeys'
  | 'listTimedQuizRuns'
  | 'listTimedQuizItems'
  | 'listTimedQuizItemKeys'
  | 'insertTimedQuiz'
  | 'patchTimedQuizRun'
  | 'patchTimedQuizItem'
  | 'linkTimedQuizFollowUps'
>;

export function drizzleFlowStore(db: DrizzleConnection): DrizzleFlowStore {
  const timedQuizOwner = (learnerId: string) => eq(quizRuns.userId, learnerId);
  const ownedTimedQuizRuns = (learnerId: string) =>
    db.select({ id: quizRuns.id }).from(quizRuns).where(timedQuizOwner(learnerId));

  return {
    async sumQuizEligibleXp(learnerId, through, lastQuizAt) {
      const activityKeys = db
        .select({ key: sql<string>`'activity:' || ${sessionActivities.id}::text` })
        .from(sessionActivities)
        .innerJoin(studySessions, eq(sessionActivities.sessionId, studySessions.id))
        .where(
          and(
            eq(studySessions.userId, learnerId),
            inArray(sessionActivities.kind, ['learn', 'review', 'multistep']),
          ),
        );
      const [sums] = await db
        .select({
          total: sql`coalesce(sum(${xpEvents.amount}), 0)`.mapWith(Number),
          throughLastQuiz: lastQuizAt
            ? sql`coalesce(sum(${xpEvents.amount}) filter (where ${lte(xpEvents.earnedAt, lastQuizAt)}),0)`.mapWith(
                Number,
              )
            : sql<number>`0`,
        })
        .from(xpEvents)
        .where(
          and(
            eq(xpEvents.userId, learnerId),
            lte(xpEvents.earnedAt, through),
            or(
              inArray(xpEvents.kind, ['knowledge_point', 'review']),
              and(eq(xpEvents.kind, 'activity'), inArray(xpEvents.sourceKey, activityKeys)),
            ),
          ),
        );
      return {
        throughLastQuiz: sums.throughLastQuiz,
        sinceLastQuiz: sums.total - sums.throughLastQuiz,
      };
    },
    async finalizedQuizSummary(learnerId, through) {
      const [latest] = await db
        .select({
          count: sql`count(*) over ()`.mapWith(Number),
          score: quizRuns.score,
          difficulty: quizRuns.difficulty,
          finalizedAt: quizRuns.finalizedAt,
        })
        .from(quizRuns)
        .where(
          and(
            timedQuizOwner(learnerId),
            isNull(quizRuns.retakeOf),
            lte(quizRuns.finalizedAt, through),
          ),
        )
        .orderBy(desc(quizRuns.finalizedAt), desc(quizRuns.startedAt), desc(quizRuns.seed))
        .limit(1);
      if (!latest) return { count: 0, latest: undefined };
      const { count, ...run } = latest;
      return { count, latest: run };
    },
    async listTimedQuizRunKeys(learnerId) {
      return db
        .select({ id: quizRuns.id, retakeOf: quizRuns.retakeOf })
        .from(quizRuns)
        .where(timedQuizOwner(learnerId));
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
      const query = db
        .select(timedQuizFields)
        .from(quizRuns)
        .where(
          and(
            timedQuizOwner(learnerId),
            id === undefined ? undefined : eq(quizRuns.id, id),
            activityId === undefined ? undefined : eq(quizRuns.activityId, activityId),
            activityIds === undefined ? undefined : inArray(quizRuns.activityId, activityIds),
            retakeOf === undefined ? undefined : eq(quizRuns.retakeOf, retakeOf),
            active ? isNull(quizRuns.finalizedAt) : undefined,
            original ? isNull(quizRuns.retakeOf) : undefined,
            latestFinalized ? isNotNull(quizRuns.finalizedAt) : undefined,
            finalizedThrough === undefined
              ? undefined
              : lte(quizRuns.finalizedAt, finalizedThrough),
          ),
        );
      if (latestFinalized)
        return query
          .orderBy(desc(quizRuns.finalizedAt), desc(quizRuns.startedAt), desc(quizRuns.seed))
          .limit(1);
      return original
        ? query.orderBy(asc(quizRuns.finalizedAt), asc(quizRuns.startedAt), asc(quizRuns.seed))
        : query;
    },
    async listTimedQuizItems(learnerId, runIds) {
      if (!runIds.length) return [];
      return db
        .select()
        .from(quizItems)
        .where(
          and(
            inArray(quizItems.runId, runIds),
            inArray(quizItems.runId, ownedTimedQuizRuns(learnerId)),
          ),
        )
        .orderBy(asc(quizItems.position));
    },
    async listTimedQuizItemKeys(learnerId, runIds) {
      if (!runIds.length) return collectTimedQuizItemKeys([]);
      const rows = await db
        .select({
          runId: quizItems.runId,
          position: quizItems.position,
          conceptId: quizItems.conceptId,
          questionKey: sql<string>`${quizItems.question}->>'key'`,
          reserveKey: sql<string | null>`${quizItems.reserve}->>'key'`,
          previousKeys: sql<string[]>`coalesce(${quizItems.question}->'previousKeys', '[]'::jsonb)`,
          withdrawn: sql<boolean>`coalesce(${quizItems.question}->'withdrawn' = 'true'::jsonb, false)`,
          correct: quizItems.correct,
        })
        .from(quizItems)
        .where(
          and(
            inArray(quizItems.runId, runIds),
            inArray(quizItems.runId, ownedTimedQuizRuns(learnerId)),
          ),
        );
      return collectTimedQuizItemKeys(rows);
    },
    async insertTimedQuiz(learnerId, run, items) {
      const [row] = await db
        .insert(quizRuns)
        .values({ ...run, userId: learnerId })
        .returning(timedQuizFields);
      if (items.length)
        await db.insert(quizItems).values(items.map((item) => ({ ...item, runId: row.id })));
      return row;
    },
    async patchTimedQuizRun(learnerId, runId, patch) {
      const where = and(timedQuizOwner(learnerId), eq(quizRuns.id, runId));
      const [row] = await (Object.values(patch).some((value) => value !== undefined)
        ? db.update(quizRuns).set(patch).where(where).returning(timedQuizFields)
        : db.select(timedQuizFields).from(quizRuns).where(where));
      if (!row) throw new Error('Timed quiz run not found.');
      return row;
    },
    async patchTimedQuizItem(learnerId, runId, position, patch) {
      if (Object.values(patch).every((value) => value === undefined)) return;
      await db
        .update(quizItems)
        .set(patch)
        .where(
          and(
            eq(quizItems.runId, runId),
            eq(quizItems.position, position),
            inArray(quizItems.runId, ownedTimedQuizRuns(learnerId)),
          ),
        );
    },
    async linkTimedQuizFollowUps(learnerId, conceptIds, activityId) {
      if (!conceptIds.length) return;
      await db
        .update(quizItems)
        .set({ followUpActivityId: activityId })
        .where(
          and(
            eq(quizItems.followUp, true),
            isNull(quizItems.followUpActivityId),
            inArray(quizItems.conceptId, conceptIds),
            inArray(
              quizItems.runId,
              db
                .select({ id: quizRuns.id })
                .from(quizRuns)
                .where(and(timedQuizOwner(learnerId), isNotNull(quizRuns.finalizedAt))),
            ),
          ),
        );
    },
  };
}
