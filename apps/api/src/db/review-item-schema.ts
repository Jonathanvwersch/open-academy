import {
  boolean,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { diagnosticRuns, reviewCards, users } from './schema.js';

export const userDecks = pgTable(
  'user_decks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    catalogId: text('catalog_id'),
    customKey: text('custom_key'),
    authoringOnly: boolean('authoring_only').notNull().default(false),
    title: text('title').notNull(),
    startLevel: text('start_level'),
    currentLevel: text('current_level'),
    situation: text('situation'),
    unlocked: integer('unlocked').notNull().default(0),
  },
  (t) => [
    uniqueIndex('user_decks_catalog').on(t.userId, t.catalogId),
    uniqueIndex('user_decks_custom').on(t.userId, t.customKey),
  ],
);

export const reviewItems = pgTable(
  'review_items',
  {
    cardId: uuid('card_id')
      .primaryKey()
      .references(() => reviewCards.id, { onDelete: 'cascade' }),
    sessionId: uuid('session_id').notNull(),
    prompt: text('prompt').notNull(),
    answer: text('answer').notNull(),
    explanation: text('explanation'),
    topic: text('topic'),
    diagnosticId: uuid('diagnostic_id').references(() => diagnosticRuns.id, {
      onDelete: 'set null',
    }),
    skillId: text('skill_id'),
    deckId: uuid('deck_id').references(() => userDecks.id, { onDelete: 'set null' }),
    catalogCardId: text('catalog_card_id'),
    level: text('level'),
    situation: text('situation'),
    cardType: text('card_type'),
    source: text('source', { enum: ['catalog', 'custom'] }),
    mastered: boolean('mastered'),
    lemma: text('lemma'),
    target: text('target'),
    sentence: text('sentence'),
    sentenceTranslation: text('sentence_translation'),
    acceptedAnswers: text('accepted_answers').array(),
    hint: text('hint'),
    reading: text('reading'),
    grammarTags: text('grammar_tags').array(),
  },
  (t) => [uniqueIndex('review_items_catalog_card').on(t.deckId, t.catalogCardId)],
);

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
