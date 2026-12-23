import { and, between, eq, type SQL, type SQLWrapper, sql } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { sessionActivities as activities, studySessions as sessions } from '../../db/schema.js';

function counts() {
  return { users: 0, sessions: 0, activities: 0 };
}

export async function studyBreakdown(
  db: Database,
  { since, until }: { since: Date; until: Date },
  include: (column: SQLWrapper) => SQL | undefined,
) {
  // A completion can fall in a later window than the start of its session.
  const starts = db
    .select({
      owner: sessions.userId,
      channel: sessions.channel,
      started: sql<number>`1`.as('started'),
    })
    .from(sessions)
    .where(and(between(sessions.startedAt, since, until), include(sessions.userId)));
  const completions = db
    .select({
      owner: sessions.userId,
      channel: sessions.channel,
      started: sql<number>`0`.as('started'),
    })
    .from(activities)
    .innerJoin(sessions, eq(sessions.id, activities.sessionId))
    .where(
      and(
        eq(activities.status, 'completed'),
        between(activities.completedAt, since, until),
        include(sessions.userId),
      ),
    );

  const events = starts.unionAll(completions).as('study_events');
  const rows = await db
    .select({
      owner: events.owner,
      channel: events.channel,
      sessions: sql<number>`count(*) filter (where ${events.started} = 1)::int`,
      activities: sql<number>`count(*) filter (where ${events.started} = 0)::int`,
    })
    .from(events)
    .groupBy(events.owner, events.channel);

  const result = { total: counts(), mcp: counts(), web: counts(), unknown: counts(), bothUsers: 0 };
  const owners = new Set<string>();
  const attributed = new Set<string>();
  for (const row of rows) {
    owners.add(row.owner);
    // Each owner has at most one row per channel.
    if (row.channel) {
      if (attributed.has(row.owner)) result.bothUsers++;
      attributed.add(row.owner);
    }
    const group = result[row.channel ?? 'unknown'];
    group.users++;
    group.sessions += row.sessions;
    group.activities += row.activities;
    result.total.sessions += row.sessions;
    result.total.activities += row.activities;
  }
  result.total.users = owners.size;
  return result;
}
