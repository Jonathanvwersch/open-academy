import { z } from 'zod';

const id = z.string().min(1).max(160);
export const lessonOutput = z.object({
  lessonId: id,
  courseId: id.nullable(),
  kind: z.literal('private').optional(),
  draftId: z.uuid().optional(),
  revision: z.int().positive().optional(),
  title: z.string(),
  markdown: z.string(),
  step: z.int().positive().nullable(),
  totalSteps: z.int().nonnegative(),
  nextStep: z.int().positive().nullable(),
  nextLessonId: id.optional(),
});
