import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { loadContentFromDirectory } from '../course/load.js';
import {
  getPlacementRun,
  placementNext,
  startPlacement,
} from '../placement/diagnostic-commands.js';
import { memoryStore } from '../store/memory-store.js';
import { SkillDiagnosticError, saveSkillDiagnostic, updateSkillEvidence } from './commands.js';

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

  const raised = await updateSkillEvidence(store, 'learner', now, {
    diagnosticId: saved.diagnosticId,
    probes: [{ skillIds: ['edge'], demonstrates: 4, result: 'correct', help: 'none' }],
  });
  expect(raised.skills.find((skill) => skill.id === 'edge')?.level).toBe(4);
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
  expect(practiced.skills.find((skill) => skill.id === 'apply')?.level).toBe(2);
});
