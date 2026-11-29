import type {
  DiagnosticRun,
  Dimension,
  PlacementGrant,
  PlacementReviewStore,
  ReviewLogRecord,
  StoredReviewCard,
} from '@open-academy/engine/store';
import {
  and,
  asc,
  desc,
  eq,
  getTableColumns,
  gte,
  inArray,
  isNull,
  notInArray,
  sql,
} from 'drizzle-orm';
import type { Card } from 'ts-fsrs';
import type { DrizzleConnection } from './learner-core-store.js';
import { attempts, diagnosticRuns, placementGrants, reviewCards, reviewLogs } from './schema.js';

const { userId: _diagnosticOwner, ...diagnosticFields } = getTableColumns(diagnosticRuns);
const { userId: _grantOwner, ...placementGrantFields } = getTableColumns(placementGrants);

export function mapReviewCard(row: typeof reviewCards.$inferSelect): StoredReviewCard {
  return {
    id: row.id,
    conceptId: row.conceptId,
    dimension: row.dimension as Dimension,
    fsrs: row.fsrs as Card,
    dueAt: row.dueAt,
    lastReviewAt: row.lastReviewAt,
    reps: row.reps,
    lapses: row.lapses,
    suspendedAt: row.suspendedAt,
  };
}

function mapDiagnosticRun(row: Omit<typeof diagnosticRuns.$inferSelect, 'userId'>): DiagnosticRun {
  const courseId = (row.state as { courseId?: unknown } | null)?.courseId;
  return { ...row, courseId: typeof courseId === 'string' ? courseId : null };
}

export type DrizzlePlacementReviewStore = Pick<
  PlacementReviewStore,
  | 'listReviewCards'
  | 'getReviewCard'
  | 'insertReviewCard'
  | 'recordReview'
  | 'updateReviewCardIfDue'
  | 'listDiagnosticRuns'
  | 'insertDiagnosticRun'
  | 'patchDiagnosticRun'
  | 'listPlacementGrants'
  | 'insertPlacementGrantsOnce'
  | 'patchPlacementGrants'
  | 'setReviewCardSuspension'
  | 'listReviewLogs'
  | 'patchReviewCard'
  | 'appendReviewLog'
>;

