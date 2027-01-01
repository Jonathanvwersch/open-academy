import {
  type ActivityQuery,
  MULTISTEP_REPEAT_DAYS,
  type SessionQuery,
  type SessionStore,
  startOfNextCalendarDay,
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
  lt,
  lte,
  max,
  or,
  sql,
} from 'drizzle-orm';
import type { DrizzleConnection, DrizzleCoreStore } from './learner-core-store.js';
import { mapReviewCard } from './learner-placement-review-store.js';
import {
  attempts,
  lessonRuns,
  paperProgress,
  projectProgress,
  remediationFlags,
  reviewCards,
  reviewLogs,
  sessionActivities,
  studySessions,
} from './schema.js';

const {
  userId: _sessionOwner,
  channel: _channel,
  ...sessionFields
} = getTableColumns(studySessions);
const { userId: _flagOwner, ...flagFields } = getTableColumns(remediationFlags);

export type DrizzleSessionStore = Pick<
  SessionStore,
  | 'listSessions'
  | 'lockSession'
  | 'insertSession'
  | 'patchSessions'
  | 'listActivities'
  | 'insertActivities'
  | 'moveActivities'
  | 'patchActivities'
  | 'deleteActivities'
  | 'readSchedulerFacts'
>;

export function drizzleSessionStore(
  db: DrizzleConnection,
  core: Pick<
    DrizzleCoreStore,
    'getSettings' | 'listAttempts' | 'listMastery' | 'listTopicSpeedEvidence'
  >,
  { schedulerTimezone, channel }: { schedulerTimezone?: string; channel?: 'mcp' | 'web' } = {},
): DrizzleSessionStore {
  function sessionWhere(learnerId: string, query: SessionQuery) {
    return and(
      eq(studySessions.userId, learnerId),
      query.ids === undefined ? undefined : inArray(studySessions.id, query.ids),
      query.status === undefined ? undefined : eq(studySessions.status, query.status),
    );
  }

  function activityWhere(learnerId: string, query: ActivityQuery) {
    const owned = db
      .select({ id: studySessions.id })
      .from(studySessions)
      .where(sessionWhere(learnerId, { ids: query.sessionIds }));
    return and(
      inArray(sessionActivities.sessionId, owned),
      query.ids === undefined ? undefined : inArray(sessionActivities.id, query.ids),
      query.statuses === undefined ? undefined : inArray(sessionActivities.status, query.statuses),
      query.conceptId === undefined ? undefined : eq(sessionActivities.conceptId, query.conceptId),
    );
  }

  return {
    async listSessions(learnerId, query) {
      const rows = db
        .select(sessionFields)
        .from(studySessions)
        .where(
          and(
            sessionWhere(learnerId, query),
            query.mcpOnly ? eq(studySessions.channel, 'mcp') : undefined,
            query.localDay
              ? sql`(${studySessions.startedAt} at time zone ${query.localDay.timeZone})::date = ${query.localDay.date}::date`
              : undefined,
          ),
        )
        .orderBy(desc(studySessions.startedAt));
      return query.limit === undefined ? rows : rows.limit(query.limit);
    },
    async lockSession(learnerId, sessionId) {
      const [row] = await db
        .select(sessionFields)
        .from(studySessions)
        .where(sessionWhere(learnerId, { ids: [sessionId] }))
        .for('update');
      return row;
    },
    async insertSession(learnerId, session) {
      const [row] = await db
        .insert(studySessions)
        .values({ ...session, userId: learnerId, channel })
        .returning(sessionFields);
      if (!row) throw new Error('Unable to insert session');
      return row;
    },
    async patchSessions(learnerId, query, patch) {
      if (Object.values(patch).every((value) => value === undefined)) return;
      await db.update(studySessions).set(patch).where(sessionWhere(learnerId, query));
    },
    async listActivities(learnerId, query) {
      const ids = query.ids?.filter((id) =>
        /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id),
      );
      if (ids?.length === 0) return [];
      return db
        .select()
        .from(sessionActivities)
        .where(activityWhere(learnerId, { ...query, ids }))
        .orderBy(asc(sessionActivities.sessionId), asc(sessionActivities.idx));
    },
    async insertActivities(learnerId, sessionId, rows) {
      if (rows.length === 0) return [];
      const owned = db
        .select({ id: studySessions.id })
        .from(studySessions)
        .where(sessionWhere(learnerId, { ids: [sessionId] }));
      return db
        .insert(sessionActivities)
        .values(rows.map((row) => ({ ...row, sessionId: sql`(${owned})` })))
        .returning();
    },
    async moveActivities(learnerId, from, to, ids) {
      const destination = db
        .select({ id: studySessions.id })
        .from(studySessions)
        .where(sessionWhere(learnerId, { ids: [to] }));
      const moved = await db
        .update(sessionActivities)
        .set({ sessionId: sql`(${destination})` })
        .where(activityWhere(learnerId, { sessionIds: [from], ids }))
        .returning({ id: sessionActivities.id });
      if (moved.length !== ids.length) throw new Error('Unable to move session activities');
    },
    async patchActivities(learnerId, query, patch, expected) {
      if (Object.values(patch).every((value) => value === undefined)) return [];
      return db
        .update(sessionActivities)
        .set(patch)
        .where(
          and(
            activityWhere(learnerId, query),
            expected?.statuses === undefined
              ? undefined
              : inArray(sessionActivities.status, expected.statuses),
            expected?.exerciseIds === undefined
              ? undefined
              : eq(sessionActivities.exerciseIds, [...expected.exerciseIds]),
            expected?.reason === undefined
              ? undefined
              : sql`${sessionActivities.reason} = ${JSON.stringify(expected.reason)}::jsonb`,
          ),
        )
        .returning();
    },
    async deleteActivities(learnerId, query) {
      await db.delete(sessionActivities).where(activityWhere(learnerId, query));
    },
    async readSchedulerFacts(learnerId, query) {
      const { now, recallExerciseIds } = query;
      const timezone = schedulerTimezone ?? (await core.getSettings(learnerId))?.timeZone ?? 'UTC';
      const endOfDay = startOfNextCalendarDay(now, timezone);
      const multistepRepeatCutoff = new Date(now.getTime() - MULTISTEP_REPEAT_DAYS * 86_400_000);
      const [
        masteryRows,
        cards,
        recentAttempts,
        exerciseLastSeen,
        flags,
        projects,
        lessonRunRows,
        paperRows,
        recentLearnActivities,
        todayReviewLogs,
        completedReviewLogsToday,
        recallAttemptRows,
        speedEvidence,
      ] = await Promise.all([
        query.skip?.includes('mastery') ? undefined : core.listMastery(learnerId),
        db
          .select()
          .from(reviewCards)
          .where(and(eq(reviewCards.userId, learnerId), isNull(reviewCards.suspendedAt)))
          .orderBy(asc(reviewCards.conceptId), asc(reviewCards.dimension), asc(reviewCards.id)),
        core.listAttempts(learnerId, { order: 'scheduler', limit: 100 }),
        db
          .select({ exerciseId: attempts.exerciseId, lastAt: max(attempts.createdAt) })
          .from(attempts)
          .where(eq(attempts.userId, learnerId))
          .groupBy(attempts.exerciseId)
          .orderBy(asc(attempts.exerciseId)),
        db
          .select(flagFields)
          .from(remediationFlags)
          .where(and(eq(remediationFlags.userId, learnerId), eq(remediationFlags.status, 'open')))
          .orderBy(
            asc(remediationFlags.conceptId),
            asc(remediationFlags.targetPrereqId),
            asc(remediationFlags.id),
          ),
        query.skip?.includes('projectProgress')
          ? undefined
          : db
              .select({ projectId: projectProgress.projectId, status: projectProgress.status })
              .from(projectProgress)
              .where(eq(projectProgress.userId, learnerId))
              .orderBy(asc(projectProgress.projectId)),
        query.skip?.includes('lessonRuns')
          ? undefined
          : db
              .select({
                conceptId: lessonRuns.conceptId,
                status: lessonRuns.status,
                startedAt: lessonRuns.startedAt,
                retryAfter: lessonRuns.retryAfter,
              })
              .from(lessonRuns)
              .where(eq(lessonRuns.userId, learnerId))
              .orderBy(asc(lessonRuns.conceptId), desc(lessonRuns.startedAt), desc(lessonRuns.id)),
        db
          .select({ paperId: paperProgress.paperId, completedAt: paperProgress.completedAt })
          .from(paperProgress)
          .where(eq(paperProgress.userId, learnerId))
          .orderBy(asc(paperProgress.paperId)),
        db
          .select({
            conceptId: sessionActivities.conceptId,
            plannedMinutes: sql<number>`coalesce(sum(${sessionActivities.plannedMinutes}) filter (where ${eq(sessionActivities.kind, 'learn')}), 0)::int`,
            multistepCompletions: sql<
              Array<{ multistepId: string | null; completedAt: string }>
            >`coalesce(
                json_agg(
                  json_build_object(
                    'multistepId', ${sessionActivities.reason}->>'multistepId',
                    'completedAt', ${sessionActivities.completedAt}
                  )
                ) filter (where ${eq(sessionActivities.kind, 'multistep')}),
                '[]'::json
              )`,
          })
          .from(sessionActivities)
          .innerJoin(studySessions, eq(sessionActivities.sessionId, studySessions.id))
          .where(
            and(
              eq(studySessions.userId, learnerId),
              eq(sessionActivities.status, 'completed'),
              lte(sessionActivities.completedAt, now),
              or(
                and(
                  eq(sessionActivities.kind, 'learn'),
                  gte(sessionActivities.completedAt, new Date(now.getTime() - 7 * 86_400_000)),
                ),
                and(
                  eq(sessionActivities.kind, 'multistep'),
                  gte(sessionActivities.completedAt, multistepRepeatCutoff),
                ),
              ),
            ),
          )
          .groupBy(sessionActivities.conceptId),
        db
          .select({ conceptId: reviewCards.conceptId, createdAt: reviewLogs.createdAt })
          .from(reviewLogs)
          .innerJoin(reviewCards, eq(reviewLogs.cardId, reviewCards.id))
          .where(
            and(
              eq(reviewCards.userId, learnerId),
              sql`coalesce(${reviewLogs.fsrsLog}->>'source', '') <> 'mixed_quiz'`,
              gte(reviewLogs.createdAt, new Date(now.getTime() - 36 * 60 * 60 * 1000)),
              lt(reviewLogs.createdAt, endOfDay),
            ),
          ),
        db
          .select({
            activityId: attempts.activityId,
            conceptId: reviewCards.conceptId,
            rating: reviewLogs.rating,
            createdAt: reviewLogs.createdAt,
          })
          .from(reviewLogs)
          .innerJoin(reviewCards, eq(reviewLogs.cardId, reviewCards.id))
          .innerJoin(attempts, eq(reviewLogs.attemptId, attempts.id))
          .innerJoin(sessionActivities, eq(attempts.activityId, sessionActivities.id))
          .where(
            and(
              eq(reviewCards.userId, learnerId),
              inArray(sessionActivities.kind, ['review', 'multistep']),
              eq(sessionActivities.status, 'completed'),
              gte(reviewLogs.createdAt, new Date(now.getTime() - 36 * 60 * 60 * 1000)),
              lt(reviewLogs.createdAt, endOfDay),
            ),
          ),
        recallExerciseIds.length > 0
          ? db
              .selectDistinctOn([attempts.exerciseId], {
                exerciseId: attempts.exerciseId,
                correct: attempts.correct,
                createdAt: attempts.createdAt,
              })
              .from(attempts)
              .where(
                and(
                  eq(attempts.userId, learnerId),
                  sql`${attempts.exerciseId} = any(array[${sql.join(
                    recallExerciseIds.map((exerciseId) => sql`${exerciseId}`),
                    sql`, `,
                  )}]::text[])`,
                ),
              )
              .orderBy(
                asc(attempts.exerciseId),
                desc(attempts.createdAt),
                desc(attempts.attemptNo),
                desc(attempts.correct),
                desc(attempts.id),
              )
          : Promise.resolve(
              [] as Array<{
                exerciseId: string;
                correct: number;
                createdAt: Date;
              }>,
            ),
        core.listTopicSpeedEvidence(learnerId),
      ]);
      return {
        mastery: masteryRows,
        lessonRuns: lessonRunRows,
        projectProgress: projects,
        cards: cards.map(mapReviewCard),
        topicSpeeds: speedEvidence,
        recentAttempts,
        exerciseLastSeen: exerciseLastSeen.flatMap(({ exerciseId, lastAt }) =>
          lastAt ? [{ exerciseId, lastAt }] : [],
        ),
        flags,
        paperProgress: paperRows,
        learnMinutes: recentLearnActivities.flatMap(({ conceptId, plannedMinutes }) =>
          conceptId && plannedMinutes > 0 ? [{ conceptId, plannedMinutes }] : [],
        ),
        reviewLogFacts: todayReviewLogs,
        completedReviewLogFacts: completedReviewLogsToday,
        multistepCompletions: recentLearnActivities.flatMap(({ multistepCompletions }) =>
          multistepCompletions.flatMap(({ multistepId, completedAt }) =>
            typeof multistepId === 'string'
              ? [{ multistepId, completedAt: new Date(completedAt) }]
              : [],
          ),
        ),
        recallAttempts: recallAttemptRows,
      };
    },
  };
}
