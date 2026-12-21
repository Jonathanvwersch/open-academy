import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { presentSkillMapResult } from './skill-map-mcp.js';
import type { StudyAccess } from './study-activity.js';
import { read, studyTool, update, write } from './study-tool-registry.js';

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
  demonstrates: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  result: z.enum(['correct', 'incorrect', 'unknown']),
  help,
};
const diagnosticProbe = z.strictObject(probeFields);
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
const skill = z.strictObject({
  id: skillId,
  label: z.string().trim().min(1).max(80),
  topicId: skillId
    .optional()
    .describe('Lowercase kebab-case published topic id, when this sub-skill is one.'),
});

const diagnosticIdFormat =
  'skillIds, topicId, and courseId are lowercase kebab-case, such as activation-functions.';
const evidenceIdFormat = 'skillIds are lowercase kebab-case, such as activation-functions.';

export function registerSkillTools(server: McpServer, access: StudyAccess) {
  const tool = studyTool(server, access);
  tool(
    'save_skill_diagnostic',
    'Save a skill diagnostic',
    `Save the learner’s quick-session diagnostic so Academy can place starting mastery before teaching. Send 4 to 10 sub-skills and the diagnostic answers the learner has given so far. ${diagnosticIdFormat} Each answer names the sub-skills it tests, the level a correct unaided answer demonstrates (1-5), result (correct, incorrect, or unknown), and help. help is required. Diagnostic answers use help none. Start with the first question at 1 or 2. A later question can be easier on a new sub-skill, or on the same sub-skill after a miss or unknown. Do not ask an easier question when every named sub-skill already had a correct answer at a harder level. Set complete after 3 to 5 questions. The result is the 0-5 map. When complete is true, show that map and ask the first practice question on the top teachFirst skill. Mention in passing that they can ask for a full course or switch skills anytime. Do not claim a higher level than the map reports. After each later practice answer, call update_skill_evidence to update mastery and spaced review. Set topicId when a sub-skill is a published topic so placement will not ask it again. Passing diagnosticId continues the same diagnostic.`,
    z.strictObject({
      topic: z.string().trim().min(1).max(160),
      diagnosticId: z.uuid().optional(),
      skills: z.array(skill).min(4).max(10).optional(),
      probes: z.array(diagnosticProbe).max(5).optional(),
      complete: z.boolean().optional(),
      courseId: skillId.nullable().optional(),
    }),
    write,
    async (learner, body) => presentSkillMapResult(await learner.saveSkillDiagnostic({ body })),
  );
  tool(
    'update_skill_evidence',
    'Update skill levels from practice',
    `Update the learner’s mastery levels and spaced-review schedule after they answer a practice or review question in a quick session. Chat practice updates their saved skill map only when you call this tool. ${evidenceIdFormat} Each probe requires skillIds, demonstrates (1-5), result (correct, incorrect, or unknown), and help (none, hint, or explanation). Optional on is YYYY-MM-DD. When omitted, Academy uses today in the learner timezone. Optional spaced is true for a spaced review. Optional phase is practice or review and defaults to practice. A rise needs two correct answers at the new level, one of them unaided and either on a later day or spaced. A hint caps the award at 3 and an explanation caps it at 2. A poor review lowers the level by one. Show the returned map and its teachingMode. If the learner wants Socratic tutoring, ask first even when a skill is still new. If they are stuck or ask to be told, explain with a worked example. Do not claim a rise the result did not report.`,
    z.strictObject({
      diagnosticId: z.uuid(),
      probes: z.array(evidenceProbe).min(1).max(8),
    }),
    update,
    async (learner, body) =>
      presentSkillMapResult(await learner.updateSkillEvidence({ body }), 'practice'),
  );
  tool(
    'read_skill_map',
    'Read a skill map',
    'Read a saved quick-session diagnostic, or the 0-5 skill map for a course. Omit every argument to read the active course, or the latest saved diagnostic when no course is active. An empty map is returned when nothing is saved yet. Use the same scale as a quick session: 0 unaware, 1 heard of it, 2 can follow along, 3 can do with help, 4 can do independently, 5 can teach it or handle an edge case. diagnosticId, courseId, and topic use the saved ids. courseId ignores case and surrounding spaces.',
    z.strictObject({
      diagnosticId: z.uuid().optional(),
      courseId: z.string().trim().min(1).max(80).optional(),
      topic: z.string().trim().min(1).max(160).optional(),
    }),
    read,
    async (learner, query) =>
      presentSkillMapResult(
        await learner.readSkillMap(
          query.courseId ? { ...query, courseId: query.courseId.trim().toLowerCase() } : query,
        ),
      ),
  );
}
