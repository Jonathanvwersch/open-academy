import { customType, integer, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => 'bytea' });

export const paperFiles = pgTable('paper_files', {
  paperId: text('paper_id').primaryKey(),
  source: text('source'),
  pageCount: integer('page_count'),
  bytes: bytea('bytes').notNull(),
  sha256: text('sha256').notNull(),
  fetchedAt: timestamp('fetched_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
});

export const paperPages = pgTable(
  'paper_pages',
  {
    paperId: text('paper_id').notNull(),
    page: integer('page').notNull(),
    text: text('text').notNull(),
  },
  (table) => [primaryKey({ columns: [table.paperId, table.page] })],
);
