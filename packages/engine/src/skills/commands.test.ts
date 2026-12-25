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
  expect(notYet.skills.find((skill) => skill.id === 'edge')).toMatchObject({
    level: 0,
    pendingLevel: 4,
  });
  expect(notYet.changes).toEqual([]);
  expect(notYet.teachFirst[0]?.id).toBe('name');
  expect(notYet.guidance).toContain('progress is banked');
  expect(notYet.guidance).not.toMatch(/[:—–]/);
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
  expect(raised.skills.find((skill) => skill.id === 'edge')?.pendingLevel).toBeUndefined();
  expect(raised.guidance).toContain('Edge cases');
  const unchanged = await updateSkillEvidence(store, 'learner', new Date('2026-06-08T12:00:00Z'), {
    diagnosticId: saved.diagnosticId,
    probes: [{ skillIds: ['edge'], demonstrates: 4, result: 'correct', help: 'none' }],
  });
  expect(unchanged.changes).toEqual([]);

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

test('an omitted day uses the learner timezone and can raise a level on a later local day', async () => {
  const store = memoryStore();
  const saved = await saveSkillDiagnostic(store, 'learner', new Date('2026-06-01T12:00:00Z'), {
    topic: 'Vectors',
    skills,
    probes: [
      { skillIds: ['name'], demonstrates: 1, result: 'unknown', help: 'none' },
      { skillIds: ['follow'], demonstrates: 2, result: 'incorrect', help: 'none' },
      { skillIds: ['edge'], demonstrates: 2, result: 'incorrect', help: 'none' },
      { skillIds: ['apply'], demonstrates: 2, result: 'incorrect', help: 'none' },
    ],
    complete: true,
  });
  const first = await updateSkillEvidence(
    store,
    'learner',
    new Date('2026-06-02T06:00:00Z'),
    {
      diagnosticId: saved.diagnosticId,
      probes: [
        { skillIds: ['edge'], demonstrates: 4, result: 'correct', help: 'none', phase: 'practice' },
      ],
    },
    'America/Los_Angeles',
  );
  expect(first.skills.find((skill) => skill.id === 'edge')?.level).toBe(1);
  const raised = await updateSkillEvidence(
    store,
    'learner',
    new Date('2026-06-02T08:00:00Z'),
    {
      diagnosticId: saved.diagnosticId,
      probes: [
        {
          skillIds: ['edge'],
          demonstrates: 4,
          result: 'correct',
          help: 'none',
          phase: 'review',
          spaced: true,
        },
      ],
    },
    'America/Los_Angeles',
  );
  expect(raised.skills.find((skill) => skill.id === 'edge')?.level).toBe(4);
  expect(raised.changes).toEqual([expect.objectContaining({ id: 'edge', from: 1, to: 4 })]);
});

