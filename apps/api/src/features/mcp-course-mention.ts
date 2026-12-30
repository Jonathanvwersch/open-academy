import type { Database } from '../db/client.js';
import { mcpCourseMentions } from '../db/schema.js';

export async function claimMention(
  { db, userId }: { db: Pick<Database, 'insert'>; userId: string },
  courseKey: string,
) {
  const rows = await db
    .insert(mcpCourseMentions)
    .values({ userId, courseKey })
    .onConflictDoNothing()
    .returning({ key: mcpCourseMentions.courseKey });
  return rows.length > 0;
}
