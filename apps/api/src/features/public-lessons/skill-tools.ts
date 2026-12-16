import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import type { StudyAccess } from './study-activity.js';
import { read, studyTool, write } from './study-tool-registry.js';

const skillId = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(80);
const probe = z.strictObject({
  skillIds: z.array(skillId).min(1).max(10),
  demonstrates: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  result: z.enum(['correct', 'incorrect', 'unknown']),
  help: z.enum(['none', 'hint', 'explanation']),
});
const skill = z.strictObject({
  id: skillId,
  label: z.string().trim().min(1).max(80),
  topicId: skillId.optional(),
});

export function registerSkillTools(server: McpServer, access: StudyAccess) {
  const tool = studyTool(server, access);
  tool(
    'save_skill_diagnostic',
    'Save a skill diagnostic',
    'Record a quick-session diagnostic before teaching. Send 4 to 10 sub-skills and every diagnostic answer so far. Each answer names the sub-skills it tests, the level a correct unaided answer demonstrates (1-5), and whether it was correct, incorrect, or unknown. Diagnostic answers use help none. Ask from easy to hard, with the first question at 1 or 2. Set complete after 3 to 5 questions. The result is the 0-5 map; show that map and do not claim a higher level than it reports. Set topicId when a sub-skill is a published topic so placement will not ask it again. Passing diagnosticId continues the same diagnostic.',
    z.strictObject({
      topic: z.string().trim().min(1).max(160),
      diagnosticId: z.uuid().optional(),
      skills: z.array(skill).min(4).max(10).optional(),
      probes: z.array(probe).max(5).optional(),
      complete: z.boolean().optional(),
      courseId: skillId.nullable().optional(),
    }),
    write,
    (learner, body) => learner.saveSkillDiagnostic({ body }),
  );
  tool(
    'update_skill_evidence',
    'Update skill levels from practice',
    'After the diagnostic, record a demonstrated practice or review answer. A rise needs two correct answers at the new level, one of them unaided and either on a later day (on: YYYY-MM-DD) or spaced review. A hint caps the award at 3 and an explanation caps it at 2. A poor review lowers the level by one. Show the returned map and its teachingMode. Do not claim a rise the result did not report.',
    z.strictObject({
      diagnosticId: z.uuid(),
      probes: z.array(probe).min(1).max(8),
    }),
    write,
    (learner, body) => learner.updateSkillEvidence({ body }),
  );
  tool(
    'read_skill_map',
    'Read a skill map',
    'Read a saved quick-session diagnostic, or the 0-5 skill map for a course. Omit every argument to read the active course. Use the same scale as a quick session: 0 unaware, 1 heard of it, 2 can follow along, 3 can do with help, 4 can do independently, 5 can teach it or handle an edge case.',
    z.strictObject({
      diagnosticId: z.uuid().optional(),
      courseId: skillId.optional(),
      topic: z.string().trim().min(1).max(160).optional(),
    }),
    read,
    (learner, query) => learner.readSkillMap(query),
  );
}
