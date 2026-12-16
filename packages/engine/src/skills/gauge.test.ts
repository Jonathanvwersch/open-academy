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
      'Topic: activation functions',
      '0 unaware · 1 heard of it · 2 can follow along · 3 can do with help · 4 can do independently · 5 can teach it',
      'activation functions [██░░░░░░░░] 1/5 heard of it',
    ].join('\n'),
  );
});

test('diagnostic misses cap higher guesses, and later practice can raise the level', () => {
  const skills = [{ id: 'relu', label: 'ReLU' }];
  const diagnostic = gaugeSkills(skills, [
    probe({ skillIds: ['relu'], demonstrates: 2, result: 'incorrect' }),
    probe({ skillIds: ['relu'], demonstrates: 4, result: 'correct' }),
  ]);
  expect(diagnostic[0]?.level).toBe(1);

  const taught = gaugeSkills(skills, [
    probe({ skillIds: ['relu'], demonstrates: 2, result: 'incorrect' }),
    probe({ skillIds: ['relu'], demonstrates: 4, result: 'correct' }),
    probe({ skillIds: ['relu'], demonstrates: 4, result: 'correct', phase: 'practice' }),
  ]);
  expect(taught[0]?.level).toBe(4);
});

test('help cannot award an independent or teaching level', () => {
  expect(
    gaugeProbes([
      probe({ demonstrates: 5, result: 'correct', help: 'explanation', phase: 'practice' }),
    ]),
  ).toBe(2);
  expect(
    gaugeProbes([probe({ demonstrates: 4, result: 'correct', help: 'hint', phase: 'practice' })]),
  ).toBe(3);
  expect(gaugeProbes([probe({ demonstrates: 5, result: 'correct' })])).toBe(5);
  expect(gaugeProbes([probe({ demonstrates: 2, result: 'unknown' })])).toBe(0);
});

test('a later unaided miss lowers an independent level', () => {
  expect(
    gaugeProbes([
      probe({ demonstrates: 4, result: 'correct', phase: 'practice' }),
      probe({ demonstrates: 4, result: 'incorrect', phase: 'practice' }),
    ]),
  ).toBe(3);
});

test('starting knowledge names strong and weak sub-skills', () => {
  const text = startingKnowledge('shapes', [
    { id: 'relu', label: 'ReLU', level: 4, labelText: 'can do independently' },
    { id: 'softmax', label: 'Softmax', level: 1, labelText: 'heard of it' },
    { id: 'gelu', label: 'GELU', level: null, labelText: 'not checked' },
  ]);
  expect(text).toContain('ReLU (4/5)');
  expect(text).toContain('Softmax (1/5)');
  expect(text).toContain('GELU');
});

test('course levels come from demonstrated mastery and stay below 5', () => {
  const seen = { ...initialMastery('vectors', 'conceptual'), state: 'introduced' as const };
  const independent = { ...initialMastery('vectors', 'conceptual'), state: 'retained' as const };
  expect(masterySkillLevel(seen)).toBe(1);
  expect(masterySkillLevel(independent)).toBe(4);
  expect(topicSkillLevel([independent], ['conceptual', 'math'])).toBe(2);
  expect(
    topicSkillLevel([independent, { ...independent, dimension: 'math' }], ['conceptual', 'math']),
  ).toBe(4);
});
