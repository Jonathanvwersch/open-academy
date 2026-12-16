import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { loadContentFromDirectory } from '../course/load.js';
import {
  getPlacementRun,
  placementNext,
  startPlacement,
} from '../placement/diagnostic-commands.js';
import { memoryStore } from '../store/memory-store.js';
import {
  readSkillMap,
  SkillDiagnosticError,
  saveSkillDiagnostic,
  updateSkillEvidence,
} from './commands.js';
import { applySpacedReview } from './review.js';

const content = loadContentFromDirectory(
  fileURLToPath(new URL('../../../../tests/fixtures/content', import.meta.url)),
);

const skills = [
  { id: 'name', label: 'Name the idea' },
  { id: 'follow', label: 'Follow a step' },
  { id: 'apply', label: 'Apply it', topicId: 'vectors' },
  { id: 'edge', label: 'Edge cases' },
];

const probes = [
  {
    skillIds: ['name', 'follow'],
    demonstrates: 2 as const,
    result: 'correct' as const,
    help: 'none' as const,
  },
  {
    skillIds: ['edge'],
    demonstrates: 2 as const,
    result: 'unknown' as const,
    help: 'none' as const,
  },
  {
    skillIds: ['apply'],
    demonstrates: 4 as const,
    result: 'correct' as const,
    help: 'none' as const,
  },
];

test('a diagnostic returns an honest map and seeds placement for linked topics', async () => {
  const store = memoryStore();
  const now = new Date('2026-06-01T12:00:00Z');
  const saved = await saveSkillDiagnostic(store, 'learner', now, {
    topic: 'Vectors',
    skills,
    probes,
    complete: true,
  });
  expect(saved.map).toContain('Apply it');
  expect(saved.map).toContain('[████████░░] 4/5 can do independently');
  expect(saved.map).toContain('Edge cases');
  expect(saved.map).toContain('0/5 unaware');
  expect(saved.teachFirst[0]?.id).toBe('edge');
  expect(saved.startingKnowledge).toContain('Apply it (4/5)');

  await expect(
    saveSkillDiagnostic(store, 'learner', now, {
      topic: 'Vectors',
      diagnosticId: saved.diagnosticId,
      probes: [
        {
          skillIds: ['apply'],
          demonstrates: 5,
          result: 'correct',
          help: 'explanation',
        },
      ],
    }),
  ).rejects.toBeInstanceOf(SkillDiagnosticError);

  const notYet = await updateSkillEvidence(store, 'learner', now, {
    diagnosticId: saved.diagnosticId,
    probes: [
      { skillIds: ['edge'], demonstrates: 4, result: 'correct', help: 'none', on: '2026-06-01' },
    ],
  });
  expect(notYet.skills.find((skill) => skill.id === 'edge')?.level).toBe(0);
  const raised = await updateSkillEvidence(store, 'learner', new Date('2026-06-08T12:00:00Z'), {
    diagnosticId: saved.diagnosticId,
    probes: [
      {
        skillIds: ['edge'],
        demonstrates: 4,
        result: 'correct',
        help: 'none',
        phase: 'review',
        spaced: true,
        on: '2026-06-08',
      },
    ],
  });
  expect(raised.skills.find((skill) => skill.id === 'edge')).toMatchObject({
    level: 4,
    previousLevel: 0,
    teachingMode: 'socratic',
  });
  expect(raised.guidance).toContain('Edge cases');

  const command = {
    userId: 'learner',
    timeZone: 'UTC',
    now: () => now,
    newId: () => 'placement-attempt',
    enableFsrsFuzz: false,
  };
  const started = await startPlacement(store, command, 'fixture-course', () => content);
  if (!('id' in started) || !started.id) throw new Error('Placement did not start');
  const run = await getPlacementRun(store, 'learner', started.id);
  if (!run) throw new Error('Missing placement run');
  expect(run.state).toMatchObject({
    known: expect.arrayContaining(['vectors']),
    skillLevels: { vectors: 4 },
  });
  const next = await placementNext(store, 'learner', run, await content);
  if (!next.complete) expect(next.exercise.concept).not.toBe('vectors');
});

test('a poor spaced review lowers a linked skill by one and records the change', async () => {
  const store = memoryStore();
  const saved = await saveSkillDiagnostic(store, 'learner', new Date('2026-06-01T12:00:00Z'), {
    topic: 'Vectors',
    skills,
    probes,
    complete: true,
  });
  await applySpacedReview(store, 'learner', 'vectors', 1, new Date('2026-06-08T12:00:00Z'));
  const map = await readSkillMap(store, 'learner', await content, {
    diagnosticId: saved.diagnosticId,
  });
  const apply = map.skills.find((skill) => skill.id === 'apply');
  expect(apply).toMatchObject({ level: 3, previousLevel: 4, teachingMode: 'faded' });
  expect(map.changes).toEqual([expect.objectContaining({ id: 'apply', from: 4, to: 3 })]);
});

test('a full practice history does not rewind an earned level', async () => {
  const store = memoryStore();
  const saved = await saveSkillDiagnostic(store, 'learner', new Date('2026-06-01T12:00:00Z'), {
    topic: 'Vectors',
    skills,
    probes,
    complete: true,
  });
  await updateSkillEvidence(store, 'learner', new Date('2026-06-01T12:10:00Z'), {
    diagnosticId: saved.diagnosticId,
    probes: [
      { skillIds: ['edge'], demonstrates: 4, result: 'correct', help: 'none', on: '2026-06-01' },
    ],
  });
  await updateSkillEvidence(store, 'learner', new Date('2026-06-08T12:00:00Z'), {
    diagnosticId: saved.diagnosticId,
    probes: [
      {
        skillIds: ['edge'],
        demonstrates: 4,
        result: 'correct',
        help: 'none',
        phase: 'review',
        spaced: true,
        on: '2026-06-08',
      },
    ],
  });
  const harderMiss = {
    skillIds: ['edge'],
    demonstrates: 5 as const,
    result: 'incorrect' as const,
    help: 'none' as const,
  };
  for (let batch = 0; batch < 4; batch += 1) {
    await updateSkillEvidence(store, 'learner', new Date('2026-06-09T12:00:00Z'), {
      diagnosticId: saved.diagnosticId,
      probes: Array.from({ length: 8 }, () => harderMiss),
    });
  }
  const map = await readSkillMap(store, 'learner', await content, {
    diagnosticId: saved.diagnosticId,
  });
  expect(map.skills.find((skill) => skill.id === 'edge')?.level).toBe(4);
});

test('an explanation during practice cannot jump a skill to level 5', async () => {
  const store = memoryStore();
  const saved = await saveSkillDiagnostic(store, 'learner', new Date('2026-06-01T12:00:00Z'), {
    topic: 'Shapes',
    skills,
    probes: [
      { skillIds: ['name'], demonstrates: 1, result: 'unknown', help: 'none' },
      { skillIds: ['follow'], demonstrates: 2, result: 'incorrect', help: 'none' },
      { skillIds: ['apply', 'edge'], demonstrates: 2, result: 'incorrect', help: 'none' },
    ],
    complete: true,
  });
  const practiced = await updateSkillEvidence(store, 'learner', new Date('2026-06-01T12:05:00Z'), {
    diagnosticId: saved.diagnosticId,
    probes: [{ skillIds: ['apply'], demonstrates: 5, result: 'correct', help: 'explanation' }],
  });
  expect(practiced.skills.find((skill) => skill.id === 'apply')?.level).toBe(1);
});
