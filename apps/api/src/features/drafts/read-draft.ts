import { parseCourses } from '@open-academy/engine/node';
import { and, eq, inArray } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { courseDrafts } from '../../db/schema.js';
import { readPublicLesson } from '../lesson-page.js';
import { pack, privateLesson } from './schemas.js';

export async function readDraft(db: Database, userId: string, id: string) {
  const [draft] = await db
    .select()
    .from(courseDrafts)
    .where(
      and(
        eq(courseDrafts.userId, userId),
        eq(courseDrafts.id, id),
        inArray(courseDrafts.kind, ['lesson', 'course']),
      ),
    );
  if (!draft) return;
  const { revision } = draft;
  if (draft.kind === 'course') {
    const files = pack.parse(draft.document).files;
    let index: ReturnType<typeof parseCourses>;
    try {
      index = parseCourses(files);
    } catch {
      return;
    }
    const first = firstTopic(index);
    if (!first) return;
    const title = index.conceptsById.get(first)?.title ?? draft.title;
    const lesson = index.lessonsByConcept.get(first);
    if (!lesson) return;
    const page = readPublicLesson(title, lesson);
    if ('markdown' in page) return { title, markdown: page.markdown, revision };
    return;
  }
  const { title, objective, explanation, workedExample } = privateLesson.parse(draft.document);
  const markdown = [
    `# ${title}`,
    '## Objective',
    objective,
    '## Explanation',
    explanation,
    '## Worked example',
    workedExample,
  ].join('\n\n');
  return { title, markdown, revision };
}

export function firstTopic(index: ReturnType<typeof parseCourses>, course = index.courses[0]) {
  return course?.units
    .flatMap((unit) => unit.concepts)
    .find((id) => index.lessonsByConcept.has(id));
}
