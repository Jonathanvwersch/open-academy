import { and, asc, desc, eq, type SQL, sql } from 'drizzle-orm';
import type { Context, Hono } from 'hono';
import { z } from 'zod';
import type { Database } from '../../db/client.js';
import { mcpEvents, users } from '../../db/schema.js';
import type { ApiEnv } from '../../http/context.js';
import type { McpNoise } from '../mcp-noise.js';
import { iso, statsDenied, statsWindow } from './access.js';

const endpoints = ['public', 'study'] as const;
const maxLimit = 500;

export function registerAdminEvents(app: Hono<ApiEnv>, db: Database, noise: McpNoise) {
  app.get('/api/admin/stats/events', (context) => adminEvents(context, db, noise));
}

async function adminEvents(context: Context<ApiEnv>, db: Database, noise: McpNoise) {
  const denied = statsDenied(context);
  if (denied) return denied;
  const query = context.req.query();
  const cursor = readCursor(query.cursor);
  if (cursor === null) return context.json({ error: 'Invalid event cursor.' }, 400);
  const pinned = cursor?.window;
  if (
    pinned &&
    Object.entries(pinned).some(([key, value]) => query[key] !== undefined && query[key] !== value)
  ) {
    return context.json({ error: 'Use the same time bounds and order as the first page.' }, 400);
  }
  const {
    before,
    after,
    since: lower,
    until: upper,
    hours,
    order = 'desc',
  } = { ...query, ...pinned };
  if (
    (before !== undefined && upper !== undefined) ||
    (after !== undefined && lower !== undefined)
  ) {
    return context.json({ error: 'Use only one lower and one upper time bound.' }, 400);
  }
  for (const bound of [before, after]) {
    if (bound !== undefined && !timestamp.safeParse(bound).success)
      return context.json({ error: 'Use an ISO timestamp for before or after.' }, 400);
  }
  const window = statsWindow(lower ?? after, upper ?? before, hours);
  if ('error' in window) return context.json({ error: window.error }, 400);
  const filters = eventFilters(context);
  if ('error' in filters) return context.json({ error: filters.error }, 400);
  const since = preciseIso(window.since, lower ?? after ?? upper ?? before);
  const until = preciseIso(window.until, upper ?? before);
  if (micros(since) > micros(until))
    return context.json({ error: 'The lower bound must precede the upper bound.' }, 400);
  const conditions: SQL[] = [
    sql`${mcpEvents.createdAt} ${after ? sql`>` : sql`>=`} ${since}::timestamptz`,
    sql`${mcpEvents.createdAt} ${before ? sql`<` : sql`<=`} ${until}::timestamptz`,
  ];
  if (cursor) {
    const comparison = order === 'asc' ? sql`>` : sql`<`;
    conditions.push(
      sql`(${mcpEvents.createdAt}, ${mcpEvents.id}) ${comparison} (${cursor.at}::timestamptz, ${cursor.id}::uuid)`,
    );
  }
  if (filters.userId) conditions.push(eq(mcpEvents.userId, filters.userId));
  if (filters.toolName) conditions.push(eq(mcpEvents.toolName, filters.toolName));
  if (filters.endpoint) conditions.push(eq(mcpEvents.endpoint, filters.endpoint));
  if (!filters.includeNoise) {
    conditions.push(
      sql`not (${mcpEvents.status} in (401, 405, 499) or (${mcpEvents.status} = 403 and ${mcpEvents.method} = 'OPTIONS'))`,
    );
  }
  const direction = order === 'asc' ? asc : desc;
  const rows = await db
    .select({
      id: mcpEvents.id,
      createdAt: mcpEvents.createdAt,
      // Preserve Postgres microseconds across page boundaries.
      cursorTime: sql<string>`to_char(${mcpEvents.createdAt} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
      endpoint: mcpEvents.endpoint,
      method: mcpEvents.method,
      rpcMethod: mcpEvents.rpcMethod,
      toolName: mcpEvents.toolName,
      status: mcpEvents.status,
      isError: mcpEvents.isError,
      durationMs: mcpEvents.durationMs,
      errorMessage: mcpEvents.errorMessage,
      clientName: mcpEvents.clientName,
      userAgent: mcpEvents.userAgent,
      userId: mcpEvents.userId,
      displayName: users.displayName,
      email: users.email,
      authType: sql<'google' | 'guest' | null>`case
          when ${users.id} is null then null
          when ${users.googleSubject} is null then 'guest'
          else 'google'
        end`,
      requestParams: mcpEvents.requestParams,
      responseBody: mcpEvents.responseBody,
    })
    .from(mcpEvents)
    .leftJoin(users, eq(users.id, mcpEvents.userId))
    .where(and(...conditions))
    .orderBy(direction(mcpEvents.createdAt), direction(mcpEvents.id))
    .limit(filters.limit + 1);
  const last = rows.length > filters.limit ? rows[filters.limit - 1] : undefined;
  const events = rows.slice(0, filters.limit).map((row) => ({
    id: row.id,
    createdAt: iso(row.createdAt),
    endpoint: row.endpoint,
    method: row.method,
    rpcMethod: row.rpcMethod,
    toolName: row.toolName,
    status: row.status,
    isError: row.isError,
    durationMs: row.durationMs,
    errorMessage: row.errorMessage,
    clientName: row.clientName,
    userAgent: row.userAgent,
    userId: row.userId,
    displayName: row.displayName,
    email: row.email,
    authType: row.authType,
    requestParams: row.requestParams ?? null,
    responseBody: row.responseBody ?? null,
  }));
  const bounds = {
    ...(after ? { after } : { since: lower ?? since }),
    ...(before ? { before } : { until: upper ?? until }),
    hours: hours ?? '24',
    order,
  };
  return context.json({
    window: { since, until },
    count: events.length,
    // Instance counts cover the time window only. No actor or payload is retained.
    ...(filters.includeNoise
      ? { approximatePerInstance: noise.snapshot(window.since, window.until) }
      : {}),
    ...(last
      ? {
          nextCursor: Buffer.from(
            JSON.stringify({ at: last.cursorTime, id: last.id, window: bounds }),
          ).toString('base64url'),
        }
      : {}),
    events,
  });
}

function eventFilters(context: Context<ApiEnv>) {
  const userId = context.req.query('userId');
  const toolName = context.req.query('toolName');
  const endpoint = context.req.query('endpoint');
  const includeNoise = context.req.query('includeNoise');
  const limitValue = context.req.query('limit');
  const order = context.req.query('order');
  if (userId !== undefined && !z.string().uuid().safeParse(userId).success) {
    return { error: 'userId must be a UUID.' };
  }
  if (toolName !== undefined && (toolName.trim().length === 0 || toolName.length > 160)) {
    return { error: 'toolName must be 1 to 160 characters.' };
  }
  if (endpoint !== undefined && !isEndpoint(endpoint)) {
    return { error: "endpoint must be 'public' or 'study'." };
  }
  if (includeNoise !== undefined && includeNoise !== 'true' && includeNoise !== 'false') {
    return { error: "includeNoise must be 'true' or 'false'." };
  }
  const limit = parseLimit(limitValue);
  if (limitValue !== undefined && limit === null) {
    return { error: 'limit must be a whole number from 1 to 500.' };
  }
  if (order !== undefined && order !== 'asc' && order !== 'desc') {
    return { error: "order must be 'asc' or 'desc'." };
  }
  return {
    userId,
    toolName,
    endpoint,
    includeNoise: includeNoise === 'true',
    limit: limit ?? 100,
  };
}

function isEndpoint(value: string): value is (typeof endpoints)[number] {
  return (endpoints as readonly string[]).includes(value);
}

function parseLimit(value: string | undefined) {
  if (value === undefined) return undefined;
  if (!/^[1-9]\d*$/.test(value)) return null;
  const limit = Number(value);
  if (!Number.isSafeInteger(limit) || limit > maxLimit) return null;
  return limit;
}

const timestamp = z.iso.datetime({ offset: true }).refine((value) => !value.startsWith('0000-'));
const bound = z.union([timestamp, z.iso.date()]);
const position = z.iso.datetime({ precision: 6 }).refine((value) => !value.startsWith('0000-'));
const continuation = z.strictObject({
  at: position,
  id: z.uuid(),
  window: z
    .strictObject({
      since: bound.optional(),
      after: timestamp.optional(),
      until: bound.optional(),
      before: timestamp.optional(),
      hours: z.string(),
      order: z.enum(['asc', 'desc']),
    })
    .refine((w) => (w.since || w.after) && (w.until || w.before)),
});

function readCursor(value: string | undefined) {
  if (value === undefined) return;
  // Accept position-only cursors issued before windows were pinned.
  if (value.includes('~')) {
    const legacy = z.tuple([position, z.uuid()]).safeParse(value.split('~'));
    return legacy.success ? { at: legacy.data[0], id: legacy.data[1], window: undefined } : null;
  }
  if (!/^[a-zA-Z0-9_-]{1,1024}$/.test(value)) return null;
  try {
    return continuation.parse(JSON.parse(Buffer.from(value, 'base64url').toString()));
  } catch {
    return null;
  }
}

// statsWindow supplies validated UTC milliseconds. Retain the remaining Postgres digits.
function preciseIso(date: Date, source?: string) {
  const extra = source?.match(/\.\d{3}(\d{1,3})/)?.[1] ?? '';
  return date.toISOString().replace('Z', `${extra}Z`);
}

function micros(value: string) {
  return value.slice(0, -1).padEnd(26, '0');
}
