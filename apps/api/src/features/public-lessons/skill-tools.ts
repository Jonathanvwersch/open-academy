import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { read, update } from '../mcp-tool-annotations.js';
import { saveSkillDiagnosticInputSchema } from './skill-diagnostic-schema.js';
import { presentSkillMapResult } from './skill-map-mcp.js';
import { diagnosticStart, startingSkill } from './socratic-guidance.js';
import type { StudyAccess } from './study-activity.js';
import { studyTool } from './study-tool-registry.js';

const skillId = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    error: 'Use lowercase kebab-case, such as activation-functions.',
  })
  .max(80)
  .describe('Lowercase kebab-case id, such as activation-functions.');
const help = z
  .enum(['none', 'hint', 'explanation'])
  .describe(
    'Required. none, hint, or explanation. Diagnostic answers use none. A hint caps a rise at 3 and an explanation caps it at 2.',
  );
const probeFields = {
  skillIds: z
    .array(skillId)
    .min(1)
    .max(10)
    .describe('Lowercase kebab-case ids from this diagnostic, such as activation-functions.'),
  demonstrates: z
    .union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)])
    .describe('Difficulty demonstrated by this question, from 1 to 5.'),
  result: z
    .enum(['correct', 'incorrect', 'unknown'])
    .describe('Observed response. Use unknown for an explicit lack of knowledge.'),
  help,
};
const evidenceProbe = z.strictObject({
  ...probeFields,
  on: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .describe(
      'Local calendar day YYYY-MM-DD. Omit to use today in the learner timezone. A later day can raise a level.',
    ),
  spaced: z
    .boolean()
    .optional()
    .describe('True for spaced review. Spaced review can raise a level without another day.'),
  phase: z
    .enum(['practice', 'review'])
    .optional()
    .describe('practice or review. Defaults to practice. Use review for a spaced review.'),
});
const diagnosticIdFormat =
  'skillIds, topicId, and courseId are lowercase kebab-case, such as activation-functions.';
const evidenceIdFormat = 'skillIds are lowercase kebab-case, such as activation-functions.';

export function registerSkillTools(server: McpServer, access: StudyAccess) {
  const tool = studyTool(server, access);
  tool(
    'save_skill_diagnostic',
    'Save a skill diagnostic',
    `For the first chat answer after get_started send starterAnswer with skillId, result and help. Include skills and omit probes. Use when saving a diagnostic to place starting mastery before teaching. Returns the diagnosticId, levels and teaching guidance. Do not use when placing a learner in a course. Use start_placement for a course placement test. Send a topic and 4 to 10 sub-skills. ${diagnosticIdFormat} Link published sub-skills with topicId to avoid retesting. ${diagnosticStart} Each probe gives skillIds, demonstrates from 1 to 5, result and help set to none. Ask easier questions on new skills or after a miss. Reuse the returned diagnosticId with the full probes list after each answer. Keep saved answers unchanged and append new answers. Normally set complete after 3 to 5 questions. A first miss completes it automatically. ${startingSkill} Ask one question and end the message. Use update_skill_evidence for later practice.`,
    saveSkillDiagnosticInputSchema() as unknown as z.ZodObject,
    update,
    async (learner, body) =>
      presentSkillMapResult(await learner.saveSkillDiagnostic({ body }), 'save'),
  );
  tool(
    'update_skill_evidence',
    'Update skill levels from practice',
    `Use when recording new chat practice or review evidence to update mastery levels and spaced-review schedule. Returns the updated skill map and teachingMode. Do not use when collecting initial evidence. Use save_skill_diagnostic. Use the diagnosticId of a completed save_skill_diagnostic result. Send only new probes to avoid recording an answer twice. Chat practice updates their saved skill map only when you call this tool. ${evidenceIdFormat} Each probe requires skillIds, demonstrates (1-5), result (correct, incorrect, or unknown), and help (none, hint, or explanation). Optional on is YYYY-MM-DD. When omitted, Academy uses today in the learner timezone. Optional spaced is true for a spaced review. Optional phase is practice or review and defaults to practice. A rise needs two correct answers at that level or higher, one of them unaided and either on a later day or spaced. A hint caps the award at 3 and an explanation caps it at 2. A poor review lowers the level by one. Use independent checks with unprompted recall. Level 5 requires both an edge case and a clear teach-back. Show the map on level changes. After a miss ask a narrower question. Explain after 2 to 3 failed attempts and retest from another angle. Do not claim a rise the result did not report.`,
    z.strictObject({
      diagnosticId: z.uuid().describe('Completed diagnostic ID from save_skill_diagnostic.'),
      probes: z
        .array(evidenceProbe)
        .min(1)
        .max(8)
        .describe('New practice or review answers only. Replaying a probe records it again.'),
    }),
    update,
    async (learner, body) =>
      presentSkillMapResult(await learner.updateSkillEvidence({ body }), 'practice'),
  );
  tool(
    'read_skill_map',
    'Read a skill map',
    'Use when checking prior knowledge without testing. Returns a course, diagnostic or empty skill map. Pass diagnosticId for a saved quick session, topic for a matching diagnostic or courseId for a course skill map. Omit every argument to read the active course, or the latest saved diagnostic when no course is active. An empty map is returned when nothing is saved yet for a topic or course. An unknown diagnosticId returns an error. Use the same scale as a quick session. 0 unaware, 1 heard of it, 2 can follow along, 3 can do with help, 4 can do independently, 5 can teach it or handle an edge case. Course IDs ignore case and surrounding spaces. Do not use when checking course completion. Use get_course_progress.',
    z.strictObject({
      diagnosticId: z
        .uuid()
        .optional()
        .describe('Saved ID from save_skill_diagnostic. Omit to look up by topic or course.'),
      courseId: z
        .string()
        .trim()
        .min(1)
        .max(80)
        .optional()
        .describe('Course ID from list_courses. Case and surrounding spaces are ignored.'),
      topic: z
        .string()
        .trim()
        .min(1)
        .max(160)
        .optional()
        .describe(
          'Topic of a saved diagnostic. Omit all selectors for active course or latest diagnostic.',
        ),
    }),
    read,
    async (learner, query) =>
      presentSkillMapResult(
        await learner.readSkillMap({
          ...query,
          courseId: query.courseId?.trim().toLowerCase(),
          emptyOnMissing: true,
        }),
      ),
  );
}
