import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './account-schema.js';

export const mcpClients = pgTable('mcp_clients', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  redirectUris: text('redirect_uris').array().notNull(),
  registeredAt: timestamp('registered_at', { withTimezone: true }).notNull().defaultNow(),
});

export const mcpCodes = pgTable('mcp_codes', {
  hash: text('hash').primaryKey(),
  clientId: uuid('client_id')
    .notNull()
    .references(() => mcpClients.id, { onDelete: 'cascade' }),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  redirectUri: text('redirect_uri').notNull(),
  resource: text('resource').notNull(),
  challenge: text('challenge').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
});

export const mcpGrants = pgTable(
  'mcp_grants',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    clientId: uuid('client_id')
      .notNull()
      .references(() => mcpClients.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    resource: text('resource').notNull(),
    authorEnabled: boolean('author_enabled').notNull().default(false),
    accessHash: text('access_hash').notNull().unique(),
    refreshHash: text('refresh_hash').notNull().unique(),
    accessUntil: timestamp('access_until', { withTimezone: true }).notNull(),
    refreshUntil: timestamp('refresh_until', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (table) => [index('mcp_grants_user_idx').on(table.userId)],
);

export const mcpEvents = pgTable(
  'mcp_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    endpoint: text('endpoint').notNull(),
    rpcMethod: text('rpc_method'),
    toolName: text('tool_name'),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    grantId: uuid('grant_id').references(() => mcpGrants.id, { onDelete: 'set null' }),
    clientName: text('client_name'),
    userAgent: text('user_agent'),
    status: integer('status').notNull(),
    isError: boolean('is_error').notNull().default(false),
    errorMessage: text('error_message'),
    method: text('method'),
    durationMs: integer('duration_ms'),
    requestParams: jsonb('request_params'),
    responseBody: jsonb('response_body'),
  },
  (table) => [
    index('mcp_events_created_at_idx').on(table.createdAt),
    index('mcp_events_user_idx').on(table.userId),
    check('mcp_events_endpoint_check', sql`${table.endpoint} in ('public', 'study')`),
  ],
);

export const mcpFeedback = pgTable(
  'mcp_feedback',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    endpoint: text('endpoint').notNull(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    grantId: uuid('grant_id').references(() => mcpGrants.id, { onDelete: 'set null' }),
    clientName: text('client_name'),
    kind: text('kind').notNull(),
    source: text('source').notNull(),
    severity: text('severity'),
    summary: text('summary').notNull(),
    details: text('details'),
    userQuote: text('user_quote'),
    toolName: text('tool_name'),
    lessonId: text('lesson_id'),
    courseId: text('course_id'),
    dedupeHash: text('dedupe_hash').notNull(),
  },
  (table) => [
    index('mcp_feedback_created_at_idx').on(table.createdAt),
    index('mcp_feedback_user_idx').on(table.userId),
    check('mcp_feedback_endpoint_check', sql`${table.endpoint} in ('public', 'study')`),
    check(
      'mcp_feedback_kind_check',
      sql`${table.kind} in ('bug', 'friction', 'feature_request', 'confusion', 'content_issue', 'praise', 'other')`,
    ),
    check('mcp_feedback_source_check', sql`${table.source} in ('explicit', 'observed_friction')`),
    check(
      'mcp_feedback_severity_check',
      sql`${table.severity} IS NULL OR ${table.severity} in ('minor', 'major', 'blocking')`,
    ),
  ],
);

export const mcpCourseMentions = pgTable(
  'mcp_course_mentions',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    courseKey: text('course_key').notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.courseKey] })],
);
