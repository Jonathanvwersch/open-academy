import { z } from 'zod';

// Release IDs include the draft UUID and version before the authored slug.
export const lessonIdInput = z.string().trim().max(256);
export const lessonSelector = lessonIdInput.min(1);
export const lessonOutput = z.object({
  lessonId: lessonSelector,
  courseId: lessonSelector.nullable(),
  kind: z.literal('private').optional(),
  draftId: z.uuid().optional(),
  revision: z.int().positive().optional(),
  title: z.string(),
  markdown: z.string(),
  step: z.int().positive().nullable(),
  totalSteps: z.int().nonnegative(),
  nextStep: z.int().positive().nullable(),
  nextLessonId: lessonSelector.optional(),
});
