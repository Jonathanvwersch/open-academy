import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { loadContentFromDirectory } from '../course/load.js';
import { createEngine } from '../engine/create-engine.js';
import { memoryStore } from '../store/memory-store.js';

it('rolls back submission, progress and mastery together if the event write fails', async () => {
  const content = await loadContentFromDirectory(
    fileURLToPath(new URL('../../../../tests/fixtures/content', import.meta.url)),
  );
  const store = memoryStore();
  const owner = 'project-learner';
  const engine = createEngine({
    content: async () => content,
    store: {
      ...store,
      transaction: (fn) =>
        store.transaction((tx) =>
          fn({
            ...tx,
            addMasteryEvent: async () => {
              throw new Error('event write failed');
            },
          }),
        ),
    },
  });
  const learner = engine.learner({
    id: owner,
    timeZone: 'UTC',
    now: () => new Date('2026-01-01T12:00Z'),
    random: () => 0.5,
  });
  await expect(
    learner.submitProjectResults({
      id: 'linreg-numpy',
      body: {
        project: 'linreg-numpy',
        version: 1,
        tests: [{ id: 'test-predict', passed: true, message: 'ok' }],
        metrics: { 'validation-mse': 0.1 },
        generated_at: '2026-01-01T12:00Z',
      },
    }),
  ).rejects.toThrow('event write failed');
  expect(await store.listProjectSubmissions(owner)).toEqual([]);
  expect(await store.listProjectProgress(owner)).toEqual([]);
  expect(await store.listMastery(owner)).toEqual([]);
  expect(await store.listMasteryEvents(owner)).toEqual([]);
});
