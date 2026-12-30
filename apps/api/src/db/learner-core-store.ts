import {
  type AttemptQuery,
  type CoreStore,
  type Dimension,
  initialMastery,
  type MasteryRecord,
  type MasteryState,
  type Settings,
  TOPIC_SPEED_DECAY,
  TOPIC_SPEED_POLICY,
} from '@open-academy/engine/store';
import { and, asc, desc, eq, getTableColumns, gte, inArray, like, lte, sql } from 'drizzle-orm';
import type { Database } from './client.js';
import {
  attempts,
  courseEnrollments,
  hintEvents,
  mastery,
  masteryEvents,
  topicSpeed,
  users,
  xpEvents,
} from './schema.js';

export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];
export type DrizzleConnection = Database | Transaction;

const { userId: _attemptOwner, ...attemptFields } = getTableColumns(attempts);
const { userId: _xpOwner, ...xpFields } = getTableColumns(xpEvents);
const {
  userId: _enrollmentOwner,
  studyStart: _studyStart,
  ...enrollmentFields
} = getTableColumns(courseEnrollments);

function attemptOrder(order: AttemptQuery['order']) {
  switch (order) {
    case 'unordered':
      return [];
    case 'scheduler':
      return [
        desc(attempts.createdAt),
        asc(attempts.exerciseId),
        desc(attempts.attemptNo),
        desc(attempts.correct),
        asc(attempts.mode),
        asc(attempts.id),
      ];
    case 'activity_attempt_no':
      return [asc(attempts.attemptNo)];
    case 'review_chronological':
      return [asc(attempts.createdAt), asc(attempts.attemptNo)];
    case 'final_evidence':
      return [desc(attempts.createdAt), desc(attempts.attemptNo)];
    default:
      return [desc(attempts.createdAt)];
  }
}

export type DrizzleCoreStore = Pick<
  CoreStore,
  | 'listAttempts'
  | 'insertAttempt'
  | 'readHintEvidence'
  | 'insertHintEvent'
  | 'listXpEvents'
  | 'insertXpEventOnce'
  | 'getSettings'
  | 'patchSettings'
  | 'listEnrollments'
  | 'writeEnrollments'
  | 'listMastery'
  | 'getMastery'
  | 'saveMastery'
  | 'addMasteryEvent'
  | 'listMasteryEvents'
  | 'listTopicSpeedEvidence'
  | 'saveTopicSpeedEvidence'
  | 'addTopicSpeedAnswer'
>;

