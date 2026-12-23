import type { LessonQuizEvidence } from '@open-academy/engine/store';
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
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
  (table) => [
    index('study_sessions_user_status_idx').on(table.userId, table.status),
    index('study_sessions_started_at_idx').on(table.startedAt),
  ],
);
export const activityKindEnum = pgEnum('activity_kind', [
  'review',
  'learn',
  'practice',
  'remediate',
  'quick_check',
  'transfer',
  'lab',
  'reflect',
  'teachback',
  'diagnostic',
  'mixed_quiz',
  'paper',
  'multistep',
]);
export const activityStatusEnum = pgEnum('activity_status', [
  'planned',
  'in_progress',
  'completed',
  'skipped',
]);
export const attemptModeEnum = pgEnum('attempt_mode', [
  'practice',
  'assessment',
  'diagnostic',
  'review',
]);
export const lessonRunStatusEnum = pgEnum('lesson_run_status', [
  'in_progress',
  'needs_retry',
  'quiz',
  'completed',
]);
export const sessionActivities = pgTable(
  'session_activities',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => studySessions.id, { onDelete: 'cascade' }),
    idx: integer('idx').notNull(),
    kind: activityKindEnum('kind').notNull(),
    conceptId: text('concept_id'),
    projectId: text('project_id'),
    exerciseIds: jsonb('exercise_ids').$type<string[]>().notNull().default([]),
    plannedMinutes: integer('planned_minutes').notNull(),
    status: activityStatusEnum('status').notNull().default('planned'),
    progress: jsonb('progress').notNull().default({}),
    reason: jsonb('reason').notNull().default({}),
    startedAt: timestamp('started_at', { withTimezone: true, mode: 'date' }),
    completedAt: timestamp('completed_at', { withTimezone: true, mode: 'date' }),
  },
  (table) => [
    uniqueIndex('session_activities_session_idx_unique').on(table.sessionId, table.idx),
    index('session_activities_session_status_idx').on(table.sessionId, table.status),
    index('session_activities_completed_at_idx')
      .on(table.completedAt)
      .where(sql`${table.status} = 'completed'`),
  ],
);

export const attempts = pgTable(
  'attempts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    sessionId: uuid('session_id').references(() => studySessions.id, { onDelete: 'set null' }),
    activityId: uuid('activity_id').references(() => sessionActivities.id, {
      onDelete: 'set null',
    }),
    exerciseId: text('exercise_id').notNull(),
    exerciseVersion: text('exercise_version').notNull(),
    conceptId: text('concept_id').notNull(),
    dimension: text('dimension').notNull(),
    mode: attemptModeEnum('mode').notNull(),
    answer: jsonb('answer').notNull(),
    correct: real('correct').notNull(),
    credit: real('credit').notNull(),
    hintsUsed: integer('hints_used').notNull().default(0),
    attemptNo: integer('attempt_no').notNull().default(1),
    gradedBy: text('graded_by').notNull(),
    feedback: jsonb('feedback').notNull().default({}),
    mistakeCategory: text('mistake_category'),
    durationMs: integer('duration_ms'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [
    index('attempts_user_concept_created_idx').on(table.userId, table.conceptId, table.createdAt),
    index('attempts_user_exercise_created_idx').on(table.userId, table.exerciseId, table.createdAt),
    index('attempts_activity_exercise_idx').on(table.activityId, table.exerciseId, table.attemptNo),
  ],
);

export const lessonRuns = pgTable(
  'lesson_runs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    conceptId: text('concept_id').notNull(),
    status: lessonRunStatusEnum('status').notNull().default('in_progress'),
    startedAt: timestamp('started_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    completedAt: timestamp('completed_at', { withTimezone: true, mode: 'date' }),
    quizPassedAt: timestamp('quiz_passed_at', { withTimezone: true, mode: 'date' }),
    attempt: integer('attempt').notNull().default(1),
    haltedAt: timestamp('halted_at', { withTimezone: true, mode: 'date' }),
    retryAfter: timestamp('retry_after', { withTimezone: true, mode: 'date' }),
    haltedPointIndex: integer('halted_point_index'),
    haltCount: integer('halt_count').notNull().default(0),
  },
  (table) => [
    uniqueIndex('lesson_runs_user_concept_unique').on(table.userId, table.conceptId),
    index('lesson_runs_user_status_idx').on(table.userId, table.status),
  ],
);
export const lessonProblems = pgTable(
  'lesson_problems',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    runId: uuid('run_id')
      .notNull()
      .references(() => lessonRuns.id, { onDelete: 'cascade' }),
    knowledgePointId: text('knowledge_point_id').notNull(),
    round: integer('round').notNull(),
    position: integer('position').notNull(),
    exerciseId: text('exercise_id').notNull(),
    seed: integer('seed'),
    applicationCheck: boolean('application_check').notNull().default(false),
    practiceOnly: boolean('practice_only').notNull().default(false),
    assisted: boolean('assisted').notNull().default(false),
    mcpSubmissionHeld: boolean('mcp_submission_held').notNull().default(false),
    servedAt: timestamp('served_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    answeredAt: timestamp('answered_at', { withTimezone: true, mode: 'date' }),
    correct: real('correct'),
    attemptId: uuid('attempt_id').references(() => attempts.id, { onDelete: 'set null' }),
  },
  (table) => [
    uniqueIndex('lesson_problems_run_point_round_position_unique').on(
      table.runId,
      table.knowledgePointId,
      table.round,
      table.position,
    ),
    index('lesson_problems_run_point_idx').on(table.runId, table.knowledgePointId, table.round),
  ],
);

export const lessonQuizAttempts = pgTable(
  'lesson_quiz_attempts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    runId: uuid('run_id')
      .notNull()
      .references(() => lessonRuns.id, { onDelete: 'cascade' }),
    attemptNo: integer('attempt_no').notNull(),
    startedAt: timestamp('started_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    submittedAt: timestamp('submitted_at', { withTimezone: true, mode: 'date' }),
    score: real('score'),
    passed: boolean('passed'),
  },
  (table) => [
    check(
      'lesson_quiz_attempts_score_range',
      sql`${table.score} IS NULL OR (${table.score} >= 0 AND ${table.score} <= 1)`,
    ),
    uniqueIndex('lesson_quiz_attempts_run_attempt_unique').on(table.runId, table.attemptNo),
  ],
);

export const lessonQuizItems = pgTable(
  'lesson_quiz_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    quizAttemptId: uuid('quiz_attempt_id')
      .notNull()
      .references(() => lessonQuizAttempts.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    knowledgePointId: text('knowledge_point_id').notNull(),
    exerciseId: text('exercise_id').notNull(),
    seed: integer('seed'),
    answer: jsonb('answer'),
    evidence: jsonb('evidence').$type<LessonQuizEvidence>(),
    correct: real('correct'),
    durationMs: integer('duration_ms'),
    attemptId: uuid('attempt_id').references(() => attempts.id, { onDelete: 'set null' }),
    answeredAt: timestamp('answered_at', { withTimezone: true, mode: 'date' }),
  },
  (table) => [
    uniqueIndex('lesson_quiz_items_attempt_position_unique').on(
      table.quizAttemptId,
      table.position,
    ),
  ],
);
