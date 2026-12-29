import { z } from 'zod';

const skillId = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(80);
const topicId = skillId;
const rowId = z.string().trim().min(1).max(200);

export const skillSpecSchema = z.strictObject({
  id: skillId,
  label: z.string().trim().min(1).max(80),
  topicId: topicId.optional(),
});

const storedSkillSchema = skillSpecSchema.extend({
  level: z.number().int().min(0).max(5).nullable().optional(),
});

export const skillProbeSchema = z.strictObject({
  skillIds: z.array(skillId).min(1).max(10),
  demonstrates: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  result: z.enum(['correct', 'incorrect', 'unknown']),
  help: z.enum(['none', 'hint', 'explanation']),
  phase: z.enum(['diagnostic', 'practice', 'review']),
  on: z.iso.date().optional(),
  spaced: z.boolean().optional(),
});

export const topicLinkSchema = z.strictObject({
  topicId,
  courseId: topicId.optional(),
});

export const skillDiagnosticStateSchema = z.strictObject({
  topic: z.string().trim().min(1).max(160),
  courseId: topicId.nullable().optional(),
  skills: z.array(storedSkillSchema).min(4).max(10),
  // Older saves accepted calendar-shaped dates even when the day did not exist.
  probes: z
    .array(
      skillProbeSchema.extend({
        on: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional(),
      }),
    )
    .max(40),
  archive: z
    .array(
      z.strictObject({
        on: z.iso.date(),
        practice: z.array(skillId),
        review: z.array(skillId),
      }),
    )
    .optional(),
  reviewQueue: z.array(z.object({ skillId, dueOn: z.iso.date() })).optional(),
  complete: z.boolean(),
  topicLinks: z.array(topicLinkSchema).max(20).optional(),
  lastChanges: z
    .array(
      z.strictObject({
        id: skillId,
        label: z.string().min(1).max(80),
        from: z.number().int().min(0).max(5).nullable(),
        to: z.number().int().min(0).max(5).nullable(),
      }),
    )
    .max(10)
    .optional(),
});

export type SkillDiagnosticState = z.infer<typeof skillDiagnosticStateSchema>;

export const saveSkillDiagnosticInput = z.strictObject({
  starterAnswer: z
    .strictObject({
      skillId,
      result: skillProbeSchema.shape.result,
      help: z.enum(['none', 'explanation']),
    })
    .optional(),
  topic: z.string().trim().min(1).max(160),
  diagnosticId: rowId.optional(),
  skills: z.array(skillSpecSchema).min(4).max(10).optional(),
  probes: z
    .array(skillProbeSchema.omit({ phase: true }))
    .max(5)
    .optional(),
  complete: z.boolean().optional(),
  courseId: topicId.nullable().optional(),
});

export const updateSkillEvidenceInput = z.strictObject({
  diagnosticId: rowId,
  probes: z
    .array(
      skillProbeSchema.omit({ phase: true }).extend({
        phase: z.enum(['practice', 'review']).optional(),
      }),
    )
    .min(1)
    .max(8),
});

export const readSkillMapInput = z.strictObject({
  diagnosticId: rowId.optional(),
  courseId: topicId.optional(),
  topic: z.string().trim().min(1).max(160).optional(),
});

export function normalizeCourseIdInput(body: unknown) {
  if (!body || typeof body !== 'object' || !('courseId' in body)) return body;
  const courseId = (body as { courseId?: unknown }).courseId;
  if (typeof courseId !== 'string') return body;
  return { ...body, courseId: courseId.trim().toLowerCase() };
}
