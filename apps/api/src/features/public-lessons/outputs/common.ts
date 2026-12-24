import { z } from 'zod';

export const titled = z.object({ id: z.string(), title: z.string() });
export const tutoring = z.object({ mode: z.string(), guidance: z.string() });
export const next = z.string().describe('Tool to call to continue.');
export const nextStep = z.string().describe('Guidance for continuing from the saved state.');
export const args = z
  .record(z.string(), z.union([z.string(), z.boolean(), z.number()]))
  .describe('Pass these arguments to the next tool.');
export const nextLesson = z.object({
  conceptId: z.string(),
  title: z.string(),
  courseId: z.string(),
});
export const savedWork = {
  drafts: z.array(titled.extend({ kind: z.string(), revision: z.number() })).optional(),
  diagnostic: z
    .object({ diagnosticId: z.string(), topic: z.string(), complete: z.boolean() })
    .optional(),
};
const choices = z.array(
  z.looseObject({ id: z.string().optional(), label: z.string(), text: z.string() }),
);
export const rubric = z.array(
  z.looseObject({
    id: z.string(),
    criterion: z.string(),
    required: z.boolean().optional(),
    judgement: z.string().optional(),
  }),
);
// Serialized exercises carry additional fields specific to each authored question type.
export const exercise = z.looseObject({
  id: z.string(),
  type: z.string(),
  prompt: z.string(),
  concept: z.string().optional(),
  multi: z.boolean().optional(),
  options: choices.optional(),
  fix_options: choices.optional(),
  code: z.string().optional(),
  rubric: rubric.optional(),
  hintCount: z.number().optional(),
  target_seconds: z.number().optional(),
});
