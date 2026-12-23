import { expect, test } from 'vitest';
import { initialMastery } from '../memory/types.js';
import {
  formatSkillMap,
  gaugeProbes,
  gaugeSkills,
  masterySkillLevel,
  type SkillProbe,
  skillBar,
  startingKnowledge,
  teachFirst,
  topicSkillLevel,
} from './gauge.js';

function probe(
  overrides: Partial<SkillProbe> & Pick<SkillProbe, 'result' | 'demonstrates'>,
): SkillProbe {
  return {
    skillIds: ['skill'],
    help: 'none',
    phase: 'diagnostic',
    ...overrides,
  };
}

test('a skill map uses a 10-cell bar and the 0-5 labels', () => {
  expect(skillBar(1)).toBe('██░░░░░░░░');
  expect(
    formatSkillMap('activation functions', [{ label: 'activation functions', level: 1 }]),
  ).toBe(
    [
      'Topic · activation functions',
      '0 unaware · 1 heard of it · 2 can follow along · 3 can do with help · 4 can do independently · 5 can teach it',
      'activation functions [██░░░░░░░░] 1/5 heard of it',
    ].join('\n'),
  );
});

test('diagnostic misses cap higher guesses, and a raise needs a second delayed success', () => {
  const skills = [{ id: 'relu', label: 'ReLU' }];
  const diagnostic = gaugeSkills(skills, [
    probe({ skillIds: ['relu'], demonstrates: 2, result: 'incorrect' }),
    probe({ skillIds: ['relu'], demonstrates: 4, result: 'correct' }),
  ]);
  expect(diagnostic[0]?.level).toBe(1);
  expect(diagnostic[0]?.teachingMode).toBe('explain');

  const sameDay = gaugeSkills(skills, [
    probe({ skillIds: ['relu'], demonstrates: 2, result: 'incorrect' }),
    probe({ skillIds: ['relu'], demonstrates: 4, result: 'correct' }),
    probe({
      skillIds: ['relu'],
      demonstrates: 4,
      result: 'correct',
      phase: 'practice',
      on: '2026-06-01',
    }),
    probe({
      skillIds: ['relu'],
      demonstrates: 4,
      result: 'correct',
      phase: 'practice',
      on: '2026-06-01',
    }),
  ]);
  expect(sameDay[0]?.level).toBe(1);
  expect(sameDay[0]?.pendingLevel).toBe(4);
  expect(diagnostic[0]?.pendingLevel).toBeUndefined();

  const earned = gaugeSkills(skills, [
    probe({ skillIds: ['relu'], demonstrates: 2, result: 'incorrect' }),
    probe({ skillIds: ['relu'], demonstrates: 4, result: 'correct' }),
    probe({
      skillIds: ['relu'],
      demonstrates: 4,
      result: 'correct',
      phase: 'practice',
      on: '2026-06-01',
    }),
    probe({
      skillIds: ['relu'],
      demonstrates: 4,
      result: 'correct',
      phase: 'review',
      spaced: true,
      on: '2026-06-08',
    }),
  ]);
  expect(earned[0]?.level).toBe(4);
  expect(earned[0]?.pendingLevel).toBeUndefined();
  expect(earned[0]?.teachingMode).toBe('socratic');
});

test('teachFirst puts banked same-day practice after unpracticed weak skills', () => {
  const skills = [
    { id: 'relu', label: 'ReLU' },
    { id: 'softmax', label: 'Softmax' },
    { id: 'gelu', label: 'GELU' },
  ];
  const gauged = gaugeSkills(skills, [
    probe({ skillIds: ['relu'], demonstrates: 2, result: 'incorrect' }),
    probe({ skillIds: ['softmax'], demonstrates: 2, result: 'incorrect' }),
    probe({ skillIds: ['gelu'], demonstrates: 2, result: 'unknown' }),
    probe({
      skillIds: ['relu'],
      demonstrates: 3,
      result: 'correct',
      phase: 'practice',
      on: '2026-06-01',
    }),
  ]);
  expect(gauged.find((skill) => skill.id === 'relu')?.pendingLevel).toBe(3);
  expect(teachFirst(gauged).map((skill) => skill.id)).toEqual(['gelu', 'softmax', 'relu']);
});

test('help cannot award an independent or teaching level', () => {
  expect(
    gaugeProbes([
      probe({
        demonstrates: 5,
        result: 'correct',
        help: 'explanation',
        phase: 'practice',
        on: '2026-06-01',
      }),
      probe({
        demonstrates: 2,
        result: 'correct',
        phase: 'review',
        spaced: true,
        on: '2026-06-02',
      }),
    ]),
  ).toBe(2);
  expect(
    gaugeProbes([
      probe({
        demonstrates: 4,
        result: 'correct',
        help: 'hint',
        phase: 'practice',
        on: '2026-06-01',
      }),
      probe({
        demonstrates: 3,
        result: 'correct',
        phase: 'review',
        spaced: true,
        on: '2026-06-02',
      }),
    ]),
  ).toBe(3);
  expect(gaugeProbes([probe({ demonstrates: 5, result: 'correct' })])).toBe(5);
  expect(gaugeProbes([probe({ demonstrates: 2, result: 'unknown' })])).toBe(0);
});

test('a later unaided miss or a poor review lowers a level by one', () => {
  expect(
    gaugeProbes([
      probe({ demonstrates: 4, result: 'correct' }),
      probe({ demonstrates: 4, result: 'incorrect', phase: 'review', spaced: true }),
    ]),
  ).toBe(3);
  expect(
    gaugeSkills(
      [{ id: 'relu', label: 'ReLU' }],
      [
        probe({ skillIds: ['relu'], demonstrates: 4, result: 'correct' }),
        probe({ skillIds: ['relu'], demonstrates: 2, result: 'incorrect', phase: 'review' }),
      ],
    )[0]?.teachingMode,
  ).toBe('faded');
});

test('starting knowledge names strong and weak sub-skills', () => {
  const text = startingKnowledge('shapes', [
    { label: 'ReLU', level: 4 },
    { label: 'Softmax', level: 1 },
    { label: 'GELU', level: null },
  ]);
  expect(text).toContain('ReLU (4/5)');
  expect(text).toContain('Softmax (1/5)');
  expect(text).toContain('GELU');
});

test('course levels come from demonstrated mastery and stay below 5', () => {
  const seen = { ...initialMastery('vectors', 'conceptual'), state: 'introduced' as const };
  const independent = { ...initialMastery('vectors', 'conceptual'), state: 'retained' as const };
  const oneAttempt = {
    ...initialMastery('vectors', 'conceptual'),
    attempts: [
      {
        attemptId: 'attempt-1',
        exerciseId: 'exercise-1',
        correct: 1,
        credit: 1,
        hintsUsed: 0,
        attemptNo: 1,
        mode: 'practice' as const,
        itemRole: 'practice' as const,
        gradedBy: 'deterministic' as const,
        independent: true,
        createdAt: '2026-06-01T00:00:00.000Z',
      },
    ],
  };
  expect(masterySkillLevel(seen)).toBe(1);
  expect(masterySkillLevel(independent)).toBe(4);
  expect(masterySkillLevel(oneAttempt)).toBe(4);
  expect(topicSkillLevel([independent], ['conceptual', 'math'])).toBe(2);
  expect(
    topicSkillLevel([independent, { ...independent, dimension: 'math' }], ['conceptual', 'math']),
  ).toBe(4);
});
