import { and, asc, desc, eq, gte, lte, type SQL, sql } from 'drizzle-orm';
import type { Context, Hono } from 'hono';
import { z } from 'zod';
import type { Database } from '../../db/client.js';
import { mcpEvents, users } from '../../db/schema.js';
import type { ApiEnv } from '../../http/context.js';
import { iso, statsDenied, statsWindow } from './access.js';

const endpoints = ['public', 'study'] as const;
const maxLimit = 500;

export function registerAdminEvents(app: Hono<ApiEnv>, db: Database) {
  app.get('/api/admin/stats/events', (context) => adminEvents(context, db));
}

async function adminEvents(context: Context<ApiEnv>, db: Database) {
  const denied = statsDenied(context);
  if (denied) return denied;
  const window = statsWindow(
    context.req.query('since'),
    context.req.query('until'),
    context.req.query('hours'),
  );
  if ('error' in window) return context.json({ error: window.error }, 400);
  const filters = eventFilters(context);
  if ('error' in filters) return context.json({ error: filters.error }, 400);
  const { since, until } = window;
  const conditions: SQL[] = [gte(mcpEvents.createdAt, since), lte(mcpEvents.createdAt, until)];
  if (filters.userId) conditions.push(eq(mcpEvents.userId, filters.userId));
  if (filters.toolName) conditions.push(eq(mcpEvents.toolName, filters.toolName));
  if (filters.endpoint) conditions.push(eq(mcpEvents.endpoint, filters.endpoint));
  if (!filters.includeNoise) {
    conditions.push(
      sql`not (${mcpEvents.status} in (401, 405, 499) or (${mcpEvents.status} = 403 and ${mcpEvents.method} = 'OPTIONS'))`,
    );
  }
  const direction = filters.order === 'asc' ? asc : desc;
  const rows = await db
    .select({
      id: mcpEvents.id,
      createdAt: mcpEvents.createdAt,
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
    .limit(filters.limit);
  const events = rows.map((row) => ({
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
  return context.json({
    window: { since: since.toISOString(), until: until.toISOString() },
    count: events.length,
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
    order: order === 'asc' ? ('asc' as const) : ('desc' as const),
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
