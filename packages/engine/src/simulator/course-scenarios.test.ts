import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { init } from '../cli/init-command.js';
import { newLesson, newTopic } from '../cli/new-command.js';
import { loadContentFromDirectory } from '../course/load.js';
import { directMemoryDriver } from './memory-driver.js';
import { simulateLearners } from './simulator.js';

test('a chemistry pack exercises its own prerequisite and reports ineligible scenarios', async () => {
  const pack = await mkdtemp(join(tmpdir(), 'academy-chemistry-'));
  try {
    await init(pack, 'Chemistry');
    await newTopic('atoms', 'Atoms', {}, pack);
    await newLesson('atoms', pack);
    const options = { profiles: ['gap', 'graph-change'] as const, days: 30 };
    const simulate = async () =>
      simulateLearners(directMemoryDriver, await loadContentFromDirectory(pack), {
        ...options,
        profiles: [...options.profiles],
      });
    const single = await simulate();
    expect(single.skippedProfiles.map((entry) => entry.profile)).toEqual(options.profiles);

    await newTopic('molecules', 'Molecules', { requires: 'atoms' }, pack);
    await newLesson('molecules', pack);
    const report = await simulate();
    expect(report.skippedProfiles).toEqual([]);
    for (const profile of report.profiles) {
      expect(profile.scenarioTarget).toEqual({
        courseId: 'chemistry-basics',
        conceptId: 'molecules',
        prerequisiteId: 'atoms',
      });
    }
    const [gap, graph] = report.profiles;
    expect(
      gap?.remediation.remedialReviewsCompleted.some((event) => event.prerequisiteId === 'atoms'),
    ).toBe(true);
    expect(graph?.graphChangeDay).toBeGreaterThan(0);
  } finally {
    await rm(pack, { recursive: true, force: true });
  }
});
