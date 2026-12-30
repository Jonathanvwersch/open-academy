import type { z } from 'zod';
import { choiceGuidance } from '../lesson-or-course.js';
import { lessonOption } from '../mcp-web-option.js';
import { lessonStart } from '../study-start.js';
import type { DraftAccess, draftLibrary } from './library.js';
import type { privateLesson } from './schemas.js';
import { DraftResponse } from './tool-outputs.js';

export async function savePrivateLesson(
  access: DraftAccess,
  origin: string,
  library: ReturnType<typeof draftLibrary>,
  {
    existing,
    lesson,
    authoringOnly,
    learnerChoice,
  }: {
    existing?: { id: string; revision: number };
    lesson: z.infer<typeof privateLesson>;
    authoringOnly?: boolean;
    learnerChoice?: 'lessons';
  },
) {
  const { remind, ...saved } = await library.lesson(
    lesson,
    existing?.id,
    existing?.revision,
    authoringOnly,
    learnerChoice,
  );
  if (remind)
    return new DraftResponse(
      saved,
      {},
      {
        nextStep: `Saved. Resolve the format choice before any pending lesson 1 offer. If they choose the course, offer its first lesson only after building it. ${choiceGuidance}`,
      },
    );
  // The unique position is stable even when parallel saves finish out of order.
  if (existing || authoringOnly || (lesson.series && lesson.series.position !== 1)) return saved;
  const start = lessonStart(saved.id);
  return new DraftResponse(saved, await lessonOption(access, origin, saved, lesson.series?.id), {
    ...start,
    nextStep: `${start.nextStep} Then use open_draft with id ${saved.id} for practice.`,
  });
}
