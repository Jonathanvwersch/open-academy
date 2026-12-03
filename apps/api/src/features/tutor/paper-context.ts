import type { ContentIndex, EngineTutorPaper } from '@open-academy/engine';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { paperProgress } from '../../db/schema.js';
import { readPaperPages } from '../papers/service.js';

export function loadTutorPaper(
  db: Database,
  userId: string,
  content: () => Promise<ContentIndex>,
): EngineTutorPaper {
  return async (paperId, pageNumber) => {
    const [progress] = await db
      .select()
      .from(paperProgress)
      .where(and(eq(paperProgress.paperId, paperId), eq(paperProgress.userId, userId)))
      .limit(1);
    const paper = (await content()).papersById.get(paperId);
    const pages = paper ? await readPaperPages(db, paper, pageNumber) : [];
    return {
      notes: progress?.notes ?? {},
      summary: progress?.summary,
      feedback: progress?.summaryJudgement,
      pages,
    };
  };
}
