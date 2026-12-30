import { z } from 'zod';

// Authored slugs have no fixed length. The transport bounds the request body.
export const lessonIdInput = z.string().trim();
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
