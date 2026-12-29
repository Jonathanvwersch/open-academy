import { expect, test } from 'vitest';
import { presentSkillMapForMcp } from './skill-map-mcp.js';

const explainSkill = {
  id: 'locks',
  label: 'Locks',
  level: 1,
  teachingMode: 'explain',
  teachingGuidance: 'Explain first. Give a worked example, then practice.',
};

test('a finished diagnostic preserves the engine teaching mode', () => {
  const presented = presentSkillMapForMcp({
    kind: 'diagnostic',
    complete: true,
    diagnosticId: 'diag-1',
    teachFirst: [{ id: 'locks', label: 'Locks', level: 1 }],
    skills: [explainSkill],
    guidance:
      'Show this map, then ask whether the learner wants a full course or to learn the weakest sub-skills here.',
  }) as {
    guidance: string;
    skills: Array<{ teachingMode: string; teachingGuidance: string }>;
  };
  expect(presented.guidance).toContain('teachingMode');
  expect(presented.guidance).toContain('teachFirst');
  expect(presented.guidance).toContain('two correct answers at that level or higher');
  expect(presented.guidance).toContain('one unaided answer on a later day or in spaced review');
  expect(presented.guidance).toContain('update_skill_evidence');
  expect(presented.guidance).not.toContain('ask first');
  expect(presented.guidance).not.toContain('ask whether the learner wants a full course');
  expect(presented.skills[0]).toMatchObject({
    teachingMode: 'explain',
    teachingGuidance: expect.stringContaining('a few sentences'),
  });
  expect(presented.skills[0]?.teachingGuidance).toContain('ask one question and wait');
  expect(presented.guidance).toContain('Let the learner choose another starting skill');
  expect(presented.guidance).toContain('End the message immediately after the question');
  expect(presented.guidance).toContain('No hints, example answers or further teaching');
  expect(presented.guidance).toContain('challenge a correct answer');
  expect(presented.guidance).toContain('edge case and a clear teach-back');
  expect(`${presented.guidance} ${presented.skills[0]?.teachingGuidance}`).not.toMatch(/[:—–]/);
});

test('an unfinished diagnostic still waits for the next question', () => {
  const presented = presentSkillMapForMcp({
    kind: 'diagnostic',
    complete: false,
    skills: [explainSkill],
    guidance: 'old',
  }) as { guidance: string; skills: Array<{ teachingMode: string }> };
  expect(presented.guidance).toContain('save_skill_diagnostic');
  expect(presented.guidance).toContain('unaided question');
  expect(presented.skills[0]?.teachingMode).toBe('explain');
  expect(presented.guidance).not.toMatch(/[:—–]/);
});

test('an empty skill map keeps the start guidance and does not look like a diagnostic', () => {
  const presented = presentSkillMapForMcp({
    kind: 'empty',
    topic: 'No skill map yet',
    map: '',
    skills: [],
    teachFirst: [],
    guidance:
      'No skill map is saved yet. Ask what the learner wants to study, then start a skill diagnostic or pick a course.',
  }) as { kind: string; guidance: string; skills: unknown[] };
  expect(presented.kind).toBe('empty');
  expect(presented.skills).toEqual([]);
  expect(presented.guidance).toContain('get_started');
  expect(presented.guidance).not.toContain('start a skill diagnostic');
  expect(presented.guidance).not.toContain('Do not teach');
  expect(presented.guidance).not.toMatch(/[:—–]/);
});

test('practice results still require update_skill_evidence and keep faded or socratic modes', () => {
  const presented = presentSkillMapForMcp(
    {
      kind: 'diagnostic',
      complete: true,
      skills: [
        { ...explainSkill, teachingMode: 'faded', level: 3 },
        { ...explainSkill, id: 'proofs', teachingMode: 'socratic', level: 4 },
      ],
      changes: [{ label: 'Locks', from: 1, to: 3 }],
      guidance: 'Record practice with update_skill_evidence',
    },
    'practice',
  ) as {
    guidance: string;
    skills: Array<{ teachingMode: string; teachingGuidance: string }>;
  };
  expect(presented.skills.map((skill) => skill.teachingMode)).toEqual(['faded', 'socratic']);
  expect(presented.guidance).toContain('Briefly acknowledge the answer');
  expect(presented.guidance).toContain('teachingMode');
  expect(presented.guidance).toContain('teachFirst');
  expect(presented.guidance).toContain('Locks went from 1/5 to 3/5');
  expect(presented.guidance).toContain('update_skill_evidence');
  expect(presented.guidance).toContain('Do not pause for another menu');
  expect(presented.guidance).not.toContain('first practice question');
  expect(presented.guidance).not.toMatch(/[:—–]/);
});

test('practice with banked same-day work tells the tutor to move on', () => {
  const presented = presentSkillMapForMcp(
    {
      kind: 'diagnostic',
      complete: true,
      skills: [
        { ...explainSkill, id: 'proofs' },
        { ...explainSkill, pendingLevel: 3 },
      ],
      changes: [],
      teachFirst: [{ id: 'proofs', label: 'Proofs', level: 1 }],
      guidance: 'Record practice with update_skill_evidence',
    },
    'practice',
  ) as { guidance: string };
  expect(presented.guidance).toContain('progress is banked');
  expect(presented.guidance).toContain('later-day or spaced review check');
  expect(presented.guidance).toContain('top teachFirst skill');
  expect(presented.guidance).toContain('update_skill_evidence');
  expect(presented.guidance).not.toContain('note any level change');
  expect(presented.guidance).not.toMatch(/[:—–]/);
});

test('fully banked maps offer a stopping point after practice and on reopen', () => {
  const map = {
    kind: 'diagnostic',
    complete: true,
    skills: [{ ...explainSkill, pendingLevel: 2 }],
  };
  for (const moment of ['practice', 'read'] as const) {
    expect(presentSkillMapForMcp(map, moment)).toMatchObject({
      guidance: expect.stringContaining('wrap up'),
    });
  }
});

test('the chat map wraps the legend and distinguishes focus, independence and unchecked skills', () => {
  const view = presentSkillMapForMcp({
    kind: 'diagnostic',
    complete: true,
    topic: 'Locks',
    map: 'old map',
    teachFirst: [{ id: 'locks' }],
    skills: [
      explainSkill,
      { id: 'read', label: 'Read', level: 4 },
      { id: 'write', label: 'Write', level: 5 },
      { id: 'retry', label: 'Retry', level: null },
    ],
  });
  expect(view).toMatchObject({
    map: [
      'Topic · Locks',
      '0 unaware · 1 heard of it · 2 can follow along · 3 can do with help',
      '4 can do independently · 5 can teach it / handle edge cases',
      'Locks [██░░░░░░░░]  1/5  <- current focus',
      'Read  [████████░░]  4/5  * independent',
      'Write [██████████]  5/5  * independent',
      'Retry [░░░░░░░░░░]  not checked',
    ].join('\n'),
  });
});
