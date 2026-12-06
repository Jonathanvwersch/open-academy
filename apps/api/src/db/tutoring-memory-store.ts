import type { TutoringMemoryStore } from '@open-academy/engine/store';
import {
  and,
  asc,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  or,
  sql,
} from 'drizzle-orm';
import type { DrizzleConnection } from './learner-core-store.js';
import { studySessions } from './study-session-schema.js';
import {
  studyMemories,
  tutoringOverrides,
  tutoringReviewPauses,
} from './tutoring-memory-schema.js';

const { id, note, createdVia, createdAt, updatedAt, feedback } = studyMemories;
const fields = { id, note, createdVia, createdAt, updatedAt, feedback };

export function drizzleTutoringMemoryStore(db: DrizzleConnection): TutoringMemoryStore {
  const owns = (learnerId: string) => eq(studyMemories.userId, learnerId);
  return {
    async listTutoringOverrides(learnerId, now) {
      const table = tutoringOverrides;
      const rows = await db
        .select({
          id: table.id,
          sessionId: table.sessionId,
          expiresAt: table.expiresAt,
          preferences: table.preferences,
        })
        .from(table)
        .leftJoin(
          studySessions,
          and(eq(table.sessionId, studySessions.id), eq(studySessions.userId, learnerId)),
        )
        .where(
          and(
            eq(table.userId, learnerId),
            or(isNull(table.expiresAt), gt(table.expiresAt, now)),
            or(isNull(table.sessionId), inArray(studySessions.status, ['active', 'planned'])),
          ),
        )
        .orderBy(asc(table.sequence));
      return rows.map((row) => ({ ...row, expiresAt: row.expiresAt?.toISOString() ?? null }));
    },
    async saveTutoringOverride(learnerId, value, now) {
      const table = tutoringOverrides;
      await db.delete(table).where(
        and(
          eq(table.userId, learnerId),
          or(
            lte(table.expiresAt, now),
            inArray(
              table.sessionId,
              db
                .select({ id: studySessions.id })
                .from(studySessions)
                .where(
                  and(
                    eq(studySessions.userId, learnerId),
                    inArray(studySessions.status, ['completed', 'abandoned']),
                  ),
                ),
            ),
          ),
        ),
      );
      await db.insert(table).values({
        ...value,
        userId: learnerId,
        expiresAt: value.expiresAt ? new Date(value.expiresAt) : null,
      });
    },
    async deleteTutoringOverrides(learnerId, overrideId) {
      await db
        .delete(tutoringOverrides)
        .where(
          and(
            eq(tutoringOverrides.userId, learnerId),
            overrideId ? eq(tutoringOverrides.id, overrideId) : undefined,
          ),
        );
    },
    async readReviewPause(learnerId, now) {
      const [row] = await db
        .select({ expiresAt: tutoringReviewPauses.expiresAt })
        .from(tutoringReviewPauses)
        .where(
          and(eq(tutoringReviewPauses.userId, learnerId), gt(tutoringReviewPauses.expiresAt, now)),
        );
      return row?.expiresAt ?? null;
    },
    async writeReviewPause(learnerId, until, now) {
      if (!until) {
        await db.delete(tutoringReviewPauses).where(eq(tutoringReviewPauses.userId, learnerId));
        return;
      }
      const values = { createdAt: now, expiresAt: until };
      await db
        .insert(tutoringReviewPauses)
        .values({ userId: learnerId, ...values })
        .onConflictDoUpdate({ target: tutoringReviewPauses.userId, set: values });
    },
    listStudyMemories(
      learnerId,
      {
        id: memoryId,
        topic,
        conceptId,
        kind,
        courseId,
        sessionId,
        query,
        limit,
        cursor,
        evidenceSince,
      },
    ) {
      const exactTopic = topic ? sql`lower(${note}->>'topic') = lower(${topic})` : undefined;
      const sameConcept = conceptId
        ? or(
            sql`${note}->>'conceptId' = ${conceptId}`,
            exactTopic ? and(sql`${note}->>'conceptId' is null`, exactTopic) : undefined,
          )
        : exactTopic;
      const [after, afterId] = cursor?.split('|') ?? [];
      return db
        .select(fields)
        .from(studyMemories)
        .where(
          and(
            owns(learnerId),
            after
              ? or(
                  lt(updatedAt, new Date(after)),
                  and(eq(updatedAt, new Date(after)), gt(id, afterId)),
                )
              : undefined,
            courseId
              ? sql`(${note}->>'courseId' = ${courseId} or ${note}->>'courseId' is null)`
              : undefined,
            sessionId ? sql`${note}->>'sessionId' = ${sessionId}` : undefined,
            sameConcept,
            memoryId ? eq(id, memoryId) : undefined,
            evidenceSince ? and(isNotNull(feedback), gte(createdAt, evidenceSince)) : undefined,
            kind ? sql`${note}->>'kind' = ${kind}` : undefined,
            query
              ? sql`to_tsvector('simple', concat_ws(' ', ${note}->>'topic', ${note}->>'summary', ${note}->>'nextStep')) @@ plainto_tsquery('simple', ${query})`
              : undefined,
          ),
        )
        .orderBy(desc(updatedAt), asc(id))
        .limit(limit);
    },
    async getStudyMemory(learnerId, memoryId) {
      const [row] = await db
        .select(fields)
        .from(studyMemories)
        .where(and(owns(learnerId), eq(id, memoryId)));
      return row;
    },
    async saveStudyMemory(learnerId, memory) {
      await db
        .insert(studyMemories)
        .values({ ...memory, userId: learnerId })
        .onConflictDoUpdate({
          target: [studyMemories.userId, id],
          set: { note: memory.note, feedback: memory.feedback, updatedAt: memory.updatedAt },
        });
    },
    async deleteStudyMemories(learnerId, memoryId) {
      await db
        .delete(studyMemories)
        .where(and(owns(learnerId), memoryId ? eq(id, memoryId) : undefined));
    },
  };
}
