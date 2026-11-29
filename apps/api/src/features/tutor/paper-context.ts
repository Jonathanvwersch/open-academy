import type { EngineTutorPaper } from '@open-academy/engine';
import { and, asc, eq, sql } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { paperFiles, paperPages, paperProgress } from '../../db/schema.js';
import { extractPaperPages } from '../papers/service.js';

export function loadTutorPaper(db: Database, userId: string): EngineTutorPaper {
  return async (paperId, pageNumber) => {
    const [progress] = await db
      .select()
      .from(paperProgress)
      .where(and(eq(paperProgress.paperId, paperId), eq(paperProgress.userId, userId)))
      .limit(1);
    const [file] = await db
      .select({ bytes: paperFiles.bytes })
      .from(paperFiles)
      .where(eq(paperFiles.paperId, paperId))
      .limit(1);
    if (file) await extractPaperPages(db, paperId, file.bytes);
    const pages = await db
      .select({ page: paperPages.page, text: paperPages.text })
      .from(paperPages)
      .where(
        and(
          eq(paperPages.paperId, paperId),
          sql`${paperPages.page} between ${pageNumber} and ${pageNumber + 1}`,
        ),
      )
      .orderBy(asc(paperPages.page));
    return {
      notes: progress?.notes ?? {},
      summary: progress?.summary,
      feedback: progress?.summaryJudgement,
      pages,
    };
  };
}
