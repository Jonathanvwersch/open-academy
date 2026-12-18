import { createHash, timingSafeEqual } from 'node:crypto';
import { and, asc, desc, eq, gte, isNotNull, lte, sql } from 'drizzle-orm';
import type { Context, Hono } from 'hono';
import { z } from 'zod';
import type { Database } from '../../db/client.js';
import { mcpClients, mcpEvents, mcpFeedback, mcpGrants, users } from '../../db/schema.js';
import type { ApiEnv } from '../../http/context.js';

const hourMs = 60 * 60 * 1000;
const defaultHours = 24;
const maxHours = defaultHours * 365;
const feedbackKinds = [
  'bug',
  'friction',
  'feature_request',
  'confusion',
  'content_issue',
  'praise',
  'other',
] as const;

export function registerAdminStats(app: Hono<ApiEnv>, db: Database) {
  app.get('/api/admin/stats', (context) => adminStats(context, db));
}

async function adminStats(context: Context<ApiEnv>, db: Database) {
  const expected = process.env.STATS_TOKEN;
  if (!expected) return context.json({ error: 'Stats are not configured.' }, 503);
  const provided = bearerToken(context.req.header('Authorization'));
  if (!provided || !tokenMatches(provided, expected)) {
    return context.json({ error: 'Unauthorized.' }, 401);
  }
  const window = statsWindow(
    context.req.query('since'),
    context.req.query('until'),
    context.req.query('hours'),
  );
  if ('error' in window) return context.json({ error: window.error }, 400);
  const { since, until } = window;
  const inWindow = () => and(gte(mcpEvents.createdAt, since), lte(mcpEvents.createdAt, until));
  const feedbackWindow = () =>
    and(gte(mcpFeedback.createdAt, since), lte(mcpFeedback.createdAt, until));
  const realFailure = () =>
    sql`(${mcpEvents.status} >= 500 or ${mcpEvents.status} = 429 or (${mcpEvents.status} in (400, 403) and coalesce(${mcpEvents.method}, '') <> 'OPTIONS') or (${mcpEvents.status} = 200 and ${mcpEvents.isError}))`;
  const protocolNoise = () =>
    sql`(${mcpEvents.status} in (405, 499) or (${mcpEvents.status} = 403 and ${mcpEvents.method} = 'OPTIONS'))`;
  const [
    totals,
    createdUsers,
    createdGrants,
    createdClients,
    userRows,
    toolRows,
    clientRows,
    toolErrorRows,
    feedbackTotals,
    feedbackKindRows,
    feedbackItems,
  ] = await Promise.all([
    db
      .select({
        totalEvents: sql<number>`cast(count(*) as int)`,
        authenticatedEvents: sql<number>`cast(count(*) filter (where ${mcpEvents.userId} is not null) as int)`,
        publicEvents: sql<number>`cast(count(*) filter (where ${mcpEvents.endpoint} = 'public') as int)`,
        toolCalls: sql<number>`cast(count(*) filter (where ${mcpEvents.rpcMethod} = 'tools/call') as int)`,
        initializes: sql<number>`cast(count(*) filter (where ${mcpEvents.rpcMethod} = 'initialize') as int)`,
        uniqueUsers: sql<number>`cast(count(distinct ${mcpEvents.userId}) as int)`,
        uniqueGrants: sql<number>`cast(count(distinct ${mcpEvents.grantId}) as int)`,
        errors: sql<number>`cast(count(*) filter (where ${mcpEvents.isError}) as int)`,
        unauthorized401s: sql<number>`cast(count(*) filter (where ${mcpEvents.status} = 401) as int)`,
        protocolNoise: sql<number>`cast(count(*) filter (where ${protocolNoise()}) as int)`,
        realErrors: sql<number>`cast(count(*) filter (where ${realFailure()}) as int)`,
      })
      .from(mcpEvents)
      .where(inWindow()),
    db
      .select({ count: sql<number>`cast(count(*) as int)` })
      .from(users)
      .where(and(gte(users.createdAt, since), lte(users.createdAt, until))),
    db
      .select({ count: sql<number>`cast(count(*) as int)` })
      .from(mcpGrants)
      .where(and(gte(mcpGrants.createdAt, since), lte(mcpGrants.createdAt, until))),
    db
      .select({ count: sql<number>`cast(count(*) as int)` })
      .from(mcpClients)
      .where(and(gte(mcpClients.registeredAt, since), lte(mcpClients.registeredAt, until))),
    db
      .select({
        userId: users.id,
        displayName: users.displayName,
        email: users.email,
        authType: sql<
          'google' | 'guest'
        >`case when ${users.googleSubject} is null then 'guest' else 'google' end`,
        totalCalls: sql<number>`cast(count(*) as int)`,
        toolCalls: sql<number>`cast(count(*) filter (where ${mcpEvents.rpcMethod} = 'tools/call') as int)`,
        toolsUsed: sql<
          string[] | null
        >`array_agg(distinct ${mcpEvents.toolName}) filter (where ${mcpEvents.toolName} is not null)`,
        clients: sql<
          string[] | null
        >`array_agg(distinct ${mcpEvents.clientName}) filter (where ${mcpEvents.clientName} is not null)`,
        firstSeen: sql<Date>`min(${mcpEvents.createdAt})`,
        lastSeen: sql<Date>`max(${mcpEvents.createdAt})`,
      })
      .from(mcpEvents)
      .innerJoin(users, eq(users.id, mcpEvents.userId))
      .where(inWindow())
      .groupBy(users.id, users.displayName, users.email, users.googleSubject)
      .orderBy(desc(sql`count(*)`), asc(users.id)),
    db
      .select({
        toolName: mcpEvents.toolName,
        endpoint: mcpEvents.endpoint,
        calls: sql<number>`cast(count(*) as int)`,
        uniqueUsers: sql<number>`cast(count(distinct ${mcpEvents.userId}) as int)`,
        errors: sql<number>`cast(count(*) filter (where ${mcpEvents.isError}) as int)`,
      })
      .from(mcpEvents)
      .where(and(inWindow(), isNotNull(mcpEvents.toolName)))
      .groupBy(mcpEvents.toolName, mcpEvents.endpoint)
      .orderBy(desc(sql`count(*)`), asc(mcpEvents.toolName), asc(mcpEvents.endpoint)),
    db
      .select({
        clientName: mcpEvents.clientName,
        userAgent: mcpEvents.userAgent,
        status2xx: sql<number>`cast(count(*) filter (where ${mcpEvents.status} >= 200 and ${mcpEvents.status} < 300) as int)`,
        status401: sql<number>`cast(count(*) filter (where ${mcpEvents.status} = 401) as int)`,
        otherErrors: sql<number>`cast(count(*) filter (where ${mcpEvents.status} < 200 or (${mcpEvents.status} >= 300 and ${mcpEvents.status} <> 401)) as int)`,
      })
      .from(mcpEvents)
      .where(inWindow())
      .groupBy(mcpEvents.clientName, mcpEvents.userAgent)
      .orderBy(
        desc(sql`count(*)`),
        sql`${mcpEvents.clientName} asc nulls last`,
        sql`${mcpEvents.userAgent} asc nulls last`,
      ),
    db
      .select({
        createdAt: mcpEvents.createdAt,
        toolName: mcpEvents.toolName,
        userId: mcpEvents.userId,
        displayName: users.displayName,
        errorMessage: mcpEvents.errorMessage,
      })
      .from(mcpEvents)
      .leftJoin(users, eq(users.id, mcpEvents.userId))
      .where(and(inWindow(), isNotNull(mcpEvents.toolName), realFailure()))
      .orderBy(desc(mcpEvents.createdAt), desc(mcpEvents.id))
      .limit(20),
    db
      .select({
        total: sql<number>`cast(count(*) as int)`,
        explicit: sql<number>`cast(count(*) filter (where ${mcpFeedback.source} = 'explicit') as int)`,
        observedFriction: sql<number>`cast(count(*) filter (where ${mcpFeedback.source} = 'observed_friction') as int)`,
        uniqueUsers: sql<number>`cast(count(distinct ${mcpFeedback.userId}) as int)`,
      })
      .from(mcpFeedback)
      .where(feedbackWindow()),
    db
      .select({
        kind: mcpFeedback.kind,
        count: sql<number>`cast(count(*) as int)`,
      })
      .from(mcpFeedback)
      .where(feedbackWindow())
      .groupBy(mcpFeedback.kind),
    db
      .select({
        id: mcpFeedback.id,
        createdAt: mcpFeedback.createdAt,
        endpoint: mcpFeedback.endpoint,
        kind: mcpFeedback.kind,
        source: mcpFeedback.source,
        severity: mcpFeedback.severity,
        summary: mcpFeedback.summary,
        details: mcpFeedback.details,
        userQuote: mcpFeedback.userQuote,
        toolName: mcpFeedback.toolName,
        lessonId: mcpFeedback.lessonId,
        courseId: mcpFeedback.courseId,
        clientName: mcpFeedback.clientName,
        userId: mcpFeedback.userId,
        displayName: users.displayName,
        email: users.email,
        authType: sql<'google' | 'guest' | null>`case
            when ${users.id} is null then null
            when ${users.googleSubject} is null then 'guest'
            else 'google'
          end`,
      })
      .from(mcpFeedback)
      .leftJoin(users, eq(users.id, mcpFeedback.userId))
      .where(feedbackWindow())
      .orderBy(desc(mcpFeedback.createdAt), desc(mcpFeedback.id))
      .limit(50),
  ]);
  const summary = totals[0];
  return context.json({
    window: { since: since.toISOString(), until: until.toISOString() },
    summary: {
      totalEvents: count(summary?.totalEvents),
      authenticatedEvents: count(summary?.authenticatedEvents),
      publicEvents: count(summary?.publicEvents),
      toolCalls: count(summary?.toolCalls),
      initializes: count(summary?.initializes),
      uniqueUsers: count(summary?.uniqueUsers),
      uniqueGrants: count(summary?.uniqueGrants),
      newUsers: count(createdUsers[0]?.count),
      newGrants: count(createdGrants[0]?.count),
      newOAuthClients: count(createdClients[0]?.count),
      errors: count(summary?.errors),
      unauthorized401s: count(summary?.unauthorized401s),
      protocolNoise: count(summary?.protocolNoise),
      realErrors: count(summary?.realErrors),
    },
    toolErrors: toolErrorRows.flatMap((row) =>
      row.toolName
        ? [
            {
              createdAt: iso(row.createdAt),
              toolName: row.toolName,
              userId: row.userId,
              displayName: row.displayName,
              errorMessage: row.errorMessage,
            },
          ]
        : [],
    ),
    users: userRows.map((row) => ({
      userId: row.userId,
      displayName: row.displayName,
      email: row.email,
      authType: row.authType,
      totalCalls: count(row.totalCalls),
      toolCalls: count(row.toolCalls),
      toolsUsed: strings(row.toolsUsed),
      clients: strings(row.clients),
      firstSeen: iso(row.firstSeen),
      lastSeen: iso(row.lastSeen),
    })),
    tools: toolRows.flatMap((row) =>
      row.toolName
        ? [
            {
              toolName: row.toolName,
              endpoint: row.endpoint,
              calls: count(row.calls),
              uniqueUsers: count(row.uniqueUsers),
              errors: count(row.errors),
            },
          ]
        : [],
    ),
    clients: clientRows.map((row) => ({
      clientName: row.clientName,
      userAgent: row.userAgent,
      status2xx: count(row.status2xx),
      status401: count(row.status401),
      otherErrors: count(row.otherErrors),
    })),
    feedback: {
      total: count(feedbackTotals[0]?.total),
      explicit: count(feedbackTotals[0]?.explicit),
      observedFriction: count(feedbackTotals[0]?.observedFriction),
      uniqueUsers: count(feedbackTotals[0]?.uniqueUsers),
      byKind: feedbackByKind(feedbackKindRows),
      items: feedbackItems.map((row) => ({
        id: row.id,
        createdAt: iso(row.createdAt),
        endpoint: row.endpoint,
        kind: row.kind,
        source: row.source,
        severity: row.severity,
        summary: row.summary,
        details: row.details,
        userQuote: row.userQuote,
        toolName: row.toolName,
        lessonId: row.lessonId,
        courseId: row.courseId,
        clientName: row.clientName,
        userId: row.userId,
        displayName: row.displayName,
        email: row.email,
        authType: row.authType,
      })),
    },
  });
}

