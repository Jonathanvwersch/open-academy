import { expect, test } from 'vitest';
import { skillIssueText } from './issue-text.js';
import { saveSkillDiagnosticInput } from './schema.js';

function textFor(body: unknown) {
  const parsed = saveSkillDiagnosticInput.safeParse(body);
  expect(parsed.success).toBe(false);
  if (parsed.success) return '';
  return skillIssueText(parsed.error);
}

test('save_skill_diagnostic validation names the missing or invalid fields', () => {
  expect(textFor({})).toContain('topic is required');
  expect(textFor({})).not.toContain('help set to none');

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
  expect(badId).not.toContain('Each answer needs help');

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
  expect(missingHelp).not.toContain('skillIds, topicId, and courseId must be');

  const nestedId = textFor({
    topic: 'Vectors',
    skills: [
      { id: 'name', label: 'Name' },
      { id: 'follow', label: 'Follow' },
      { id: 'apply', label: 'Apply' },
      { id: 'edge', label: 'Edge' },
    ],
    probes: [{ skillIds: ['Not a skill'], demonstrates: 1, result: 'unknown', help: 'none' }],
  });
  expect(nestedId).toContain('probes.0.skillIds');
  expect(nestedId).toContain('kebab-case');

  const tooFew = textFor({
    topic: 'Vectors',
    skills: [{ id: 'name', label: 'Name' }],
  });
  expect(tooFew).toContain('4 to 10 sub-skills');
});

test('save_skill_diagnostic validation errors stay concise and avoid colons', () => {
  const message = textFor({
    topic: 12,
    skills: 'nope',
    probes: [{ demonstrates: 9 }],
  });
  expect(message.length).toBeLessThan(500);
  expect(message).not.toMatch(/[:—–]/);
  expect(message).toContain('topic');
  expect(message).toContain('skills');
});
