import { type CourseStore, compareCompletedActivities } from '@open-academy/engine/store';
import { and, desc, eq, getTableColumns, gte, inArray, isNull, lt, sql } from 'drizzle-orm';
import type { DrizzleConnection } from './learner-core-store.js';
import {
  attempts,
  lessonProblems,
  lessonRuns,
  masteryEvents,
  paperProgress,
  projectProgress,
  projectSubmissions,
  reviewCards,
  sessionActivities,
  studySessions,
  xpEvents,
} from './schema.js';

export type DrizzleCourseStore = Pick<
  CourseStore,
  | 'listXpSummary'
  | 'listProgressXpDays'
  | 'listActivityAttemptKeys'
  | 'listProjectProgress'
  | 'setProjectProgress'
  | 'listProjectSubmissions'
  | 'addProjectSubmission'
  | 'listPaperProgress'
  | 'getPaperProgress'
  | 'savePaperProgress'
  | 'listCompletedActivities'
  | 'listCourseLessonProblems'
  | 'listCourseMasteryEvents'
  | 'listDueReviewConcepts'
>;

const { seq: _submissionOrder, ...submissionFields } = getTableColumns(projectSubmissions);

export function drizzleCourseStore(db: DrizzleConnection): DrizzleCourseStore {
  return {
    async listProgressXpDays(learnerId) {
      return db
        .select({
          localDate: xpEvents.localDate,
          amount:
            sql`coalesce(sum(${xpEvents.amount}) filter (where ${xpEvents.reason} is distinct from 'rushed_answers'),0)`.mapWith(
              Number,
            ),
          hasPositiveXp: sql<boolean>`bool_or(${xpEvents.amount} > 0)`,
        })
        .from(xpEvents)
        .where(eq(xpEvents.userId, learnerId))
        .groupBy(xpEvents.localDate);
    },
    async listXpSummary(learnerId, detailDate) {
      const detailSource = sql<
        string | null
      >`case when ${xpEvents.localDate} = ${detailDate} then ${xpEvents.sourceKey} end`;
      return db
        .select({
          localDate: xpEvents.localDate,
          sourceKey: detailSource.as('detail_source'),
          amount: sql`sum(${xpEvents.amount})`.mapWith(Number),
          hasPositiveXp: sql<boolean>`bool_or(${xpEvents.amount} > 0)`,
        })
        .from(xpEvents)
        .where(eq(xpEvents.userId, learnerId))
        .groupBy(({ localDate, sourceKey }) => [localDate, sourceKey]);
    },
    async listActivityAttemptKeys(learnerId, activityIds) {
      if (!activityIds.length) return [];
      return db
        .select({ activityId: attempts.activityId, exerciseId: attempts.exerciseId })
        .from(attempts)
        .where(and(eq(attempts.userId, learnerId), inArray(attempts.activityId, activityIds)));
    },
    async listProjectProgress(learnerId) {
      return db
        .select({ projectId: projectProgress.projectId, status: projectProgress.status })
        .from(projectProgress)
        .where(eq(projectProgress.userId, learnerId))
        .orderBy(projectProgress.projectId);
    },
    async setProjectProgress(learnerId, input) {
      await db
        .insert(projectProgress)
        .values({
          userId: learnerId,
          projectId: input.projectId,
          status: input.status,
          completedAt: input.completedAt,
        })
        .onConflictDoUpdate({
          target: [projectProgress.userId, projectProgress.projectId],
          set: { status: input.status, completedAt: input.completedAt },
        });
    },
    async listProjectSubmissions(learnerId, query = {}) {
      const rows = db
        .select(submissionFields)
        .from(projectSubmissions)
        .where(
          and(
            eq(projectSubmissions.userId, learnerId),
            query.projectId === undefined
              ? undefined
              : eq(projectSubmissions.projectId, query.projectId),
          ),
        )
        .orderBy(desc(projectSubmissions.createdAt), desc(projectSubmissions.seq));
      return query.limit === undefined ? rows : rows.limit(query.limit);
    },
    async addProjectSubmission(learnerId, submission) {
      const [saved] = await db
        .insert(projectSubmissions)
        .values({ ...submission, userId: learnerId })
        .returning(submissionFields);
      if (!saved) throw new Error('Project submission insert returned no row');
      return saved;
    },
    async listPaperProgress(learnerId) {
      return db
        .select({ paperId: paperProgress.paperId, completedAt: paperProgress.completedAt })
        .from(paperProgress)
        .where(eq(paperProgress.userId, learnerId))
        .orderBy(paperProgress.paperId);
    },
    async getPaperProgress(learnerId, paperId) {
      const [progress] = await db
        .select()
        .from(paperProgress)
        .where(and(eq(paperProgress.userId, learnerId), eq(paperProgress.paperId, paperId)))
        .limit(1);
      return progress;
    },
    async savePaperProgress(learnerId, patch) {
      const [saved] = await db
        .insert(paperProgress)
        .values({
          userId: learnerId,
          paperId: patch.paperId,
          lastPage: patch.lastPage ?? 1,
          notes: patch.notes ?? {},
          summary: patch.summary ?? null,
          summaryJudgement: (patch.summaryJudgement ?? null) as never,
          completedAt: patch.completedAt ?? null,
          updatedAt: patch.updatedAt,
        })
        .onConflictDoUpdate({
          target: [paperProgress.userId, paperProgress.paperId],
          set: {
            ...(patch.lastPage !== undefined ? { lastPage: patch.lastPage } : {}),
            ...(patch.notes !== undefined
              ? { notes: sql`${paperProgress.notes} || ${JSON.stringify(patch.notes)}::jsonb` }
              : {}),
            ...(patch.summary !== undefined ? { summary: patch.summary } : {}),
            ...(patch.summaryJudgement !== undefined
              ? { summaryJudgement: patch.summaryJudgement as never }
              : {}),
            ...(patch.completedAt !== undefined ? { completedAt: patch.completedAt } : {}),
            updatedAt: patch.updatedAt,
          },
        })
        .returning();
      if (!saved) throw new Error('Paper progress upsert returned no row');
      return saved;
    },
    async listCompletedActivities(learnerId, since) {
      const rows = await db
        .select({ activity: sessionActivities, sessionStartedAt: studySessions.startedAt })
        .from(sessionActivities)
        .innerJoin(studySessions, eq(sessionActivities.sessionId, studySessions.id))
        .where(
          and(
            eq(studySessions.userId, learnerId),
            eq(sessionActivities.status, 'completed'),
            gte(sessionActivities.completedAt, since),
          ),
        );
      return rows.sort(compareCompletedActivities).map(({ activity }) => activity);
    },
    async listCourseLessonProblems(learnerId, runIds) {
      if (runIds.length === 0) return [];
      return db
        .select(getTableColumns(lessonProblems))
        .from(lessonProblems)
        .innerJoin(lessonRuns, eq(lessonProblems.runId, lessonRuns.id))
        .where(and(eq(lessonRuns.userId, learnerId), inArray(lessonProblems.runId, runIds)))
        .orderBy(
          lessonRuns.conceptId,
          lessonProblems.servedAt,
          lessonProblems.knowledgePointId,
          lessonProblems.round,
          lessonProblems.position,
        );
    },
    async listCourseMasteryEvents(learnerId, conceptIds) {
      if (conceptIds.length === 0) return [];
      return db
        .select({
          conceptId: masteryEvents.conceptId,
          fromState: masteryEvents.fromState,
          toState: masteryEvents.toState,
          createdAt: masteryEvents.createdAt,
        })
        .from(masteryEvents)
        .where(
          and(eq(masteryEvents.userId, learnerId), inArray(masteryEvents.conceptId, conceptIds)),
        )
        .orderBy(
          masteryEvents.conceptId,
          masteryEvents.createdAt,
          sql`${masteryEvents.fromState}::text`,
          sql`${masteryEvents.toState}::text`,
        );
    },
    async listDueReviewConcepts(learnerId, before) {
      const rows = await db
        .select({ conceptId: reviewCards.conceptId })
        .from(reviewCards)
        .where(
          and(
            eq(reviewCards.userId, learnerId),
            isNull(reviewCards.suspendedAt),
            lt(reviewCards.dueAt, before),
          ),
        )
        .orderBy(reviewCards.dueAt, reviewCards.conceptId, reviewCards.dimension);
      return rows.map(({ conceptId }) => conceptId);
    },
  };
}
