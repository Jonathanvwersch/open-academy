import { localDateKey } from '@open-academy/engine';
import { startOfNextCalendarDay } from '@open-academy/engine/store';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { courseDrafts } from '../../db/schema.js';

export function privateLessonDueAt(input: { correct: boolean; now: Date; timeZone: string }): Date {
  if (!input.correct) return input.now;
  return startOfNextCalendarDay(input.now, input.timeZone);
}

export function privateLessonFeedback(reveal: boolean, authored: string): string {
  return reveal ? authored : 'That option is not correct. Review the worked example and try again.';
}

export async function duePrivateLessons(db: Database, userId: string, now: Date, timeZone: string) {
  const today = localDateKey(now, timeZone);
  const rows = await db
    .select({
      id: courseDrafts.id,
      title: courseDrafts.title,
      revision: courseDrafts.revision,
      dueAt: courseDrafts.dueAt,
    })
    .from(courseDrafts)
    .where(and(eq(courseDrafts.userId, userId), eq(courseDrafts.kind, 'lesson')));
  return rows.flatMap((row) => {
    if (!row.dueAt) return [];
    const dueOn = localDateKey(row.dueAt, timeZone);
    if (dueOn > today) return [];
    return [
      {
        id: row.id,
        title: row.title,
        revision: row.revision,
        dueAt: row.dueAt.toISOString(),
        overdue: dueOn < today,
        next: 'open_draft' as const,
        arguments: { id: row.id },
      },
    ];
  });
}
