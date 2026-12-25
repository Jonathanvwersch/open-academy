import {
  type ContentIndex,
  mergePublishedContent,
  parseCourses,
  scopePublishedContent,
} from '@open-academy/engine/node';
import { enrollForStudy } from '@open-academy/engine/store';
import { and, eq, or } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '../../db/client.js';
import { drizzleLearnerStore } from '../../db/learner-store.js';
import { courseReleases } from '../../db/schema.js';
import { DraftError } from './library.js';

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
) {
  const { index } = await loadPublishedRelease(db, ref);
  if (!index.courses.some((course) => course.id === courseId))
    throw new DraftError('Choose a course from this published version.');
  const enrolledId = releasePrefix(ref) + courseId;
  const selection = await enrollForStudy(
    drizzleLearnerStore(db),
    userId,
    enrolledId,
    now,
    makeActive,
    scopePublishedContent(index, releasePrefix(ref)),
  );
  return { ...selection, courseId: enrolledId, path: `/courses/${enrolledId}` };
}
