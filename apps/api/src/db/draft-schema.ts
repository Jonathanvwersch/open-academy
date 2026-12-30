import {
  boolean,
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

export const courseExtensionDraftKind = 'extension';

export const courseDrafts = pgTable(
  'course_drafts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    title: text('title').notNull(),
    document: jsonb('document').notNull(),
    revision: integer('revision').notNull().default(1),
    attempts: integer('attempts').notNull().default(0),
    studyStart: jsonb('study_start').$type<{
      id?: string;
      title?: string;
      position?: number;
      authoringOnly?: boolean;
    }>(),
    passHadLapse: boolean('pass_had_lapse').notNull().default(false),
    dueAt: timestamp('due_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (table) => [index('course_drafts_owner').on(table.userId)],
);

export const courseReleases = pgTable(
  'course_releases',
  {
    draftId: uuid('draft_id')
      .notNull()
      .references(() => courseDrafts.id, { onDelete: 'cascade' }),
    version: integer('version').notNull(),
    title: text('title').notNull(),
    files: jsonb('files').$type<Record<string, string>>().notNull(),
    catalogRequested: boolean('catalog_requested').notNull().default(false),
  },
  (table) => [primaryKey({ columns: [table.draftId, table.version] })],
);