function feedbackByKind(rows: { kind: string; count: unknown }[]) {
  const byKind = Object.fromEntries(feedbackKinds.map((kind) => [kind, 0])) as Record<
    (typeof feedbackKinds)[number],
    number
  >;
  for (const row of rows) {
    if ((feedbackKinds as readonly string[]).includes(row.kind)) {
      byKind[row.kind as (typeof feedbackKinds)[number]] = count(row.count);
    }
  }
  return byKind;
}

function statsWindow(
  sinceValue: string | undefined,
  untilValue: string | undefined,
  hoursValue: string | undefined,
) {
  const hours = parseHours(hoursValue);
  if (hoursValue !== undefined && hours === null) {
    return { error: `hours must be a whole number from 1 to ${maxHours}.` };
  }
  const span = (hours ?? defaultHours) * hourMs;
  if (sinceValue === undefined && untilValue === undefined) {
    const until = new Date();
    return { since: new Date(until.getTime() - span), until };
  }
  const since = parseBound(sinceValue);
  const until = parseBound(untilValue);
  if (sinceValue !== undefined && since === null) {
    return { error: 'since must be an ISO-8601 timestamp.' };
  }
  if (untilValue !== undefined && until === null) {
    return { error: 'until must be an ISO-8601 timestamp.' };
  }
  const end = until ?? new Date();
  const start = since ?? new Date(end.getTime() - span);
  if (start.getTime() > end.getTime()) return { error: 'since must be before until.' };
  return { since: start, until: end };
}

