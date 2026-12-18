import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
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
  },
  (table) => [
    index('mcp_events_created_at_idx').on(table.createdAt),
    index('mcp_events_user_idx').on(table.userId),
    check('mcp_events_endpoint_check', sql`${table.endpoint} in ('public', 'study')`),
  ],
);
