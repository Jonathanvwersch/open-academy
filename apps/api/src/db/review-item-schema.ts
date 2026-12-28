import { pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { diagnosticRuns, reviewCards } from './schema.js';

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