export function drizzlePlacementReviewStore(
  db: DrizzleConnection,
  { activeReviewCardsOnly = false }: { activeReviewCardsOnly?: boolean } = {},
): DrizzlePlacementReviewStore {
  return {
    async listReviewCards(learnerId, conceptIds, options) {
      const rows = await db
        .select()
        .from(reviewCards)
        .where(
          and(
            eq(reviewCards.userId, learnerId),
            activeReviewCardsOnly || options?.activeOnly
              ? isNull(reviewCards.suspendedAt)
              : undefined,
            conceptIds === undefined ? undefined : inArray(reviewCards.conceptId, conceptIds),
          ),
        )
        .orderBy(asc(reviewCards.conceptId), asc(reviewCards.dimension), asc(reviewCards.id));
      return rows.map(mapReviewCard);
    },
    async getReviewCard(learnerId, conceptId, dimension, options) {
      const query = db
        .select()
        .from(reviewCards)
        .where(
          and(
            eq(reviewCards.userId, learnerId),
            eq(reviewCards.conceptId, conceptId),
            eq(reviewCards.dimension, dimension),
          ),
        )
        .limit(1);
      const [row] = await (options?.forUpdate ? query.for('update') : query);
      return row && mapReviewCard(row);
    },
    async insertReviewCard(learnerId, card) {
      const [row] = await db
        .insert(reviewCards)
        .values({ ...card, userId: learnerId })
        .returning();
      if (!row) throw new Error('Unable to insert review card');
      return mapReviewCard(row);
    },
    async recordReview(learnerId, conceptId, dimension, compute) {
      return db.transaction(async (tx) => {
        const [current] = await tx
          .select()
          .from(reviewCards)
          .where(
            and(
              eq(reviewCards.userId, learnerId),
              eq(reviewCards.conceptId, conceptId),
              eq(reviewCards.dimension, dimension),
            ),
          )
          .for('update');
        if (current?.suspendedAt) return false;
        const { card, log } = compute(current && mapReviewCard(current));
        const [saved] = await tx
          .insert(reviewCards)
          .values({ ...card, userId: learnerId, conceptId, dimension })
          .onConflictDoUpdate({
            target: [reviewCards.userId, reviewCards.conceptId, reviewCards.dimension],
            set: card,
            setWhere: isNull(reviewCards.suspendedAt),
          })
          .returning({ id: reviewCards.id });
        if (!saved) return false;
        await tx.insert(reviewLogs).values({
          ...log,
          cardId: saved.id,
          rating: String(log.rating),
        });
        return true;
      });
    },
    async updateReviewCardIfDue(learnerId, cardId, expectedDueAt, next, options) {
      const rows = await db
        .update(reviewCards)
        .set({ fsrs: next.fsrs, dueAt: next.dueAt })
        .where(
          and(
            eq(reviewCards.userId, learnerId),
            eq(reviewCards.id, cardId),
            eq(reviewCards.dueAt, expectedDueAt),
            activeReviewCardsOnly || options?.activeOnly
              ? isNull(reviewCards.suspendedAt)
              : undefined,
          ),
        )
        .returning({ id: reviewCards.id });
      return rows.length > 0;
    },
    async listDiagnosticRuns(learnerId, { id, courseId, status, forUpdate }) {
      const query = db
        .select(diagnosticFields)
        .from(diagnosticRuns)
        .where(
          and(
            eq(diagnosticRuns.userId, learnerId),
            id === undefined ? undefined : eq(diagnosticRuns.id, id),
            courseId === undefined
              ? undefined
              : sql`${diagnosticRuns.state} -> 'courseId' = to_jsonb(${courseId}::text)`,
            status === undefined ? undefined : eq(diagnosticRuns.status, status),
          ),
        )
        .orderBy(desc(diagnosticRuns.startedAt));
      return (await (forUpdate ? query.for('update') : query)).map(mapDiagnosticRun);
    },
    async insertDiagnosticRun(learnerId, { courseId: _courseId, ...run }) {
      const [row] = await db
        .insert(diagnosticRuns)
        .values({ ...run, userId: learnerId })
        .returning(diagnosticFields);
      return mapDiagnosticRun(row);
    },
    async patchDiagnosticRun(learnerId, runId, patch) {
      if (Object.values(patch).every((value) => value === undefined)) return;
      await db
        .update(diagnosticRuns)
        .set(patch)
        .where(and(eq(diagnosticRuns.userId, learnerId), eq(diagnosticRuns.id, runId)));
    },
    async listPlacementGrants(learnerId, query = {}) {
      const rows = await db
        .select(placementGrantFields)
        .from(placementGrants)
        .where(
          and(
            eq(placementGrants.userId, learnerId),
            query.conceptIds === undefined
              ? undefined
              : inArray(placementGrants.conceptId, query.conceptIds),
            query.state === undefined ? undefined : eq(placementGrants.state, query.state),
            query.excludeReasons?.length
              ? notInArray(placementGrants.reason, [...query.excludeReasons])
              : undefined,
          ),
        );
      return rows as PlacementGrant[];
    },
    async insertPlacementGrantsOnce(learnerId, grants) {
      if (grants.length === 0) return;
      await db
        .insert(placementGrants)
        .values(grants.map((grant) => ({ ...grant, userId: learnerId })))
        .onConflictDoNothing();
    },
    async patchPlacementGrants(learnerId, { ids, conceptId, ifState }, patch) {
      if (Object.values(patch).every((value) => value === undefined)) return;
      await db
        .update(placementGrants)
        .set(patch)
        .where(
          and(
            eq(placementGrants.userId, learnerId),
            ids === undefined ? undefined : inArray(placementGrants.id, ids),
            conceptId === undefined ? undefined : eq(placementGrants.conceptId, conceptId),
            ifState === undefined ? undefined : eq(placementGrants.state, ifState),
          ),
        );
    },
    async setReviewCardSuspension(learnerId, conceptIds, suspendedAt) {
      if (conceptIds.length === 0) return;
      await db
        .update(reviewCards)
        .set({ suspendedAt })
        .where(
          and(
            eq(reviewCards.userId, learnerId),
            inArray(reviewCards.conceptId, conceptIds),
            suspendedAt === null ? undefined : isNull(reviewCards.suspendedAt),
          ),
        );
    },
    async listReviewLogs(learnerId, { cardIds, activityId, since, limit }) {
      const rows = db
        .select({ ...getTableColumns(reviewLogs), conceptId: reviewCards.conceptId })
        .from(reviewLogs)
        .innerJoin(reviewCards, eq(reviewLogs.cardId, reviewCards.id))
        .where(
          and(
            eq(reviewCards.userId, learnerId),
            cardIds === undefined ? undefined : inArray(reviewLogs.cardId, cardIds),
            activityId === undefined ? undefined : eq(attempts.activityId, activityId),
            since === undefined ? undefined : gte(reviewLogs.createdAt, since),
          ),
        )
        .orderBy(desc(reviewLogs.createdAt))
        .$dynamic();
      if (activityId !== undefined) rows.innerJoin(attempts, eq(reviewLogs.attemptId, attempts.id));
      if (limit !== undefined) rows.limit(limit);
      return (await rows).map(({ fsrsLog: json, rawDueAt, speed, rating, ...row }) => {
        const fsrsLog = json as ReviewLogRecord['fsrsLog'];
        return {
          ...row,
          fsrsLog: {
            ...fsrsLog,
            ...(fsrsLog.due && { due: new Date(fsrsLog.due) }),
            ...(fsrsLog.review && { review: new Date(fsrsLog.review) }),
            ...(fsrsLog.effectiveDueAt && { effectiveDueAt: new Date(fsrsLog.effectiveDueAt) }),
          },
          rawDueAt: rawDueAt ?? undefined,
          speed: speed ?? undefined,
          rating: Number(rating) as ReviewLogRecord['rating'],
        };
      });
    },
    async patchReviewCard(learnerId, cardId, patch) {
      if (Object.values(patch).every((value) => value === undefined)) return;
      await db
        .update(reviewCards)
        .set(patch)
        .where(and(eq(reviewCards.userId, learnerId), eq(reviewCards.id, cardId)));
    },
    async appendReviewLog(learnerId, cardId, log) {
      const owned = db
        .select({ id: reviewCards.id })
        .from(reviewCards)
        .where(and(eq(reviewCards.userId, learnerId), eq(reviewCards.id, cardId)));
      await db
        .insert(reviewLogs)
        .values({ ...log, cardId: sql`(${owned})`, rating: String(log.rating) });
    },
  };
}
