import { expect, test } from 'vitest';
import { buildStreak } from '../progress/streak.js';
import { shiftLocalDate } from '../progress/xp.js';
import { memoryStore } from '../store/memory-store.js';
import { retainEvidence, skillActivityRuns, skillReviews, skillStudyDays } from './activity.js';
import { saveSkillDiagnostic } from './commands.js';
import type { SkillDiagnosticState } from './schema.js';

const skills = ['name', 'follow', 'apply', 'edge'].map((id) => ({ id, label: id }));
const answer = { skillIds: ['name'], demonstrates: 1, help: 'none', result: 'correct' } as const;
const practice = { ...answer, skillIds: ['name'], phase: 'practice' as const };
const startedAt = new Date('2026-03-02T03:00:00Z');
const zone = 'America/New_York';

test('legacy diagnostic dates use local start time and invalid or future answers earn no credit', () => {
  const runs = skillActivityRuns([
    {
      kind: 'skill_map',
      status: 'completed',
      startedAt,
      completedAt: startedAt,
      id: 'map',
      courseId: null,
      summary: {},
      state: {
        topic: 'Vectors',
        skills,
        complete: true,
        probes: [
          { ...answer, phase: 'diagnostic' },
          { ...practice, on: '2026-02-31' },
          { ...practice, on: '2026-03-02' },
          { ...practice, on: '2026-03-04', phase: 'review' },
        ],
      },
    },
  ]);
  expect(buildStreak([], '2026-03-03', skillStudyDays(runs, zone))).toMatchObject({
    current: 2,
    longest: 2,
    todayComplete: false,
  });
  expect(skillReviews(runs, '2026-03-03')).toMatchObject({ dueNow: 1, completed: 0 });
});

test('empty maps earn nothing and continuing a diagnostic preserves earlier answer dates', async () => {
  const store = memoryStore();
  const read = async () =>
    skillStudyDays(skillActivityRuns(await store.listDiagnosticRuns('a', {})), zone);
  const topic = 'Vectors';
  const { diagnosticId } = await saveSkillDiagnostic(
    store,
    'a',
    startedAt,
    { topic, skills },
    zone,
  );
  expect((await read()).size).toBe(0);
  await saveSkillDiagnostic(store, 'a', startedAt, { topic, diagnosticId, probes: [answer] }, zone);
  await saveSkillDiagnostic(
    store,
    'a',
    new Date('2026-03-02T06:00:00Z'),
    {
      topic,
      diagnosticId,
      probes: [answer, { ...answer, skillIds: ['follow'] }],
    },
    zone,
  );
  expect(await read()).toEqual(new Set(['2026-03-01', '2026-03-02']));
});

test('resuming a legacy diagnostic does not move earlier answers to today', async () => {
  const store = memoryStore();
  const topic = 'Vectors';
  const run = await store.insertDiagnosticRun('a', {
    kind: 'skill_map',
    courseId: null,
    status: 'active',
    startedAt,
    completedAt: null,
    summary: {},
    state: { topic, skills, complete: false, probes: [{ ...answer, phase: 'diagnostic' }] },
  });
  await saveSkillDiagnostic(
    store,
    'a',
    new Date('2026-03-04T12:00:00Z'),
    {
      topic,
      diagnosticId: run.id,
      probes: [answer, { ...answer, skillIds: ['apply'] }],
    },
    zone,
  );
  const runs = skillActivityRuns(await store.listDiagnosticRuns('a', {}));
  expect(skillStudyDays(runs, zone)).toEqual(new Set(['2026-03-01', '2026-03-04']));
});

test('rolling off the mastery window preserves days and one review per skill per day', () => {
  const state: SkillDiagnosticState = { topic: 'Vectors', skills, probes: [], complete: true };
  const probes = Array.from({ length: 32 }, (_, index) => ({
    ...practice,
    on: shiftLocalDate('2026-03-01', index),
  }));
  const saved = retainEvidence(state, [...probes, { ...practice, on: '2026-04-01', spaced: true }]);
  expect(saved.probes).toHaveLength(30);
  const runs = [{ id: 'map', startedAt, state: { ...state, ...saved } }];
  expect(skillStudyDays(runs, zone).size).toBe(32);
  expect(skillReviews(runs, '2026-04-01')).toEqual({
    practiced: 32,
    completed: 31,
    queue: [],
    dueNow: 0,
  });
});
