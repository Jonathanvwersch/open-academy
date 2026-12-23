import { index, integer, jsonb, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { users } from './account-schema.js';
export const sessionKindEnum = pgEnum('session_kind', ['weekday', 'saturday', 'sunday', 'custom']);
export const sessionStatusEnum = pgEnum('session_status', [
  'planned',
  'active',
  'completed',
  'abandoned',
]);
export const studySessions = pgTable(
  'study_sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    channel: text('channel', { enum: ['mcp', 'web'] }),
    kind: sessionKindEnum('kind').notNull().default('weekday'),
    plannedMinutes: integer('planned_minutes').notNull(),
    startedAt: timestamp('started_at', { withTimezone: true, mode: 'date' }),
    endedAt: timestamp('ended_at', { withTimezone: true, mode: 'date' }),
    status: sessionStatusEnum('status').notNull().default('planned'),
    plan: jsonb('plan').notNull().default({}),
    activeSeconds: integer('active_seconds').notNull().default(0),
  },
  (table) => [index('study_sessions_user_status_idx').on(table.userId, table.status)],
);
