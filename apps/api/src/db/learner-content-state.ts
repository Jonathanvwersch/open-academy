import { sql } from 'drizzle-orm';
import { courseExtensionDraftKind } from './draft-schema.js';
import { courseDrafts, courseEnrollments, users } from './schema.js';

// Include this in learner lookups so the normal course pack needs no extra round trip.
export const publishedCourseIds = sql<string[]>`array(
  select ${courseEnrollments.courseId}
  from ${courseEnrollments}
  where ${courseEnrollments.userId} = ${users.id}
    and ${courseEnrollments.courseId} like 'published-%'
)`;

// Learners without extensions can use the base pack without another database round trip.
export const hasCourseExtensions = sql<boolean>`exists (
  select 1 from ${courseDrafts}
  where ${courseDrafts.userId} = ${users.id} and ${courseDrafts.kind} = ${courseExtensionDraftKind}
)`;
