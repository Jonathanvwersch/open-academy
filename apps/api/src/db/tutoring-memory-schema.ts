import type {
  MemorySource,
  StudyMemoryFeedback,
  StudyMemoryNote,
  TutoringOverride,
} from '@open-academy/engine/api';
import { sql } from 'drizzle-orm';
import {
  bigserial,
  check,
  index,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './account-schema.js';

import { studySessions } from './study-session-schema.js';

export const tutoringOverrides = pgTable(
  'tutoring_overrides',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    id: uuid('id').notNull(),
    sessionId: uuid('session_id').references(() => studySessions.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    sequence: bigserial('sequence', { mode: 'bigint' }).notNull(),
    preferences: jsonb('preferences').$type<TutoringOverride['preferences']>().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    check(
      'tutoring_override_has_end',
      sql`${table.sessionId} is not null or ${table.expiresAt} is not null`,
    ),
  ],
);

export const tutoringReviewPauses = pgTable(
  'tutoring_review_pauses',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    check(
      'tutoring_review_pause_expires_after_creation',
      sql`${table.expiresAt} > ${table.createdAt}`,
    ),
  ],
);

export const studyMemories = pgTable(
  'study_memories',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    id: uuid('id').notNull(),
    createdVia: text('created_via').$type<MemorySource>().notNull(),
    note: jsonb('note').$type<StudyMemoryNote>().notNull(),
    feedback: text('feedback').$type<StudyMemoryFeedback>(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    index('study_memories_by_learner_recent').on(table.userId, table.updatedAt.desc()),
    check('study_memories_feedback_valid', sql`${table.feedback} in ('helpful', 'unhelpful')`),
  ],
);

export const topicInterests = pgTable(
  'topic_interests',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    topicKey: text('topic_key').notNull(),
    topic: text('topic').notNull(),
    searchedAt: timestamp('searched_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.topicKey] })],
);
