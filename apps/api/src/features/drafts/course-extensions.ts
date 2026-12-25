import { createHash } from 'node:crypto';
import {
  applyCourseExtension,
  type ContentIndex,
  ContentValidationError,
  type CourseExtension,
  checkAuthoredAnswers,
} from '@open-academy/engine/node';
import { and, asc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { unknownPublicCourseMessage } from '../../content/messages.js';
import type { Database } from '../../db/client.js';
import { courseExtensionDraftKind } from '../../db/draft-schema.js';
import { courseDrafts } from '../../db/schema.js';
import { formatValidationIssues } from './course-issues.js';
import { DraftError } from './library.js';

const kind = courseExtensionDraftKind;
const id = z.string().min(1).max(256);
const topicIds = z
  .array(id)
  .min(1)
  .max(10)
  .describe('New concept IDs in teaching order, prerequisites first.');
const savedExtension = z.strictObject({
  courseId: id.describe(
    'Course ID from get_course_progress. Case and surrounding spaces are ignored.',
  ),
  placements: z
    .array(
      z.union([
        z.strictObject({
          beforeTopicId: id.describe(
            'Insert before this exact existing or earlier added topic ID.',
          ),
          topicIds,
        }),
        z.strictObject({
          afterTopicId: id.describe('Insert after this exact existing or earlier added topic ID.'),
          topicIds,
        }),
        z.strictObject({
          unitNumber: z
            .int()
            .min(1)
            .describe('One-based unit number from get_course_extension_context.'),
          position: z.enum(['start', 'end']).describe('Boundary of the selected unit.'),
          topicIds,
        }),
      ]),
    )
    .min(1)
    .max(10)
    .describe('Ordered topic groups placed relative to a topic or at a numbered unit boundary.'),
  files: z
    .record(z.string().max(200), z.string().max(30000))
    .describe('New YAML sources keyed by relative content path.'),
});

export const courseExtensionInput = savedExtension.extend({
  courseVersion: z
    .string()
    .regex(/^[0-9a-f]{64}$/)
    .describe('Copy from get_course_extension_context. Refresh the plan if stale.'),
});

export function resolveCourse(content: ContentIndex, courseId: string) {
  const trimmed = courseId.trim();
  const normalized = trimmed.toLowerCase();
  return (
    content.coursesById.get(trimmed) ??
    content.coursesById.get(normalized) ??
    content.courses.find((course) => course.id.toLowerCase() === normalized)
  );
}

export function courseExtensionVersion(content: ContentIndex, courseId: string) {
  const course = resolveCourse(content, courseId);
  if (!course) throw new DraftError(unknownPublicCourseMessage);
  const topicVersions = course.units.flatMap(({ concepts }) =>
    concepts.map((id) => [
      content.conceptsById.get(id)?.contentVersion,
      content.lessonsByConcept.get(id)?.contentVersion,
    ]),
  );
  return createHash('sha256')
    .update(JSON.stringify([course.contentVersion, topicVersions]))
    .digest('hex');
}

function listExtensions(db: Pick<Database, 'select'>, userId: string) {
  return db
    .select({ document: courseDrafts.document, revision: courseDrafts.revision })
    .from(courseDrafts)
    .where(and(eq(courseDrafts.userId, userId), eq(courseDrafts.kind, kind)))
    .orderBy(asc(courseDrafts.revision));
}

function replayExtensions(base: ContentIndex, rows: Awaited<ReturnType<typeof listExtensions>>) {
  return rows.reduce((content, { document }) => {
    const extension = savedExtension.parse(document);
    try {
      return applyCourseExtension(content, extension, { validate: false });
    } catch (error) {
      // A shared curriculum revision can remove a course or insertion point.
      // Preserve that extension's data and keep the rest of the library readable.
      if (error instanceof ContentValidationError) return content;
      throw error;
    }
  }, base);
}

export async function learnerCourseExtensions(db: Database, userId: string, base: ContentIndex) {
  return replayExtensions(base, await listExtensions(db, userId));
}

export async function extendCourse(
  db: Database,
  userId: string,
  base: ContentIndex,
  extension: CourseExtension,
  courseVersion: string,
) {
  if (Object.keys(extension.files).length > 40) {
    throw new DraftError('Include at most 40 files per extension.');
  }
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${`course-extensions:${userId}`}, 0))`,
    );
    const rows = await listExtensions(tx, userId);
    const content = replayExtensions(base, rows);
    const resolvedCourse = resolveCourse(content, extension.courseId);
    if (!resolvedCourse) throw new DraftError(unknownPublicCourseMessage);
    if (resolvedCourse.id !== extension.courseId) {
      extension = { ...extension, courseId: resolvedCourse.id };
    }
    const topicIds = extension.placements.flatMap(({ topicIds }) => topicIds);
    const retry = rows.some(({ document }) => {
      const saved = savedExtension.parse(document);
      const files = Object.entries(extension.files);
      return (
        saved.courseId === extension.courseId &&
        JSON.stringify(saved.placements) === JSON.stringify(extension.placements) &&
        files.length === Object.keys(saved.files).length &&
        files.every(([path, source]) => saved.files[path] === source)
      );
    });
    if (retry && topicIds.every((id) => content.lessonsByConcept.has(id))) {
      return { courseId: extension.courseId, topicIds };
    }
    if (courseExtensionVersion(content, extension.courseId) !== courseVersion) {
      throw new DraftError(
        'The course changed since you read it. Read get_course_extension_context again and compare the placement and prerequisites with the agreed plan. Ask the learner to approve any material changes before retrying.',
      );
    }
    if (rows.length >= 100) throw new DraftError('Course extension limit reached.');
    let updated: ContentIndex;
    try {
      updated = applyCourseExtension(content, extension);
    } catch (error) {
      if (error instanceof ContentValidationError) {
        throw new DraftError(
          formatValidationIssues(
            error.issues.map((issue) => `${issue.file} [${issue.id}] ${issue.message}`),
          ),
        );
      }
      throw error;
    }
    const checks = await checkAuthoredAnswers({
      ...updated,
      exercisesById: new Map(
        [...updated.exercisesById].filter(([id]) => !content.exercisesById.has(id)),
      ),
    });
    if (checks.failures.length) {
      throw new DraftError(formatValidationIssues(checks.failures, 8));
    }
    const course = resolveCourse(updated, extension.courseId);
    if (!course) throw new DraftError(unknownPublicCourseMessage);
    await tx.insert(courseDrafts).values({
      userId,
      kind,
      title: course.title,
      document: extension,
      revision: (rows.at(-1)?.revision ?? 0) + 1,
    });
    return { courseId: extension.courseId, topicIds };
  });
}
