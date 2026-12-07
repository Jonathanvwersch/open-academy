import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { loadContentFromDirectory } from '../course/load.js';
import { directMemoryDriver } from './memory-driver.js';
import type { SimulationProfile } from './profiles.js';
import { simulateLearners } from './simulator.js';

const contentDirectory = fileURLToPath(new URL('../../../../content', import.meta.url));

function stripWallClockFields(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripWallClockFields);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(
        ([key]) =>
          !['generatedAt', 'duration', 'durationMs', 'elapsedMs', 'runtimeMs'].includes(key),
      )
      .map(([key, entry]) => [key, stripWallClockFields(entry)]),
  );
}

test('two direct 15-day runs from the same seed produce byte-identical reports', async () => {
  const content = await loadContentFromDirectory(contentDirectory);
  const options = {
    profiles: ['average', 'struggling'] as SimulationProfile[],
    days: 15,
    courseIds: ['maths-for-ml'],
  };
  const first = await simulateLearners(directMemoryDriver, content, options);
  const second = await simulateLearners(directMemoryDriver, content, options);

  for (const profile of first.profiles) {
    expect(
      Object.entries(profile.violationCounts).filter(([, count]) => count > 0),
      JSON.stringify(profile.violations.map(({ invariant, details }) => ({ invariant, details }))),
    ).toEqual([]);
    expect(profile.p28.successfulReviewsChecked).toBeGreaterThan(0);
    expect(profile.totals.activityPenalties).toBe(0);
  }
  expect(first.profiles.some((profile) => profile.p28.topicsBelowOne > 0)).toBe(true);
  expect(first.profiles.some((profile) => profile.p28.topicsAboveOne > 0)).toBe(true);
  expect(first.profiles.some((profile) => profile.p28.slowTargetsGated > 0)).toBe(true);
  expect(JSON.stringify(stripWallClockFields(second))).toBe(
    JSON.stringify(stripWallClockFields(first)),
  );
}, 120_000);