function parseHours(value: string | undefined): number | null | undefined {
  if (value === undefined) return undefined;
  if (!/^[1-9]\d*$/.test(value)) return null;
  const hours = Number(value);
  if (!Number.isSafeInteger(hours) || hours > maxHours) return null;
  return hours;
}

function parseBound(value: string | undefined): Date | null | undefined {
  if (value === undefined) return undefined;
  const datetime = z.iso.datetime({ offset: true }).safeParse(value);
  if (datetime.success) return new Date(datetime.data);
  const date = z.iso.date().safeParse(value);
  if (date.success) return new Date(`${date.data}T00:00:00.000Z`);
  return null;
}

function bearerToken(header: string | undefined) {
  if (!header || header.length > 4096) return undefined;
  return /^Bearer (\S+)$/i.exec(header)?.[1];
}

function tokenMatches(provided: string, expected: string) {
  const left = createHash('sha256').update(provided).digest();
  const right = createHash('sha256').update(expected).digest();
  return timingSafeEqual(left, right);
}

function count(value: unknown) {
  const parsed = typeof value === 'number' ? value : Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function strings(value: unknown) {
  const list = Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
  return [...new Set(list)].sort((left, right) => left.localeCompare(right));
}

function iso(value: unknown) {
  const date = value instanceof Date ? value : new Date(String(value));
  return date.toISOString();
}
