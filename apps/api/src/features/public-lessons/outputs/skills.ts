import { z } from 'zod';

const level = z.number().nullable().describe('Mastery from 0 to 5 or null when unchecked.');
const skill = z.object({ id: z.string(), label: z.string(), level });
export const skillMap = z.object({
  kind: z.enum(['diagnostic', 'empty', 'course']),
  topic: z.string(),
  courseId: z.string().optional(),
  diagnosticId: z.string().describe('Reuse this ID to append evidence.').optional(),
  phase: z.enum(['diagnostic', 'teaching']).optional(),
  complete: z.boolean().optional(),
  map: z.string(),
  skills: z.array(
    skill.extend({
      labelText: z.string(),
      teachingMode: z.enum(['explain', 'faded', 'socratic']),
      teachingGuidance: z.string(),
      previousLevel: level.optional(),
      pendingLevel: z.number().optional(),
      topicId: z.string().optional(),
      note: z.string().optional(),
    }),
  ),
  changes: z
    .array(z.object({ id: z.string(), label: z.string(), from: level, to: level }))
    .optional(),
  teachFirst: z.array(skill),
  startingKnowledge: z.string(),
  teachNowSkillId: z.string().optional(),
  questionsAsked: z.number().optional(),
  probes: z
    .array(
      z.object({
        skillIds: z.array(z.string()),
        demonstrates: z.number(),
        result: z.string(),
        help: z.string(),
      }),
    )
    .optional(),
  guidance: z.string(),
});
export const preferences = z.object({
  exampleOrder: z.string().optional(),
  hintStyle: z.string().optional(),
  checkReasoningBeforeSubmit: z.boolean().optional(),
  reviewQuietHours: z.object({ start: z.string(), end: z.string() }).optional(),
  teachingNotes: z.string().optional(),
});
const override = z.object({
  id: z.string(),
  preferences,
  sessionId: z.string().nullable(),
  expiresAt: z.string().nullable(),
});
const pause = z.object({
  reviewsPaused: z.boolean(),
  reviewsPausedUntil: z.string().nullable(),
  timeZone: z.string(),
});
export const note = z.object({
  id: z.string(),
  kind: z.enum(['approach', 'misconception', 'handoff']),
  summary: z.string(),
  updatedAt: z.string().describe('Use as expectedUpdatedAt when editing or rating.'),
  nextStep: z.string().optional(),
});
const memory = note.extend({
  topic: z.string(),
  conceptId: z.string().optional(),
  courseId: z.string().optional(),
  sessionId: z.string().optional(),
  sessionResumable: z.boolean().optional(),
  createdVia: z.string(),
  createdAt: z.string(),
  feedback: z.string().nullable(),
  approach: z.string().optional(),
});
const diagnostic = skillMap.extend({ kind: z.literal('diagnostic'), diagnosticId: z.string() });
export const skillOutputs = {
  save_skill_diagnostic: diagnostic,
  update_skill_evidence: diagnostic,
  read_skill_map: skillMap,
  read_tutoring_memory: pause.extend({
    learning: z.string().optional(),
    preferences,
    effectivePreferences: preferences,
    overrides: z.array(override),
    nextCursor: z.string().nullable(),
    memories: z.array(memory),
    suggestedApproaches: z.array(z.string()),
    approachEvidence: z.array(
      z.object({ approach: z.string(), helpfulDays: z.number(), memoryIds: z.array(z.string()) }),
    ),
  }),
  update_tutoring_memory: z.union([
    pause,
    z.object({ preferences }),
    z.object({ override }),
    z.object({ memory }),
    z.object({ forgotten: z.literal(true) }),
    z.object({ cleared: z.literal(true) }),
  ]),
};
