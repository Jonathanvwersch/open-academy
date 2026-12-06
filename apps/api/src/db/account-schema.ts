import { jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  googleSubject: text('google_subject').unique(),
  displayName: text('display_name').notNull(),
  email: text('email'),
  timezone: text('timezone').notNull().default('Europe/London'),
  startDate: text('start_date').notNull().default(''),
  prefs: jsonb('prefs').notNull().default({}),
  activeCourseId: text('active_course_id'),
  studySetInitializedAt: timestamp('study_set_initialized_at', {
    withTimezone: true,
    mode: 'date',
  }),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
});

export const authSessions = pgTable('auth_sessions', {
  tokenHash: text('token_hash').primaryKey(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true, mode: 'date' }),
});

export const googleLoginChallenges = pgTable('google_login_challenges', {
  nonce: text('nonce').primaryKey(),
  expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
});
