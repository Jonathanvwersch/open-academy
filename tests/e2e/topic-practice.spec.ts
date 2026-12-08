import { mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { LessonSchema } from '@open-academy/engine/internal/course/schemas';
import { expect, test } from '@playwright/test';
import { eq } from 'drizzle-orm';
import { parse } from 'yaml';
import { env } from '../../apps/api/src/config.js';
import { createDb } from '../../apps/api/src/db/client.js';
import { lessonProblems, lessonRuns, users } from '../../apps/api/src/db/schema.js';
import { screenshot } from './diagnostic-screenshot.js';
import { currentRun, resetLessonRunnerLearner } from './lesson-runner-fixture.js';

const db = createDb(env.TEST_DATABASE_URL);
test.afterAll(() => db.$client.end());

test('learner can re-practise a completed topic without losing progress', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await resetLessonRunnerLearner();
  const [learner] = await db.select({ id: users.id }).from(users);
  if (!learner) throw new Error('Could not find the test learner');
  const userId = learner.id;
  const contentDir = process.env.PLAYWRIGHT_CONTENT_DIR ?? 'tests/fixtures/content';
  const authored = contentDir === 'content';
  const conceptId = authored ? 'what-is-ml' : 'vectors';
  const lessonPath = `/lessons/${conceptId}`;
  const topicTitle = authored
    ? 'What machine learning is, and how this course fits together'
    : 'Vectors';
  const lesson = LessonSchema.parse(
    parse(await readFile(`${contentDir}/lessons/${conceptId}.yaml`, 'utf8')),
  );
  if (!('knowledge_points' in lesson)) throw new Error('Expected a knowledge-point lesson');
  const points = lesson.knowledge_points;
  if (!points?.length) throw new Error('Expected points to practise');
  const screenshotDir = `test-results/screenshots/topic-practice/${conceptId}`;
  mkdirSync(screenshotDir, { recursive: true });
  await page.goto(lessonPath);
  const initialButton = page.getByRole('button', { name: 'Practise this topic', exact: true });
  await expect(initialButton).toBeVisible();
  const initialBounds = await initialButton.boundingBox();
  const completedAt = new Date('2026-01-01T10:10:00.000Z');
  const [run] = await db
    .insert(lessonRuns)
    .values({
      userId,
      conceptId,
      status: 'completed',
      completedAt,
      quizPassedAt: completedAt,
    })
    .returning();
  if (!run) throw new Error('Could not seed the completed lesson');
  await db.insert(lessonProblems).values(
    points.flatMap(({ id, problems }) =>
      problems.slice(0, 2).map((exerciseId, position) => ({
        runId: run.id,
        knowledgePointId: id,
        round: 1,
        position: position + 1,
        exerciseId,
        servedAt: completedAt,
        answeredAt: completedAt,
        correct: 1,
      })),
    ),
  );

  await page.reload();
  const title = page.getByRole('heading', { name: topicTitle, exact: true });
  const complete = page.getByText('Topic Complete', { exact: true });
  const practiceButton = page.getByRole('button', { name: 'Re-practice topic', exact: true });
  await expect(complete).toBeVisible();
  await expect(page.getByRole('button', { name: 'Restart topic', exact: true })).toHaveCount(0);
  const [courseBounds, titleBounds, practiceBounds] = await Promise.all([
    page.getByTestId('lesson-course').boundingBox(),
    title.boundingBox(),
    practiceButton.boundingBox(),
  ]);
  if (!initialBounds || !courseBounds || !titleBounds || !practiceBounds) {
    throw new Error('Topic header should be visible');
  }
  expect(practiceBounds.width).toBe(initialBounds.width);
  expect(practiceBounds.height).toBe(initialBounds.height);
  expect(practiceBounds.y + practiceBounds.height / 2).toBeCloseTo(
    courseBounds.y + courseBounds.height / 2,
  );
  expect(titleBounds.y).toBeGreaterThanOrEqual(practiceBounds.y + practiceBounds.height);
  expect(titleBounds.x + titleBounds.width).toBeGreaterThanOrEqual(
    practiceBounds.x + practiceBounds.width,
  );
  const introduction = authored
    ? page.getByRole('heading', { name: 'What is machine learning?', exact: true })
    : page.getByText(/^A robot, image, or model may need to track/);
  const [completeBounds, introBounds] = await Promise.all([
    complete.boundingBox(),
    introduction.boundingBox(),
  ]);
  if (!completeBounds || !introBounds) throw new Error('Topic status and text should be visible');
  expect(introBounds.y - (completeBounds.y + completeBounds.height)).toBeLessThanOrEqual(32);
  await screenshot(page, { path: `${screenshotDir}/complete-desktop.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(practiceButton).toBeVisible();
  const mobileHeader = page.getByTestId('mobile-app-header');
  const [toggleIcon, logo] = await Promise.all([
    mobileHeader.getByRole('button', { name: 'Open navigation' }).locator('svg').boundingBox(),
    mobileHeader.getByRole('link', { name: 'Open Academy home' }).locator('svg').boundingBox(),
  ]);
  if (!toggleIcon || !logo) throw new Error('Mobile navigation and wordmark should be visible');
  expect(toggleIcon.y + toggleIcon.height / 2).toBeCloseTo(logo.y + logo.height / 2);
  await expect(page.getByRole('button', { name: 'Open tutor', exact: true })).toHaveCount(0);
  await screenshot(page, { path: `${screenshotDir}/complete-mobile.png` });

  await practiceButton.click();
  const practice = page.getByRole('region', { name: 'Topic practice' });
  await expect(practice).toBeVisible();
  await expect(complete).toBeVisible();
  const pending = (await currentRun(page, conceptId)).pendingPracticeProblem;
  expect(pending.practiceOnly).toBe(true);
  const answer = await page.evaluate(async (id) => {
    const response = await fetch(`/api/test/lesson-problems/${id}/answer`);
    return (await response.json()).answer;
  }, pending.id);
  if (pending.exercise.type === 'mc') {
    for (const id of Array.isArray(answer) ? answer : [answer]) {
      await practice.locator(`[id="${pending.exercise.id}-${id}"]`).click();
    }
  } else {
    const value = typeof answer === 'object' && answer !== null ? answer.text : answer;
    await practice.getByLabel('Your answer').fill(String(value));
  }
  await practice.getByRole('button', { name: 'Submit answer' }).click();
  await expect(practice.getByRole('status')).toContainText('Correct');
  await practice.getByRole('button', { name: 'Another question' }).click();
  await expect(practice.getByRole('button', { name: 'Submit answer' })).toBeVisible();
  const next = (await currentRun(page, conceptId)).pendingPracticeProblem;
  expect(next.knowledgePointId).not.toBe(pending.knowledgePointId);
  await page.getByRole('button', { name: 'Back to topic', exact: true }).click();
  await expect(practice).toHaveCount(0);
  await expect(practiceButton).toBeVisible();
  await expect(complete).toBeVisible();
  await practiceButton.click();
  await expect(practice).toBeVisible();
  expect((await currentRun(page, conceptId)).pendingPracticeProblem.id).toBe(next.id);
  const [after] = await db.select().from(lessonRuns).where(eq(lessonRuns.id, run.id));
  expect(after).toMatchObject({ status: 'completed', completedAt, quizPassedAt: completedAt });
});