test('skill input errors name the id format and keep an in-progress map', async () => {
  const store = memoryStore();
  await expect(
    saveSkillDiagnostic(store, 'learner', new Date('2026-06-01T12:00:00Z'), {
      topic: 'Vectors',
      skills: [
        { id: 'Name the idea', label: 'Name' },
        { id: 'follow', label: 'Follow' },
        { id: 'apply', label: 'Apply' },
        { id: 'edge', label: 'Edge' },
      ],
    }),
  ).rejects.toThrow(/skills\.0\.id/);
  await expect(
    saveSkillDiagnostic(store, 'learner', new Date('2026-06-01T12:00:00Z'), {
      topic: 'Vectors',
      skills: [
        { id: 'Name the idea', label: 'Name' },
        { id: 'follow', label: 'Follow' },
        { id: 'apply', label: 'Apply' },
        { id: 'edge', label: 'Edge' },
      ],
    }),
  ).rejects.toThrow(/kebab-case/);

  const started = await saveSkillDiagnostic(store, 'learner', new Date('2026-06-01T12:00:00Z'), {
    topic: 'Vectors',
    skills,
    probes: [probes[0]],
  });
  expect(started.complete).toBe(false);
  await expect(
    updateSkillEvidence(store, 'learner', new Date('2026-06-01T13:00:00Z'), {
      diagnosticId: started.diagnosticId,
      probes: [{ skillIds: ['Not a skill'], demonstrates: 2, result: 'correct', help: 'none' }],
    }),
  ).rejects.toThrow(/Partial skill map/);
  await expect(
    updateSkillEvidence(store, 'learner', new Date('2026-06-01T13:00:00Z'), {
      diagnosticId: started.diagnosticId,
      probes: [{ skillIds: ['missing'], demonstrates: 2, result: 'correct', help: 'none' }],
    }),
  ).rejects.toThrow(/Use these sub-skill ids. name, follow, apply, edge/);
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

test('an unknown course tells the caller to use list_courses', async () => {
  await expect(
    readSkillMap(memoryStore(), 'learner', await content, { courseId: 'nonexistent-course-xyz' }),
  ).rejects.toMatchObject({
    message: 'Course not found. Use list_courses to find a course ID.',
  });
});

test('readSkillMap resolves uppercase, padded and active course IDs consistently', async () => {
  const store = memoryStore();
  const index = await content;
  const upper = await readSkillMap(store, 'learner', index, { courseId: 'FIXTURE-COURSE' });
  const padded = await readSkillMap(store, 'learner', index, { courseId: ' fixture-course ' });
  expect(upper.courseId).toBe('fixture-course');
  expect(upper.kind).toBe('course');
  expect(padded.courseId).toBe('fixture-course');
  const courseId = 'fixture-course';
  const active = await readSkillMap(store, 'learner', index, {}, courseId, true);
  expect(active).toMatchObject({ kind: 'empty', courseId, skills: [] });
  expect(active).toEqual(await readSkillMap(store, 'learner', index, { courseId }, null, true));
  expect(await readSkillMap(store, 'learner', index, {}, courseId)).toEqual(upper);
});

test('readSkillMap returns an empty map when no course or diagnostic is saved', async () => {
  const map = await readSkillMap(memoryStore(), 'learner', await content, {}, null);
  expect(map).toMatchObject({
    kind: 'empty',
    skills: [],
    teachFirst: [],
    map: '',
  });
  expect(map.guidance).toContain('skill diagnostic');
});

test('readSkillMap returns the latest standalone diagnostic when no course is active', async () => {
  const store = memoryStore();
  const index = await content;
  const first = await saveSkillDiagnostic(store, 'learner', new Date('2026-06-01T12:00:00Z'), {
    topic: 'Vectors',
    skills,
    probes,
    complete: true,
  });
  const latest = await saveSkillDiagnostic(store, 'learner', new Date('2026-06-02T12:00:00Z'), {
    topic: 'Matrices',
    skills,
    probes: [probes[0]],
  });
  const map = await readSkillMap(store, 'learner', index, {}, null);
  expect(map).toMatchObject({
    kind: 'diagnostic',
    diagnosticId: latest.diagnosticId,
    topic: 'Matrices',
    complete: false,
  });
  expect(map.diagnosticId).not.toBe(first.diagnosticId);
});

test('readSkillMap still prefers the active course over a standalone diagnostic', async () => {
  const store = memoryStore();
  await saveSkillDiagnostic(store, 'learner', new Date('2026-06-01T12:00:00Z'), {
    topic: 'Vectors',
    skills,
    probes,
    complete: true,
  });
  const map = await readSkillMap(store, 'learner', await content, {}, 'fixture-course');
  expect(map).toMatchObject({ kind: 'course', courseId: 'fixture-course' });
});

test('readSkillMap keeps explicit lookup errors for a missing diagnostic, topic, or course', async () => {
  const store = memoryStore();
  const index = await content;
  await expect(
    readSkillMap(store, 'learner', index, { diagnosticId: 'missing' }, null),
  ).rejects.toMatchObject({ message: 'Skill diagnostic not found.' });
  await expect(
    readSkillMap(store, 'learner', index, { topic: 'Missing topic' }, null),
  ).rejects.toMatchObject({ message: 'No skill diagnostic for that topic.' });
  await expect(
    readSkillMap(store, 'learner', index, { courseId: 'nonexistent-course-xyz' }, null),
  ).rejects.toMatchObject({
    message: 'Course not found. Use list_courses to find a course ID.',
  });
});

test.each(['unknown', 'incorrect'])(
  'teach immediately after one or two %s answers',
  async (result) => {
    const now = new Date();
    const miss = { skillIds: ['edge'], demonstrates: 2, result, help: 'none' };
    for (const answers of [[miss], [miss, miss]]) {
      const store = memoryStore();
      const saved = await saveSkillDiagnostic(store, 'learner', now, {
        topic: 'Vectors',
        skills,
        probes: answers,
        complete: answers.length === 2,
      });
      expect(saved).toMatchObject({
        complete: true,
        phase: 'teaching',
        questionsAsked: answers.length,
        teachNowSkillId: 'edge',
      });
      expect(saved.probes).toBeUndefined();
      expect(saved.skills[0]?.level).toBeNull();
      expect(saved.skills[3]).toMatchObject({
        level: result === 'unknown' ? 0 : 1,
        teachingMode: 'explain',
      });
      const diagnosticId = saved.diagnosticId;
      const practiced = await updateSkillEvidence(store, 'learner', now, {
        diagnosticId,
        probes: answers,
      });
      const reopened = await readSkillMap(store, 'learner', await content, { diagnosticId });
      for (const map of [saved, practiced, reopened]) {
        expect(map.guidance).toContain('Stop quizzing');
        expect(map.guidance).toContain('worked example');
        expect(map.guidance).not.toMatch(/[:—]|next question/);
        expect(map.teachFirst[0]?.id).toBe('edge');
      }
    }
  },
);

test('short diagnostics with a success still require more evidence', async () => {
  for (const answers of [[], probes.slice(0, 1), probes.slice(0, 2)]) {
    await expect(
      saveSkillDiagnostic(memoryStore(), 'learner', new Date(), {
        topic: 'Vectors',
        skills,
        probes: answers,
        complete: true,
      }),
    ).rejects.toThrow(/3 to 5/);
  }
});

test('a miss takes priority over banked progress until the next success', async () => {
  const store = memoryStore();
  const now = new Date();
  const { diagnosticId } = await saveSkillDiagnostic(store, 'learner', now, {
    topic: 'Vectors',
    skills,
    probes,
    complete: true,
  });
  const answer = { skillIds: ['edge'], demonstrates: 3, result: 'correct', help: 'none' };
  const record = (result: string) =>
    updateSkillEvidence(store, 'learner', now, { diagnosticId, probes: [{ ...answer, result }] });
  await record('correct');
  const missed = await record('incorrect');
  expect(missed.teachFirst[0]?.id).toBe('edge');
  expect(missed.guidance).toContain('Stop quizzing');
  expect((await record('correct')).guidance).toContain('progress is banked');
});

test('two consecutive misses after an easy success end the check', async () => {
  const saved = await saveSkillDiagnostic(memoryStore(), 'learner', new Date(), {
    topic: 'Vectors',
    skills,
    probes: [probes[0], probes[1], { ...probes[1], result: 'incorrect' }],
  });
  expect(saved).toMatchObject({ complete: true, phase: 'teaching', teachNowSkillId: 'edge' });
});

test('a hard miss at level four preserves Socratic teaching', async () => {
  const store = memoryStore();
  const now = new Date();
  const { diagnosticId } = await saveSkillDiagnostic(store, 'learner', now, {
    topic: 'Vectors',
    skills,
    probes,
    complete: true,
  });
  const result = await updateSkillEvidence(store, 'learner', now, {
    diagnosticId,
    probes: [{ skillIds: ['apply'], demonstrates: 5, result: 'incorrect', help: 'none' }],
  });
  expect(result.teachNowSkillId).toBeUndefined();
  expect(result.skills[2]).toMatchObject({ level: 4, teachingMode: 'socratic' });
});
