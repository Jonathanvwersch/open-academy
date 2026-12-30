import { and, eq, sql } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { courseDrafts } from '../../db/schema.js';
import { DraftError } from './draft-conflicts.js';
import { updatedMarker } from './study-marker.js';

export async function saveDraft(
  writer: Pick<Database, 'insert' | 'update'>,
  userId: string,
  kind: 'lesson' | 'course',
  name: string,
  document: unknown,
  id?: string,
  revision?: number,
  studyStart: typeof courseDrafts.$inferSelect.studyStart = null,
) {
  const fields = { kind, title: name, document };
  const returning = {
    id: courseDrafts.id,
    revision: courseDrafts.revision,
    marker: courseDrafts.studyStart,
  };
  const rows = id
    ? await writer
        .update(courseDrafts)
        .set({
          ...fields,
          revision: (revision ?? 0) + 1,
          // An answer can clear the marker without changing the draft revision.
          ...(kind === 'lesson'
            ? {
                studyStart: sql`case when ${courseDrafts.studyStart} is not null then ${updatedMarker(courseDrafts.studyStart, studyStart ?? {})} end`,
              }
            : { attempts: 0, dueAt: null, studyStart }),
        })
        .where(
          and(
            eq(courseDrafts.id, id),
            eq(courseDrafts.userId, userId),
            eq(courseDrafts.kind, kind),
            eq(courseDrafts.revision, revision ?? 0),
          ),
        )
        .returning(returning)
    : await writer
        .insert(courseDrafts)
        .values({ ...fields, userId, studyStart })
        .returning(returning);
  if (!rows[0]) throw new DraftError('Reopen the draft to get its current revision.');
  const { marker, ...saved } = rows[0];
  return { saved, marker };
}
