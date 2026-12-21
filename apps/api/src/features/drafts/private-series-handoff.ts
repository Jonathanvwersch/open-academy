import { and, eq } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { courseDrafts } from '../../db/schema.js';
import { privateLesson } from './schemas.js';

export type SeriesLesson = {
  id: string;
  title: string;
  position: number;
  complete: boolean;
};

export function privateLessonPassComplete(attempts: number, questionCount: number) {
  return questionCount > 0 && attempts > 0 && attempts % questionCount === 0;
}

export function nextUnfinishedSeriesLesson(
  lessons: readonly SeriesLesson[],
  currentId: string,
): SeriesLesson | undefined {
  return [...lessons]
    .filter((lesson) => lesson.id !== currentId && !lesson.complete)
    .sort(
      (left, right) => left.position - right.position || left.title.localeCompare(right.title),
    )[0];
}

export function seriesPassGuidance(input: {
  currentId: string;
  series: { id: string; title: string };
  lessons: readonly SeriesLesson[];
}) {
  const next = nextUnfinishedSeriesLesson(input.lessons, input.currentId);
  if (!next) {
    return {
      next: null,
      nextStep: `You finished ${input.series.title}.`,
    };
  }
  return {
    next: 'open_draft' as const,
    arguments: { id: next.id },
    nextLesson: {
      id: next.id,
      title: next.title,
      seriesId: input.series.id,
      position: next.position,
    },
    nextStep: `You passed this quiz. Next is ${next.title}. Call open_draft with id ${next.id}.`,
  };
}

export async function loadSeriesLessons(
  db: Database,
  userId: string,
  seriesId: string,
): Promise<SeriesLesson[]> {
  const rows = await db
    .select({
      id: courseDrafts.id,
      title: courseDrafts.title,
      attempts: courseDrafts.attempts,
      document: courseDrafts.document,
    })
    .from(courseDrafts)
    .where(and(eq(courseDrafts.userId, userId), eq(courseDrafts.kind, 'lesson')));
  return rows.flatMap((row) => {
    const parsed = privateLesson.safeParse(row.document);
    if (!parsed.success || parsed.data.series?.id !== seriesId) return [];
    return [
      {
        id: row.id,
        title: parsed.data.title || row.title,
        position: parsed.data.series.position,
        complete: privateLessonPassComplete(row.attempts, parsed.data.questions.length),
      },
    ];
  });
}
