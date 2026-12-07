import { randomUUID } from 'node:crypto';
import { localDateKey } from '@open-academy/engine';
import { and, eq, getTableColumns, gte, isNull, lt, not, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '../../db/client.js';
import { hasStudyAccess } from '../../db/guest-retention.js';
import { hasCourseExtensions, publishedCourseIds } from '../../db/learner-content-state.js';
import { requestBudget } from '../../db/request-budget.js';
import { users } from '../../db/schema.js';

export function createDemoLearnerResolver(db: Database, ttlHours: number) {
  let lastCleanup = Number.NEGATIVE_INFINITY;
  const creations = new Map<string, number[]>();
  return async (input: {
    cookie?: string;
    allowCreate: boolean;
    ip: string;
    timeZone: string;
    now: Date;
  }) => {
    const timestamp = input.now.getTime();
    const cutoff = new Date(timestamp - ttlHours * 3_600_000);
    const parsedCookie = z.string().uuid().safeParse(input.cookie);
    if (parsedCookie.success) {
      const [user] = await db
        .select({ ...getTableColumns(users), publishedCourseIds, hasCourseExtensions })
        .from(users)
        .where(
          and(
            isNull(users.googleSubject),
            eq(users.id, parsedCookie.data),
            or(gte(users.createdAt, cutoff), hasStudyAccess(input.now)),
            sql`${users.prefs}->>'demo' = 'true'`,
          ),
        );
      if (user) return { user, created: false };
    }
    if (!input.allowCreate) return null;
    for (const [ip, attempts] of creations) {
      const recent = attempts.filter((time) => time > timestamp - 3_600_000);
      if (recent.length) creations.set(ip, recent);
      else creations.delete(ip);
    }
    const attempts = creations.get(input.ip) ?? [];
    if (attempts.length >= 30) return null;
    attempts.push(timestamp);
    creations.set(input.ip, attempts);
    if (!(await requestBudget(db, 'guest-creation', 600, 60_000))) return null;
    if (timestamp - lastCleanup >= 600_000) {
      lastCleanup = timestamp;
      await db
        .delete(users)
        .where(
          and(
            isNull(users.googleSubject),
            lt(users.createdAt, cutoff),
            not(hasStudyAccess(input.now)),
            sql`${users.prefs}->>'demo' = 'true'`,
          ),
        );
    }
    const [user] = await db
      .insert(users)
      .values({
        id: randomUUID(),
        displayName: 'Learner',
        timezone: input.timeZone,
        startDate: localDateKey(input.now, input.timeZone),
        prefs: { scheduleMinutes: 60, demo: true },
        createdAt: input.now,
      })
      .returning();
    if (!user) throw new Error('Could not create demo learner');
    return { user: { ...user, publishedCourseIds: [], hasCourseExtensions: false }, created: true };
  };
}
