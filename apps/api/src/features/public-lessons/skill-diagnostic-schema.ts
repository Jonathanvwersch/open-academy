import { z } from 'zod';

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
const diagnosticProbe = z.strictObject({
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
});
const skill = z.strictObject({
  id: skillId,
  label: z.string().trim().min(1).max(80).describe('Short learner-facing skill name.'),
  topicId: skillId
    .optional()
    .describe('Lowercase kebab-case published topic id, when this sub-skill is one.'),
});

export const saveSkillDiagnosticSchema = z.strictObject({
  starterAnswer: z
    .strictObject({
      skillId,
      result: diagnosticProbe.shape.result,
      help: z.enum(['none', 'explanation']),
    })
    .optional()
    .describe('First easy chat answer only. Include skills and omit probes and diagnosticId.'),
  topic: z.string().trim().min(1).max(160).describe('Name of the topic being assessed.'),
  diagnosticId: z
    .uuid()
    .optional()
    .describe('Omit for a new diagnostic. Reuse the returned ID to append answers.'),
  skills: z
    .array(skill)
    .min(4)
    .max(10)
    .optional()
    .describe('Supply the initial sub-skills for a new diagnostic. Preserve their IDs on updates.'),
  probes: z
    .array(diagnosticProbe)
    .max(5)
    .optional()
    .describe(
      'All answers so far in order. Append new unaided answers without changing prior probes.',
    ),
  complete: z
    .boolean()
    .optional()
    .describe('Set true to finish. An initial miss can complete the diagnostic automatically.'),
  courseId: skillId
    .nullable()
    .optional()
    .describe('Optional lowercase ID from list_courses. Use null for no linked course.'),
});

export function saveSkillDiagnosticInputSchema() {
  const schema = saveSkillDiagnosticSchema;
  const standard = schema['~standard'];
  return {
    '~standard': {
      version: 1 as const,
      vendor: 'open-academy',
      validate: (value: unknown) => {
        const parsed = schema.safeParse(value ?? {});
        if (parsed.success) return { value: parsed.data };
        return { issues: [{ message: formatDiagnosticIssues(parsed.error) }] };
      },
      jsonSchema: standard.jsonSchema,
    },
  };
}

export function formatDiagnosticIssues(error: z.ZodError): string {
  return [...new Set(error.issues.map((issue) => diagnosticIssueText(issue)))].join(' ');
}

function diagnosticIssueText(issue: z.ZodIssue): string {
  const path = issue.path.map(String).join('.');
  const parts = issue.path.map(String);
  if (issue.code === 'unrecognized_keys') {
    const keys =
      'keys' in issue && Array.isArray(issue.keys)
        ? issue.keys.filter((key): key is string => typeof key === 'string')
        : [];
    return keys.length
      ? `Remove unrecognized ${keys.length === 1 ? 'key' : 'keys'} ${keys.join(', ')}.`
      : 'Remove unrecognized keys.';
  }
  const limit = limitIssueText(issue, path);
  if (limit) return limit;
  if (parts.includes('topic')) {
    return 'topic is required. Send a topic name of 1 to 160 characters.';
  }
  if (path === 'starterAnswer.help')
    return 'starterAnswer.help is required. Use none or explanation.';
  if (parts.includes('help')) {
    return `${namedPath(parts, 'help')} is required. Use none, hint, or explanation.`;
  }
  if (
    parts.some(
      (part) => part === 'id' || part === 'skillIds' || part === 'topicId' || part === 'courseId',
    )
  ) {
    return `${namedPath(parts, 'id', 'skillIds', 'topicId', 'courseId')} must be lowercase kebab-case, such as activation-functions.`;
  }
  if (parts.includes('demonstrates')) {
    return `${namedPath(parts, 'demonstrates')} must be 1, 2, 3, 4, or 5.`;
  }
  if (parts.includes('result')) {
    return `${namedPath(parts, 'result')} must be correct, incorrect, or unknown.`;
  }
  if (parts.includes('skills') && !parts.includes('label')) {
    return 'skills must list 4 to 10 sub-skills. Each needs a lowercase kebab-case id and a label.';
  }
  if (parts.includes('probes') && parts.length === 1) {
    return 'probes must list the diagnostic answers so far. Each needs skillIds, demonstrates, result, and help.';
  }
  if (parts.includes('diagnosticId')) {
    return 'diagnosticId must be the UUID returned by save_skill_diagnostic.';
  }
  if (parts.includes('label')) {
    return `${namedPath(parts, 'label')} is required. Send a short skill label.`;
  }
  if (parts.includes('complete')) return 'complete must be true or false.';
  return path
    ? `${path} is invalid. Check the expected format and retry.`
    : 'Check the input fields and retry.';
}

function namedPath(parts: string[], ...names: string[]): string {
  const index = parts.findIndex((part) => names.includes(part));
  return index >= 0 ? parts.slice(0, index + 1).join('.') : parts.join('.') || names[0] || 'field';
}

function limitIssueText(issue: z.ZodIssue, path: string): string | undefined {
  const field = path || 'input';
  const origin = 'origin' in issue ? issue.origin : undefined;
  if (issue.code === 'too_big' && 'maximum' in issue) {
    if (origin === 'array') {
      return `${field} must list at most ${String(issue.maximum)} ${Number(issue.maximum) === 1 ? 'item' : 'items'}.`;
    }
    if (origin === 'string') {
      return `${field} must be at most ${String(issue.maximum)} characters.`;
    }
    return `${field} must be at most ${String(issue.maximum)}.`;
  }
  if (issue.code === 'too_small' && 'minimum' in issue) {
    if (origin === 'array') {
      return `${field} must list at least ${String(issue.minimum)} ${Number(issue.minimum) === 1 ? 'item' : 'items'}.`;
    }
    if (origin === 'string' && Number(issue.minimum) <= 1) return `${field} is required.`;
    if (origin === 'string') {
      return `${field} must be at least ${String(issue.minimum)} characters.`;
    }
    return `${field} must be at least ${String(issue.minimum)}.`;
  }
}
