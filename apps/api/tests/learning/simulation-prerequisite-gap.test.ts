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

test('gap learner reviews the selected prerequisite before completing the affected lesson', async () => {
  const report = await simulateLearners(httpPostgresDriver(db), await loadContentFixture(), {
    profiles: ['gap'],
    // Two weeks cover the prerequisite flag, review, and affected lesson completion.
    days: 14,
    courseIds: ['maths-for-ml', 'ml-foundations'],
  });
  const gap = report.profiles[0];
  const prerequisiteId = gap?.scenarioTarget?.prerequisiteId;
  expect(gap?.violationCounts.P12).toBe(0);
  expect(gap?.remediation.totals.noProgressHalts).toBeGreaterThanOrEqual(1);
  const affectedLesson = gap?.remediation.gapTimeline?.find(
    (timeline) =>
      timeline.flagsOpened.some((event) => event.prerequisiteId === prerequisiteId) &&
      timeline.completionDays.length > 0,
  );
  expect(affectedLesson).toBeDefined();
  const reviewedDay = affectedLesson?.prereqsReviewed.find(
    (event) => event.prerequisiteId === prerequisiteId,
  )?.day;
  expect(reviewedDay).toBeDefined();
  expect(reviewedDay).toBeLessThanOrEqual(affectedLesson?.completionDays[0] ?? 0);
}, 240_000);
