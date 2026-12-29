import { and, eq, gte, isNull, or, sql } from 'drizzle-orm';
import { mcpCodes, mcpGrants, users } from './schema.js';

// An authorized learner can return for spaced reviews after the anonymous browser trial ends.
export const hasStudyAccess = (now: Date) => sql<boolean>`(
  exists (select 1 from ${mcpGrants} where ${mcpGrants.userId} = ${users.id} and ${mcpGrants.refreshUntil} > ${now.toISOString()})
  or exists (select 1 from ${mcpCodes} where ${mcpCodes.userId} = ${users.id} and ${mcpCodes.expiresAt} > ${now.toISOString()})
)`;

export function activeGuest(id: string, cutoff: Date, now: Date) {
  return and(
    isNull(users.googleSubject),
    eq(users.id, id),
    or(gte(users.createdAt, cutoff), hasStudyAccess(now)),
    sql`${users.prefs}->>'demo' = 'true'`,
  );
}
