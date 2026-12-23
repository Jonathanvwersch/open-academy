import { and, eq, sql } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import {
  courseEnrollments,
  mcpCourseMentions,
  sessionActivities,
  studySessions,
} from '../db/schema.js';

type Access = { db: Database; userId: string };

function note(origin: string, path: string, subject: string) {
  return {
    webOption: `Briefly mention once that the learner can continue right here in chat or study ${subject} on the web app at ${new URL(path, origin).href}`,
  };
}

export async function lessonOption(
  access: Access,
  origin: string,
  { id, revision }: { id: string; revision: number },
  seriesId?: string,
) {
  const mention = seriesId ? await claim(access, `series/${seriesId}`) : revision === 1;
  return mention ? note(origin, `/courses?item=${id}`, 'this lesson') : {};
}

async function claim({ db, userId }: Access, courseKey: string) {
  const rows = await db
    .insert(mcpCourseMentions)
    .values({ userId, courseKey })
    .onConflictDoNothing()
    .returning({ key: mcpCourseMentions.courseKey });
  return rows.length > 0;
}

export async function publishOption(access: Access, origin: string, id: string, revision: number) {
  return (await claim(access, `draft/${id}`))
    ? note(origin, `/api/course-releases/${id}/${revision}`, 'this course after publishing')
    : {};
}

export async function activityOption(access: Access, origin: string, activityId: string) {
  // The planner records the specific course even when several share a topic.
  const [course] = await access.db
    .select({ id: courseEnrollments.courseId })
    .from(sessionActivities)
    .innerJoin(studySessions, eq(sessionActivities.sessionId, studySessions.id))
    .innerJoin(
      courseEnrollments,
      and(
        eq(courseEnrollments.userId, studySessions.userId),
        eq(
          courseEnrollments.courseId,
          sql`coalesce(${sessionActivities.reason}->>'courseId', ${studySessions.plan}->>'returnCourse')`,
        ),
      ),
    )
    .where(and(eq(studySessions.userId, access.userId), eq(sessionActivities.id, activityId)));
  if (!course) return {};
  // All revisions of a published draft share the author's original introduction.
  const key = course.id.replace(/^published-([0-9a-f-]{36})-\d+--.*$/, 'draft/$1');
  return (await claim(access, key))
    ? note(origin, `/courses/${encodeURIComponent(course.id)}`, 'this course')
    : {};
}
