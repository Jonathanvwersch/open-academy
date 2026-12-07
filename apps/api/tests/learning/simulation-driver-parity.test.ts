import { directMemoryDriver } from '@open-academy/engine/internal/simulator/memory-driver';
import type { SimulationProfile } from '@open-academy/engine/internal/simulator/profiles';
import { simulateLearners } from '@open-academy/engine/internal/simulator/simulator';
import { afterAll, expect, test } from 'vitest';
import { httpPostgresDriver } from '../../scripts/learner-simulation-http-driver.js';
import { env } from '../../src/config.js';
import { createDb } from '../../src/db/client.js';
import { loadContentFixture } from '../content-test-utils.js';

const db = createDb(env.TEST_DATABASE_URL);

afterAll(async () => {
  await db.$client.end();
});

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

test('the HTTP driver and a second HTTP run match the direct driver over 10 days', async () => {
  const content = await loadContentFixture();
  const options = {
    profiles: ['average', 'struggling'] as SimulationProfile[],
    days: 10,
    courseIds: ['maths-for-ml'],
  };
  const first = await simulateLearners(httpPostgresDriver(db), content, options);
  const second = await simulateLearners(httpPostgresDriver(db), content, options);
  const direct = await simulateLearners(directMemoryDriver, content, options);

  for (const profile of first.profiles) {
    expect(
      profile.violationCounts.P28,
      JSON.stringify(
        profile.violations
          .filter(({ invariant }) => invariant === 'P28')
          .map(({ details }) => details),
      ),
    ).toBe(0);
    expect(profile.p28.successfulReviewsChecked).toBeGreaterThan(0);
  }
  const struggling = first.profiles.find(({ profile }) => profile === 'struggling');
  expect(struggling?.dailyStats.some((stats) => stats.reviews > 0)).toBe(true);
  expect(first.profiles.some((profile) => profile.p28.topicsBelowOne > 0)).toBe(true);
  expect(first.profiles.some((profile) => profile.p28.topicsAboveOne > 0)).toBe(true);
  expect(first.profiles.some((profile) => profile.p28.slowTargetsGated > 0)).toBe(true);

  expect(JSON.stringify(stripWallClockFields(second))).toBe(
    JSON.stringify(stripWallClockFields(first)),
  );
  expect(JSON.stringify(stripWallClockFields(direct))).toBe(
    JSON.stringify(stripWallClockFields(first)),
  );
}, 180_000);
