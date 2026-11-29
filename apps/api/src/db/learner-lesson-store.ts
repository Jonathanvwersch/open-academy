import type { FlagQuery, LessonKey, LessonStore } from '@open-academy/engine/store';
import { and, eq, getTableColumns, inArray, isNull, notInArray, or, sql } from 'drizzle-orm';
import type { DrizzleConnection } from './learner-core-store.js';
import {
  attempts,
  lessonProblems,
  lessonQuizAttempts,
  lessonQuizItems,
  lessonRuns,
  mastery,
  masteryEvents,
  remediationFlags,
  reviewCards,
} from './schema.js';

const { userId: _flagOwner, ...flagFields } = getTableColumns(remediationFlags);
const { userId: _lessonOwner, ...lessonRunFields } = getTableColumns(lessonRuns);

export type DrizzleLessonStore = Pick<
  LessonStore,
  | 'listLessonRuns'
  | 'getLessonRun'
  | 'lockLessonProblem'
  | 'insertLessonRunIfAbsent'
  | 'patchLessonRun'
  | 'listLessonProblems'
  | 'insertLessonProblem'
  | 'patchLessonProblem'
  | 'deleteLessonProblems'
  | 'readLessonQuiz'
  | 'insertLessonQuiz'
  | 'patchLessonQuizAttempt'
  | 'patchLessonQuizItem'
  | 'deleteLessonQuizRows'
  | 'listRemediationFlags'
  | 'insertRemediationFlags'
  | 'resolveRemediationFlags'
  | 'clearTopicProgress'
  | 'listOpenRemediationFlags'
>;

