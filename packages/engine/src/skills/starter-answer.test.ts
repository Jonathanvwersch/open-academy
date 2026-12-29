import { expect, test } from 'vitest';
import { memoryStore } from '../store/memory-store.js';
import { saveSkillDiagnostic } from './commands.js';

test.each([true, false])(
  'starter practice reuses the topic map with complete %s',
  async (complete) => {
    const store = memoryStore();
    const now = new Date('2026-06-01T12:00:00Z');
    const skills = ['nodes', 'topics', 'messages', 'services'].map((id) => ({ id, label: id }));
    const saved = await saveSkillDiagnostic(store, 'learner', now, {
      topic: 'ROS 2',
      skills,
      complete,
      probes: skills.slice(0, 3).map(({ id }) => ({
        skillIds: [id],
        demonstrates: id === 'nodes' ? 2 : 4,
        result: 'correct',
        help: 'none',
      })),
    });
    const practice = (skillId: string) =>
      saveSkillDiagnostic(store, 'learner', now, {
        topic: 'ros 2',
        starterAnswer: { skillId, result: 'correct', help: 'explanation' },
      });
    await expect(practice('different')).rejects.toThrow(/sub-skills/);
    const updated = await practice('services');
    expect(updated).toMatchObject({ diagnosticId: saved.diagnosticId, complete, topic: 'ROS 2' });
    expect(updated.skills[1]).toMatchObject({ id: 'topics', level: 4 });
    const runs = await store.listDiagnosticRuns('learner', {});
    expect(runs).toHaveLength(1);
    expect(runs[0]?.state).toMatchObject({
      probes: expect.arrayContaining([
        expect.objectContaining({ skillIds: ['services'], phase: 'practice', help: 'explanation' }),
      ]),
    });
  },
);
