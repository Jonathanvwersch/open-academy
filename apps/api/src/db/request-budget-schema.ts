import { integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

export const requestBudgets = pgTable('request_budgets', {
  key: text('key').primaryKey(),
  renewAt: timestamp('renew_at', { withTimezone: true }).notNull(),
  count: integer('count').notNull(),
});
