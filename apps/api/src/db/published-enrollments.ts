import { sql } from 'drizzle-orm';
import { courseEnrollments, users } from './schema.js';

// Include this in learner lookups so the normal course pack needs no extra round trip.
export const publishedCourseIds = sql<string[]>`array(
  select ${courseEnrollments.courseId}
  from ${courseEnrollments}
  where ${courseEnrollments.userId} = ${users.id}
    and ${courseEnrollments.courseId} like 'published-%'
)`;
