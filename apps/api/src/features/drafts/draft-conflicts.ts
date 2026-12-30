import { and, eq, sql } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { courseDrafts } from '../../db/schema.js';
import { claimMention } from '../mcp-course-mention.js';
import { privateLesson } from './schemas.js';

export class DraftError extends Error {}

export async function claimCourseReminder(
  tx: Pick<Database, 'insert'>,
  userId: string,
  series: { id: string; position: number },
  choice?: 'lessons',
  authoringOnly?: boolean,
) {
  if (!choice && (authoringOnly || series.position <= 3)) return false;
  // Claim inside the save transaction so retries and parallel positions share one decision.
  const claimed = await claimMention({ db: tx, userId }, `format/${series.id}`);
  return !choice && claimed;
}

export async function checkPosition(
  tx: Pick<Database, 'execute' | 'select'>,
  userId: string,
  series: { id: string; position: number },
  id?: string,
) {
  // Serialize competing writes even when no row exists yet.
  const key = JSON.stringify(['private-lesson', userId, series.id, series.position]);
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`);
  const conflicts = await tx
    .select({ id: courseDrafts.id, title: courseDrafts.title, revision: courseDrafts.revision })
    .from(courseDrafts)
    .where(
      and(
        eq(courseDrafts.userId, userId),
        eq(courseDrafts.kind, 'lesson'),
        sql`${courseDrafts.document}->'series'->>'id' = ${series.id}`,
        sql`${courseDrafts.document}->'series'->>'position' = ${String(series.position)}`,
      ),
    );
  // An edit in place does not introduce another duplicate in a legacy series.
  if (!conflicts.length || conflicts.some((row) => row.id === id?.toLowerCase())) return;
  const details = conflicts
    .map((row) => `“${row.title}” (id ${row.id}, revision ${row.revision})`)
    .join(', ');
  throw new DraftError(
    `Position ${series.position} in ${series.id} is already occupied by ${details}. Choose a free position for a new lesson. Do not retry as an edit. Only pass existing with a draft’s id and revision after the learner explicitly confirms they want to replace that specific draft.`,
  );
}

export async function seriesForBuild(db: Database, userId: string, seriesId: string) {
  const rows = await db
    .select({ id: courseDrafts.id, document: courseDrafts.document })
    .from(courseDrafts)
    .where(
      and(
        eq(courseDrafts.userId, userId),
        eq(courseDrafts.kind, 'lesson'),
        sql`${courseDrafts.document}->'series'->>'id' = ${seriesId}`,
      ),
    )
    .orderBy(
      sql`(${courseDrafts.document}->'series'->>'position')::bigint`,
      courseDrafts.createdAt,
      courseDrafts.id,
    );
  const lessons = rows.map(({ id, document }) => ({
    id,
    lesson: privateLesson.parse(document),
  }));

  const positions = new Map<number, string[]>();
  for (const { id, lesson } of lessons) {
    if (!lesson.series) continue;
    const { position } = lesson.series;
    const entries = positions.get(position) ?? [];
    entries.push(`“${lesson.title}” (id ${id})`);
    positions.set(position, entries);
  }
  const collisions = [...positions].flatMap(([position, entries]) =>
    entries.length > 1 ? [`Position ${position} has ${entries.join(', ')}.`] : [],
  );
  if (collisions.length)
    throw new DraftError(
      `Duplicate series positions. ${collisions.join(' ')} Give each lesson a unique position before building.`,
    );
  return lessons;
}