export function drizzleCoreStore(db: DrizzleConnection): DrizzleCoreStore {
  async function listMastery(learnerId: string): Promise<MasteryRecord[]> {
    const rows = await db
      .select()
      .from(mastery)
      .where(eq(mastery.userId, learnerId))
      .orderBy(asc(mastery.conceptId), asc(mastery.dimension));
    return rows.map((row) => {
      const evidence = row.evidence as Partial<MasteryRecord>;
      return {
        ...initialMastery(row.conceptId, row.dimension as Dimension),
        state: row.state as MasteryState,
        provisional: row.provisional,
        inferred: row.inferred,
        independentItemIds: evidence.independentItemIds ?? [],
        independentDeterministicCount: evidence.independentDeterministicCount ?? 0,
        lastIndependentCorrect: evidence.lastIndependentCorrect ?? false,
        attempts: evidence.attempts ?? [],
        lastAssessedAt: row.lastAssessedAt?.toISOString() ?? null,
        lastIndependentAt: row.lastIndependentAt?.toISOString() ?? null,
        firstIndependentAt: row.firstIndependentAt?.toISOString() ?? null,
      };
    });
  }

  return {
    async listAttempts(learnerId, query) {
      const rows = db
        .select(attemptFields)
        .from(attempts)
        .where(
          and(
            eq(attempts.userId, learnerId),
            query.ids === undefined ? undefined : inArray(attempts.id, query.ids),
            query.activityIds === undefined
              ? undefined
              : inArray(attempts.activityId, query.activityIds),
            query.exerciseIds === undefined
              ? undefined
              : inArray(attempts.exerciseId, query.exerciseIds),
            query.conceptId === undefined ? undefined : eq(attempts.conceptId, query.conceptId),
            query.since === undefined ? undefined : gte(attempts.createdAt, query.since),
            query.through === undefined ? undefined : lte(attempts.createdAt, query.through),
          ),
        )
        .orderBy(...attemptOrder(query.order));
      return query.limit === undefined ? rows : rows.limit(query.limit);
    },
    async insertAttempt(learnerId, attempt) {
      const [row] = await db
        .insert(attempts)
        .values({ ...attempt, userId: learnerId })
        .returning(attemptFields);
      if (!row) throw new Error('Unable to insert attempt');
      return row;
    },
    async readHintEvidence(learnerId, exerciseId, activityId) {
      const [attemptRows, hints] = await Promise.all([
        db
          .select({ activityId: attempts.activityId, createdAt: attempts.createdAt })
          .from(attempts)
          .where(
            and(
              eq(attempts.userId, learnerId),
              eq(attempts.exerciseId, exerciseId),
              activityId === undefined ? undefined : eq(attempts.activityId, activityId),
            ),
          ),
        db
          .select({
            activityId: hintEvents.activityId,
            createdAt: hintEvents.createdAt,
            level: hintEvents.level,
          })
          .from(hintEvents)
          .where(
            and(
              eq(hintEvents.userId, learnerId),
              eq(hintEvents.exerciseId, exerciseId),
              activityId === undefined ? undefined : eq(hintEvents.activityId, activityId),
            ),
          ),
      ]);
      return { attempts: attemptRows, hints };
    },
    async insertHintEvent(learnerId, event) {
      const [row] = await db
        .insert(hintEvents)
        .values({ ...event, userId: learnerId })
        .returning({ id: hintEvents.id });
      if (!row) throw new Error('Unable to insert hint event');
      return row;
    },
    async listXpEvents(learnerId, query) {
      return db
        .select(xpFields)
        .from(xpEvents)
        .where(
          and(
            eq(xpEvents.userId, learnerId),
            query.localDate === undefined ? undefined : eq(xpEvents.localDate, query.localDate),
            query.since === undefined ? undefined : gte(xpEvents.earnedAt, query.since),
            query.through === undefined ? undefined : lte(xpEvents.earnedAt, query.through),
            query.sourcePrefix === undefined
              ? undefined
              : like(xpEvents.sourceKey, `${query.sourcePrefix.replace(/[\\%_]/g, '\\$&')}%`),
            query.sourceKey === undefined ? undefined : eq(xpEvents.sourceKey, query.sourceKey),
          ),
        );
    },
    async insertXpEventOnce(learnerId, event) {
      const rows = await db
        .insert(xpEvents)
        .values({ ...event, reason: event.reason ?? null, userId: learnerId })
        .onConflictDoNothing()
        .returning({ id: xpEvents.id });
      return rows.length > 0;
    },
    async getSettings(learnerId) {
      const [row] = await db
        .select({
          activeCourseId: users.activeCourseId,
          studySetInitializedAt: users.studySetInitializedAt,
          startDate: users.startDate,
          timeZone: users.timezone,
          prefs: users.prefs,
        })
        .from(users)
        .where(eq(users.id, learnerId));
      return row && { ...row, prefs: row.prefs as Settings['prefs'] };
    },
    async patchSettings(
      learnerId,
      { activeCourseId, studySetInitializedAt, startDate, timeZone, prefs },
    ) {
      const values = {
        activeCourseId,
        studySetInitializedAt,
        startDate,
        timezone: timeZone,
        prefs,
      };
      if (Object.values(values).every((value) => value === undefined)) return;
      await db.update(users).set(values).where(eq(users.id, learnerId));
    },
    async listEnrollments(learnerId) {
      return db
        .select(enrollmentFields)
        .from(courseEnrollments)
        .where(eq(courseEnrollments.userId, learnerId));
    },
    async writeEnrollments(learnerId, change) {
      switch (change.kind) {
        case 'insert_missing':
          if (!change.rows.length) return;
          await db
            .insert(courseEnrollments)
            .values(change.rows.map((row) => ({ ...row, userId: learnerId })))
            .onConflictDoNothing();
          return;
        case 'start':
          await db
            .insert(courseEnrollments)
            .values({ ...change.row, userId: learnerId })
            .onConflictDoUpdate({
              target: [courseEnrollments.userId, courseEnrollments.courseId],
              set: { status: 'active' },
            });
          return;
        case 'complete':
          if (!change.courseIds.length) return;
          await db
            .insert(courseEnrollments)
            .values(
              change.courseIds.map((courseId): typeof courseEnrollments.$inferInsert => ({
                userId: learnerId,
                courseId,
                status: 'completed',
                startMethod: 'beginning',
                startedAt: change.now,
                completedAt: change.now,
              })),
            )
            .onConflictDoUpdate({
              target: [courseEnrollments.userId, courseEnrollments.courseId],
              set: { status: 'completed', completedAt: change.now },
            });
          return;
        case 'set_status':
          await db
            .update(courseEnrollments)
            .set({ status: change.status, completedAt: change.completedAt })
            .where(
              and(
                eq(courseEnrollments.userId, learnerId),
                inArray(courseEnrollments.courseId, change.courseIds),
                change.ifStatus === undefined
                  ? undefined
                  : eq(courseEnrollments.status, change.ifStatus),
              ),
            );
          return;
      }
    },
    listMastery,
    async getMastery(learnerId, conceptId, dimension) {
      return (await listMastery(learnerId)).find(
        (record) => record.conceptId === conceptId && record.dimension === dimension,
      );
    },
    async saveMastery(learnerId, record) {
      const values = {
        state: record.state,
        provisional: record.provisional,
        inferred: record.inferred,
        evidence: {
          independentItemIds: record.independentItemIds,
          independentDeterministicCount: record.independentDeterministicCount,
          lastIndependentCorrect: record.lastIndependentCorrect,
          attempts: record.attempts,
        },
        lastAssessedAt: record.lastAssessedAt ? new Date(record.lastAssessedAt) : null,
        lastIndependentAt: record.lastIndependentAt ? new Date(record.lastIndependentAt) : null,
        firstIndependentAt: record.firstIndependentAt ? new Date(record.firstIndependentAt) : null,
      };
      await db
        .insert(mastery)
        .values({
          userId: learnerId,
          conceptId: record.conceptId,
          dimension: record.dimension,
          ...values,
        })
        .onConflictDoUpdate({
          target: [mastery.userId, mastery.conceptId, mastery.dimension],
          set: values,
        });
    },
    async addMasteryEvent(learnerId, event) {
      await db.insert(masteryEvents).values({ ...event, userId: learnerId });
    },
    async listMasteryEvents(learnerId, query = {}) {
      const rows = db
        .select()
        .from(masteryEvents)
        .where(
          and(
            eq(masteryEvents.userId, learnerId),
            query.conceptId === undefined
              ? undefined
              : eq(masteryEvents.conceptId, query.conceptId),
          ),
        )
        .orderBy(desc(masteryEvents.createdAt));
      const result = query.limit === undefined ? await rows : await rows.limit(query.limit);
      return result.map((row) => ({ ...row, dimension: row.dimension as Dimension }));
    },
    async listTopicSpeedEvidence(learnerId, conceptIds) {
      const rows = await db
        .select()
        .from(topicSpeed)
        .where(
          and(
            eq(topicSpeed.userId, learnerId),
            conceptIds === undefined ? undefined : inArray(topicSpeed.conceptId, conceptIds),
          ),
        )
        .orderBy(asc(topicSpeed.conceptId));
      return rows.map(({ userId: _, ...record }) => record);
    },
    async saveTopicSpeedEvidence(learnerId, record) {
      await db
        .insert(topicSpeed)
        .values({ ...record, userId: learnerId })
        .onConflictDoUpdate({
          target: [topicSpeed.userId, topicSpeed.conceptId],
          set: record,
        });
    },
    async addTopicSpeedAnswer(learnerId, conceptId, correct, now) {
      await db
        .insert(topicSpeed)
        .values({
          userId: learnerId,
          conceptId,
          successes: Number(correct),
          trials: 1,
          answers: 1,
          updatedAt: now,
          policyVersion: TOPIC_SPEED_POLICY,
        })
        .onConflictDoUpdate({
          target: [topicSpeed.userId, topicSpeed.conceptId],
          set: {
            successes: sql`${topicSpeed.successes}::double precision * ${TOPIC_SPEED_DECAY} + ${Number(correct)}`,
            trials: sql`${topicSpeed.trials}::double precision * ${TOPIC_SPEED_DECAY} + 1`,
            answers: sql`${topicSpeed.answers} + 1`,
            updatedAt: now,
            policyVersion: TOPIC_SPEED_POLICY,
          },
        });
    },
  };
}