export function drizzleLessonStore(db: DrizzleConnection): DrizzleLessonStore {
  function lessonWhere(learnerId: string, key: LessonKey) {
    return and(
      eq(lessonRuns.userId, learnerId),
      'runId' in key ? eq(lessonRuns.id, key.runId) : eq(lessonRuns.conceptId, key.conceptId),
    );
  }

  function ownedLesson(learnerId: string, runId: string) {
    return db
      .select({ id: lessonRuns.id })
      .from(lessonRuns)
      .where(lessonWhere(learnerId, { runId }));
  }

  function ownedQuizAttempts(learnerId: string, runId: string) {
    return db
      .select({ id: lessonQuizAttempts.id })
      .from(lessonQuizAttempts)
      .where(inArray(lessonQuizAttempts.runId, ownedLesson(learnerId, runId)));
  }

  function flagWhere(learnerId: string, query: FlagQuery) {
    return and(
      eq(remediationFlags.userId, learnerId),
      query.conceptId === undefined ? undefined : eq(remediationFlags.conceptId, query.conceptId),
      query.targetPrereqIds === undefined
        ? undefined
        : inArray(remediationFlags.targetPrereqId, query.targetPrereqIds),
      query.status === undefined ? undefined : eq(remediationFlags.status, query.status),
      query.excludeOpenedByActivityId === undefined
        ? undefined
        : or(
            isNull(remediationFlags.openedByAttemptId),
            notInArray(
              remediationFlags.openedByAttemptId,
              db
                .select({ id: attempts.id })
                .from(attempts)
                .where(eq(attempts.activityId, query.excludeOpenedByActivityId)),
            ),
          ),
    );
  }

  return {
    async listLessonRuns(learnerId) {
      return db.select(lessonRunFields).from(lessonRuns).where(eq(lessonRuns.userId, learnerId));
    },
    async getLessonRun(learnerId, key, options) {
      if ('conceptId' in key && key.quizItemId !== undefined) {
        const joined = db
          .select(lessonRunFields)
          .from(lessonQuizItems)
          .innerJoin(lessonQuizAttempts, eq(lessonQuizItems.quizAttemptId, lessonQuizAttempts.id))
          .innerJoin(lessonRuns, eq(lessonQuizAttempts.runId, lessonRuns.id))
          .where(and(lessonWhere(learnerId, key), eq(lessonQuizItems.id, key.quizItemId)))
          .limit(1);
        const [row] = await (options?.forUpdate
          ? joined.for('update', { of: lessonRuns })
          : joined);
        return row;
      }
      const select = db
        .select(lessonRunFields)
        .from(lessonRuns)
        .where(lessonWhere(learnerId, key))
        .limit(1);
      const [row] = await (options?.forUpdate ? select.for('update') : select);
      return row;
    },
    async lockLessonProblem(learnerId, conceptId, problemId) {
      const run = await this.getLessonRun(learnerId, { conceptId }, { forUpdate: true });
      if (!run) return undefined;
      const [problem] = await db
        .select()
        .from(lessonProblems)
        .where(and(eq(lessonProblems.runId, run.id), eq(lessonProblems.id, problemId)))
        .for('update')
        .limit(1);
      return problem ? { run, problem } : undefined;
    },
    async insertLessonRunIfAbsent(learnerId, run) {
      const [row] = await db
        .insert(lessonRuns)
        .values({ ...run, userId: learnerId })
        .onConflictDoNothing({ target: [lessonRuns.userId, lessonRuns.conceptId] })
        .returning(lessonRunFields);
      return row;
    },
    async patchLessonRun(learnerId, runId, patch) {
      const [row] = Object.values(patch).some((value) => value !== undefined)
        ? await db
            .update(lessonRuns)
            .set(patch)
            .where(lessonWhere(learnerId, { runId }))
            .returning(lessonRunFields)
        : [await this.getLessonRun(learnerId, { runId })];
      if (!row) throw new Error('Lesson run not found');
      return row;
    },
    async listLessonProblems(learnerId, runId) {
      return db
        .select(getTableColumns(lessonProblems))
        .from(lessonProblems)
        .innerJoin(lessonRuns, eq(lessonProblems.runId, lessonRuns.id))
        .where(lessonWhere(learnerId, { runId }))
        .orderBy(lessonProblems.servedAt, lessonProblems.position, lessonProblems.id);
    },
    async insertLessonProblem(learnerId, runId, problem) {
      const owned = ownedLesson(learnerId, runId);
      const [row] = await db
        .insert(lessonProblems)
        .values({ ...problem, runId: sql`(${owned})` })
        .returning();
      if (!row) throw new Error('Unable to insert lesson problem');
      return row;
    },
    async patchLessonProblem(learnerId, runId, problemId, patch) {
      if (Object.values(patch).every((value) => value === undefined)) return;
      await db
        .update(lessonProblems)
        .set(patch)
        .where(
          and(
            inArray(lessonProblems.runId, ownedLesson(learnerId, runId)),
            eq(lessonProblems.id, problemId),
          ),
        );
    },
    async deleteLessonProblems(learnerId, runId, ids) {
      if (ids.length === 0) return;
      await db
        .delete(lessonProblems)
        .where(
          and(
            inArray(lessonProblems.runId, ownedLesson(learnerId, runId)),
            inArray(lessonProblems.id, ids),
          ),
        );
    },
    async readLessonQuiz(learnerId, runId) {
      const rows = await db
        .select({ attempt: lessonQuizAttempts, item: lessonQuizItems })
        .from(lessonQuizAttempts)
        .leftJoin(lessonQuizItems, eq(lessonQuizItems.quizAttemptId, lessonQuizAttempts.id))
        .where(inArray(lessonQuizAttempts.runId, ownedLesson(learnerId, runId)))
        .orderBy(lessonQuizAttempts.attemptNo, lessonQuizItems.position, lessonQuizItems.id);
      return {
        quizAttempts: [...new Map(rows.map(({ attempt }) => [attempt.id, attempt])).values()],
        quizItems: rows.flatMap(({ item }) => (item ? [item] : [])),
      };
    },
    async insertLessonQuiz(learnerId, runId, attempt, items) {
      const owned = ownedLesson(learnerId, runId);
      const [row] = await db
        .insert(lessonQuizAttempts)
        .values({ ...attempt, runId: sql`(${owned})` })
        .returning();
      if (!row) throw new Error('Unable to insert lesson quiz');
      if (items.length) {
        await db
          .insert(lessonQuizItems)
          .values(items.map((item) => ({ ...item, quizAttemptId: row.id })));
      }
      return row;
    },
    async patchLessonQuizAttempt(learnerId, runId, attemptId, patch) {
      if (Object.values(patch).every((value) => value === undefined)) return;
      await db
        .update(lessonQuizAttempts)
        .set(patch)
        .where(
          and(
            inArray(lessonQuizAttempts.runId, ownedLesson(learnerId, runId)),
            eq(lessonQuizAttempts.id, attemptId),
          ),
        );
    },
    async patchLessonQuizItem(learnerId, runId, itemId, { replacementId, ...patch }, expected) {
      const where = and(
        inArray(lessonQuizItems.quizAttemptId, ownedQuizAttempts(learnerId, runId)),
        eq(lessonQuizItems.id, itemId),
        expected?.unanswered ? isNull(lessonQuizItems.answeredAt) : undefined,
      );
      const changes = { ...patch, id: replacementId };
      const [row] = Object.values(changes).some((value) => value !== undefined)
        ? await db.update(lessonQuizItems).set(changes).where(where).returning()
        : await db.select().from(lessonQuizItems).where(where);
      return row;
    },
    async deleteLessonQuizRows(learnerId, runId, { itemIds, attemptIds }) {
      if (itemIds?.length) {
        await db
          .delete(lessonQuizItems)
          .where(
            and(
              inArray(lessonQuizItems.quizAttemptId, ownedQuizAttempts(learnerId, runId)),
              inArray(lessonQuizItems.id, itemIds),
            ),
          );
      }
      if (attemptIds?.length) {
        await db
          .delete(lessonQuizAttempts)
          .where(
            and(
              inArray(lessonQuizAttempts.runId, ownedLesson(learnerId, runId)),
              inArray(lessonQuizAttempts.id, attemptIds),
            ),
          );
      }
    },
    async listRemediationFlags(learnerId, query) {
      return db.select(flagFields).from(remediationFlags).where(flagWhere(learnerId, query));
    },
    async insertRemediationFlags(learnerId, flags) {
      if (flags.length)
        await db
          .insert(remediationFlags)
          .values(flags.map((flag) => ({ ...flag, userId: learnerId })));
    },
    async resolveRemediationFlags(learnerId, query, now) {
      await db
        .update(remediationFlags)
        .set({ status: 'resolved', resolvedAt: now })
        .where(and(flagWhere(learnerId, query), eq(remediationFlags.status, 'open')));
    },
    async clearTopicProgress(learnerId, conceptId) {
      await db
        .delete(masteryEvents)
        .where(and(eq(masteryEvents.userId, learnerId), eq(masteryEvents.conceptId, conceptId)));
      await db
        .delete(mastery)
        .where(and(eq(mastery.userId, learnerId), eq(mastery.conceptId, conceptId)));
      await db
        .delete(reviewCards)
        .where(and(eq(reviewCards.userId, learnerId), eq(reviewCards.conceptId, conceptId)));
      await db.delete(lessonRuns).where(lessonWhere(learnerId, { conceptId }));
      await db
        .delete(remediationFlags)
        .where(
          and(
            eq(remediationFlags.userId, learnerId),
            or(
              eq(remediationFlags.conceptId, conceptId),
              eq(remediationFlags.targetPrereqId, conceptId),
            ),
          ),
        );
    },
    async listOpenRemediationFlags(learnerId) {
      return db
        .select({
          id: remediationFlags.id,
          conceptId: remediationFlags.conceptId,
          targetPrereqId: remediationFlags.targetPrereqId,
        })
        .from(remediationFlags)
        .where(and(eq(remediationFlags.userId, learnerId), eq(remediationFlags.status, 'open')));
    },
  };
}
