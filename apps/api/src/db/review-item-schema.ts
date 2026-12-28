import { pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { diagnosticRuns, reviewCards, users } from './schema.js';

export const reviewItems = pgTable('review_items', {
  cardId: uuid('card_id')
    .primaryKey()
    .references(() => reviewCards.id, { onDelete: 'cascade' }),
  sessionId: uuid('session_id').notNull(),
  prompt: text('prompt').notNull(),
  answer: text('answer').notNull(),
  explanation: text('explanation'),
  topic: text('topic'),
  diagnosticId: uuid('diagnostic_id').references(() => diagnosticRuns.id, { onDelete: 'set null' }),
  skillId: text('skill_id'),
});

export const reviewItemReceipts = pgTable(
  'review_item_receipts',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    creationId: uuid('creation_id').notNull(),
    digest: text('digest').notNull(),
    dueAt: timestamp('due_at', { withTimezone: true }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.creationId] })],
);
