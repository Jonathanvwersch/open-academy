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
  expect(tooFew).toContain('skills must list at least 4 items');
});

test('save_skill_diagnostic validation names the size limit that failed', () => {
  const skills = [
    { id: 'name', label: 'Name' },
    { id: 'follow', label: 'Follow' },
    { id: 'apply', label: 'Apply' },
    { id: 'edge', label: 'Edge' },
  ];
  const probe = {
    skillIds: ['name'],
    demonstrates: 1 as const,
    result: 'unknown' as const,
    help: 'none' as const,
  };

  const tooManyProbes = textFor({
    topic: 'Vectors',
    skills,
    probes: Array.from({ length: 6 }, () => probe),
  });
  expect(tooManyProbes).toContain('probes must list at most 5 items');
  expect(tooManyProbes).not.toContain('diagnostic answers so far');

  const longLabel = textFor({
    topic: 'Vectors',
    skills: [{ id: 'name', label: 'x'.repeat(81) }, ...skills.slice(1)],
  });
  expect(longLabel).toContain('skills.0.label must be at most 80 characters');
  expect(longLabel).not.toContain('is required');

  const longTopic = textFor({ topic: 'x'.repeat(161), skills });
  expect(longTopic).toContain('topic must be at most 160 characters');

  const longId = textFor({
    topic: 'Vectors',
    skills: [{ id: 'a'.repeat(81), label: 'Name' }, ...skills.slice(1)],
  });
  expect(longId).toContain('skills.0.id must be at most 80 characters');

  const emptySkillIds = textFor({
    topic: 'Vectors',
    skills,
    probes: [{ ...probe, skillIds: [] }],
  });
  expect(emptySkillIds).toContain('probes.0.skillIds must list at least 1 item');

  const tooManySkillIds = textFor({
    topic: 'Vectors',
    skills,
    probes: [{ ...probe, skillIds: Array.from({ length: 11 }, (_, index) => `skill-${index}`) }],
  });
  expect(tooManySkillIds).toContain('probes.0.skillIds must list at most 10 items');
  expect(
    `${tooManyProbes} ${longLabel} ${longTopic} ${longId} ${emptySkillIds} ${tooManySkillIds}`,
  ).not.toMatch(/[:—–]/);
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
