import { and, eq, inArray, max, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '../../db/client.js';
import { courseDrafts, courseReleases } from '../../db/schema.js';
import { type privateLesson, seriesId } from './schemas.js';

export const draftFilters = z.strictObject({
  seriesId: seriesId
    .optional()
    .describe('Lowercase private series ID for lessons in position order.'),
  kind: z
    .enum(['lesson', 'course'])
    .optional()
    .describe('Return only private lessons or only course drafts.'),
  query: z
    .string()
    .trim()
    .min(1)
    .max(160)
    .optional()
    .describe('Case-insensitive text in a title, objective or series ID.'),
  limit: z.int().positive().max(100).optional().describe('Page size up to 100. Defaults to 40.'),
  offset: z
    .int()
    .nonnegative()
    .optional()
    .describe('Zero-based nextOffset from the previous page. Defaults to zero.'),
});

export const pageFields = {
  total: z.int().nonnegative(),
  hasMore: z.boolean(),
  nextOffset: z.int().nullable(),
  series: z.array(z.object({ id: z.string(), title: z.string(), count: z.int() })).optional(),
};

export function listDrafts(db: Database, userId: string, series?: string) {
  return db
    .select({
      id: courseDrafts.id,
      title: courseDrafts.title,
      kind: courseDrafts.kind,
      revision: courseDrafts.revision,
      createdAt: courseDrafts.createdAt,
      dueAt: courseDrafts.dueAt,
      objective: sql<string | null>`${courseDrafts.document}->>'objective'`,
      series: sql<
        z.infer<typeof privateLesson>['series'] | null
      >`${courseDrafts.document}->'series'`,
      publishedVersion: max(courseReleases.version),
    })
    .from(courseDrafts)
    .leftJoin(courseReleases, eq(courseReleases.draftId, courseDrafts.id))
    .where(
      and(
        eq(courseDrafts.userId, userId),
        series
          ? and(
              eq(courseDrafts.kind, 'lesson'),
              sql`${courseDrafts.document}->'series'->>'id' = ${series}`,
            )
          : inArray(courseDrafts.kind, ['lesson', 'course']),
      ),
    )
    .groupBy(courseDrafts.id)
    .orderBy(
      series ? sql`(${courseDrafts.document}->'series'->>'position')::bigint` : courseDrafts.title,
      courseDrafts.id,
    );
}

export function draftPage(
  rows: Awaited<ReturnType<typeof listDrafts>>,
  filters: z.infer<typeof draftFilters>,
) {
  const { kind, seriesId, limit = 40, offset = 0 } = filters;
  const query = filters.query?.toLowerCase();
  const matches = rows.filter(
    (row) =>
      (!kind || row.kind === kind) &&
      (!query ||
        [row.title, row.objective, row.series?.id, row.series?.title].some((text) =>
          text?.toLowerCase().includes(query),
        )),
  );
  const end = offset + limit;
  const hasMore = end < matches.length;
  const groups = new Map<string, { id: string; title: string; count: number }>();
  const summarize = !kind && !seriesId && !query;
  if (summarize) {
    for (const { series } of matches) {
      if (!series) continue;
      const { id, title } = series;
      const group = groups.get(id) ?? { id, title, count: 0 };
      group.count++;
      groups.set(id, group);
    }
  }
  return {
    data: matches.slice(offset, end),
    metadata: {
      total: matches.length,
      hasMore,
      nextOffset: hasMore ? end : null,
      ...(summarize ? { series: [...groups.values()] } : {}),
    },
  };
}
