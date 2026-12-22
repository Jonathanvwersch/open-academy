import { expect, test } from 'vitest';
import { formatDiagnosticIssues, saveSkillDiagnosticSchema } from './skill-diagnostic-schema.js';

function textFor(body: unknown) {
  const parsed = saveSkillDiagnosticSchema.safeParse(body);
  expect(parsed.success).toBe(false);
  if (parsed.success) return '';
  return formatDiagnosticIssues(parsed.error);
}

test('save_skill_diagnostic MCP validation names the failed fields and expected format', () => {
  expect(textFor({})).toBe('topic is required. Send a topic name of 1 to 160 characters.');

  const badId = textFor({
    topic: 'Vectors',
    skills: [
      { id: 'Edge cases', label: 'Edge' },
      { id: 'follow', label: 'Follow' },
      { id: 'apply', label: 'Apply' },
      { id: 'edge', label: 'Edge' },
    ],
  });
  expect(badId).toContain('skills.0.id');
  expect(badId).toContain('kebab-case');

  const missingHelp = textFor({
    topic: 'Vectors',
    skills: [
      { id: 'name', label: 'Name' },
      { id: 'follow', label: 'Follow' },
      { id: 'apply', label: 'Apply' },
      { id: 'edge', label: 'Edge' },
    ],
    probes: [{ skillIds: ['name'], demonstrates: 1, result: 'unknown' }],
  });
  expect(missingHelp).toContain('probes.0.help');
  expect(missingHelp).toContain('none, hint, or explanation');
  expect(missingHelp.length).toBeLessThan(200);
  expect(`${badId} ${missingHelp}`).not.toMatch(/[:—–]/);
});
