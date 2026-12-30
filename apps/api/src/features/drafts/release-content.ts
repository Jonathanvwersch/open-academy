import {
  type ContentIndex,
  mergePublishedContent,
  parseCourses,
  scopePublishedContent,
} from '@open-academy/engine/node';
import { enrollForStudy } from '@open-academy/engine/store';
import { and, eq, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '../../db/client.js';
import { drizzleLearnerStore } from '../../db/learner-store.js';
import { courseDrafts, courseEnrollments, courseReleases } from '../../db/schema.js';
import { DraftError } from './library.js';
import { firstTopic } from './read-draft.js';
import { updatedMarker } from './study-marker.js';

export const releaseReference = z.object({
  id: z.uuid().describe('Release ID from the shared course link.'),
  version: z.coerce
    .number()
    .int()
    .positive()
    .max(2147483647)
    .describe('Published version from the same link.'),
});

const releaseCoursePrefix = /^published-([0-9a-f-]{36})-([0-9]+)--/;
const releasePrefix = ({ id, version }: z.infer<typeof releaseReference>) =>
  `published-${id}-${version}--`;

export async function learnerReleaseContent(
  db: Database,
  enrolledCourseIds: string[],
  base: ContentIndex,
) {
  const references = new Map<string, z.infer<typeof releaseReference>>();
  for (const courseId of enrolledCourseIds) {
    const match = releaseCoursePrefix.exec(courseId);
    if (!match) continue;
    const ref = releaseReference.safeParse({ id: match[1], version: match[2] });
    if (ref.success) references.set(releasePrefix(ref.data), ref.data);
  }
  if (!references.size) return base;
  const releases = await db
    .select()
    .from(courseReleases)
    .where(
      or(
        ...Array.from(references.values(), ({ id, version }) =>
          and(eq(courseReleases.draftId, id), eq(courseReleases.version, version)),
        ),
      ),
    )
    .orderBy(courseReleases.draftId, courseReleases.version);
  return releases.reduce(
    (content, release) =>
      mergePublishedContent(
        content,
        scopePublishedContent(
          parseCourses(release.files),
          releasePrefix({ id: release.draftId, version: release.version }),
        ),
      ),
    base,
  );
}

async function loadPublishedRelease(db: Database, ref: z.infer<typeof releaseReference>) {
  const [release] = await db
    .select()
    .from(courseReleases)
    .where(and(eq(courseReleases.draftId, ref.id), eq(courseReleases.version, ref.version)));
  if (!release) throw new DraftError('Published course version unavailable.');
  return { release, index: parseCourses(release.files) };
}

export async function publishedCourseOutline(db: Database, ref: z.infer<typeof releaseReference>) {
  const { release, index } = await loadPublishedRelease(db, ref);
  return {
    id: ref.id,
    version: ref.version,
    title: release.title,
    courses: index.courses.map(({ id, title, description, entrySkills, outcomes }) => ({
      id,
      title,
      description,
      entrySkills,
      outcomes,
    })),
  };
}

export async function enrollPublishedCourse(
  db: Database,
  userId: string,
  ref: z.infer<typeof releaseReference>,
  courseId: string,
  now: Date,
  makeActive = true,
  authoringOnly?: boolean,
) {
  const { index } = await loadPublishedRelease(db, ref);
  const course = index.courses.find((course) => course.id === courseId);
  if (!course) throw new DraftError('Choose a course from this published version.');
  const prefix = releasePrefix(ref);
  const enrolledId = prefix + courseId;
  return db.transaction(async (tx) => {
    const selection = await enrollForStudy(
      drizzleLearnerStore(tx),
      userId,
      enrolledId,
      now,
      makeActive,
      scopePublishedContent(index, prefix),
    );
    const topic = firstTopic(index, course);
    const lessonId = topic && prefix + topic;
    const conceptIds = course.units.flatMap((unit) => unit.concepts.map((id) => prefix + id));
    const [saved] = await tx
      .update(courseEnrollments)
      .set({
        studyStart: lessonId
          ? updatedMarker(courseEnrollments.studyStart, {
              lessonId,
              title: course.title,
              conceptIds,
              authoringOnly,
            })
          : null,
      })
      .where(and(eq(courseEnrollments.userId, userId), eq(courseEnrollments.courseId, enrolledId)))
      .returning({
        skip: sql<boolean>`coalesce((${courseEnrollments.studyStart}->>'authoringOnly')::boolean,false)`,
      });
    return {
      ...selection,
      lessonId: saved.skip ? undefined : lessonId,
      courseId: enrolledId,
      path: `/courses/${enrolledId}`,
    };
  });
}

// Scope aliases to actual enrollments, not every sibling course loaded with a release.
export async function resolvePublishedSelection(
  db: Database,
  userId: string,
  enrolled: string[],
  requested: string,
) {
  if (enrolled.includes(requested)) return { courseId: requested };
  const matches = new Set(
    enrolled.filter((id) => id.replace(releaseCoursePrefix, '') === requested),
  );
  const owned = await db
    .select({
      id: courseReleases.draftId,
      version: courseReleases.version,
      // Only course manifests are needed, even for authors with many versions.
      files: sql<Record<string, string>>`(
        select jsonb_object_agg(key, value) from jsonb_each(${courseReleases.files})
        where key = 'curriculum.yaml' or key like 'courses/%.yaml'
      )`.mapWith(courseReleases.files),
    })
    .from(courseReleases)
    .innerJoin(courseDrafts, eq(courseDrafts.id, courseReleases.draftId))
    .where(eq(courseDrafts.userId, userId));
  for (const release of owned) {
    const prefix = releasePrefix(release);
    // Releases were validated on publication. Their lesson files are omitted here.
    for (const course of parseCourses(release.files ?? {}, { validate: false }).courses) {
      const id = prefix + course.id;
      if (id === requested || course.id === requested) matches.add(id);
    }
  }
  if (!matches.has(requested) && matches.size > 1) {
    return {
      status: 400 as const,
      body: {
        error: `Several courses match. Choose a full courseId from ${[...matches].sort().join(', ')}.`,
      },
    };
  }
  const courseId = matches.has(requested) ? requested : [...matches][0];
  if (!courseId) return { status: 404 as const, body: { error: 'Unknown course' } };
  if (enrolled.includes(courseId)) return { courseId };

  // Choosing a preference must not enroll the author without an explicit request.
  const ref = releaseCoursePrefix.exec(courseId);
  if (!ref) return { status: 404 as const, body: { error: 'Unknown course' } };
  return {
    status: 200 as const,
    body: {
      courseId,
      next: 'enroll_published_course',
      arguments: { id: ref[1], version: Number(ref[2]), courseId: courseId.slice(ref[0].length) },
      nextStep: 'Call enroll_published_course to start studying this course.',
    },
  };
}
