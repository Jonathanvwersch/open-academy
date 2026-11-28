import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadContentFromDirectory } from '@open-academy/engine/internal/course/load';
import { expect, test } from '@playwright/test';
import { env } from '../../apps/api/src/config.js';
import { createDb } from '../../apps/api/src/db/client.js';
import { sessionActivities, studySessions, users } from '../../apps/api/src/db/schema.js';

const db = createDb(env.TEST_DATABASE_URL);
const sessionStart = new Date('2026-01-01T12:00:00.000Z');
const content = loadContentFromDirectory(
  fileURLToPath(new URL('../fixtures/content', import.meta.url)),
);

test.afterAll(async () => {
  await db.$client.end();
});

test('shows multistep context and the current part on desktop and mobile', async ({
  page,
}, testInfo) => {
  const index = await content;
  const multistep = index.multistepsById.get('fixture-gradient-path');
  if (!multistep) throw new Error('Fixture multistep was not indexed');
  const firstPart = multistep.parts[0];
  const topicTitle = firstPart ? index.conceptsById.get(firstPart.concept)?.title : undefined;
  if (!topicTitle) throw new Error('Fixture multistep first part has no topic title');
  await db.delete(users);
  const [user] = await db
    .insert(users)
    .values({
      displayName: 'Multistep session E2E learner',
      timezone: 'UTC',
      startDate: '2026-01-01',
      prefs: { scheduleMinutes: 60 },
    })
    .returning();
  if (!user) throw new Error('Could not create E2E learner');
  const [session] = await db
    .insert(studySessions)
    .values({
      userId: user.id,
      kind: 'weekday',
      plannedMinutes: 30,
      status: 'active',
      startedAt: sessionStart,
    })
    .returning();
  if (!session) throw new Error('Could not create multistep session');
  await db.insert(sessionActivities).values({
    sessionId: session.id,
    idx: 0,
    kind: 'multistep',
    conceptId: null,
    exerciseIds: multistep.parts.map(({ exercise }) => exercise.id),
    plannedMinutes: 20,
    status: 'in_progress',
    progress: {},
    reason: { multistepId: multistep.id },
  });
  await page.route('**/api/**', (route) =>
    route.continue({
      headers: { ...route.request().headers(), 'x-now': sessionStart.toISOString() },
    }),
  );

  mkdirSync('test-results/screenshots/multistep', { recursive: true });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/session/${session.id}`);
  const sessionResponse = await page.request.get(`/api/sessions/${session.id}`);
  await expect(sessionResponse).toBeOK();
  const sessionPayload = await sessionResponse.json();
  expect(sessionPayload.activities[0]).not.toHaveProperty('reason');
  expect(sessionPayload.activities[0].multistepId).toBe(multistep.id);
  await expect(page.getByRole('heading', { name: multistep.title })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: topicTitle })).toBeVisible();
  const questionCard = page.getByTestId('session-exercise');
  await expect(questionCard).toBeVisible();
  await expect(questionCard.getByText('Part 1 of 3', { exact: true })).toBeVisible();
  await expect(questionCard.getByText('Question 1 of 3', { exact: true })).toHaveCount(0);
  const contextWord = multistep.context.match(/[A-Za-z]{4,}/)?.[0];
  if (!contextWord) throw new Error('Fixture multistep context is empty');
  await expect(page.getByText(new RegExp(contextWord, 'i')).first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'View full lesson' })).toHaveAttribute(
    'href',
    new RegExp(`/lessons/${multistep.parts[0]?.concept}`),
  );
  await page.screenshot({
    path: 'test-results/screenshots/multistep/desktop.png',
    fullPage: true,
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.getByRole('heading', { level: 2, name: topicTitle })).toBeVisible();
  await expect(questionCard.getByText('Part 1 of 3', { exact: true })).toBeVisible();
  const context = page.getByText('Problem context', { exact: true });
  await expect(context).toBeVisible();
  await context.click();
  await expect(page.locator('details').getByText(new RegExp(contextWord, 'i'))).toBeVisible();
  await page.screenshot({
    path: 'test-results/screenshots/multistep/mobile.png',
    fullPage: true,
  });

  await page.getByLabel('Your answer').fill('0');
  await questionCard.getByRole('button', { name: 'Submit answer' }).click();
  await expect(page.getByText('Not quite', { exact: true })).toBeVisible();
  await questionCard.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(questionCard.getByText('Part 2 of 3', { exact: true })).toBeVisible();
  await expect(page.getByTestId('exercise-prompt')).toContainText(
    'second component of the gradient',
  );

  await page.reload();
  await expect(questionCard.getByText('Part 2 of 3', { exact: true })).toBeVisible();
  await expect(page.getByTestId('exercise-prompt')).toContainText(
    'second component of the gradient',
  );

  await page.getByLabel('Your answer').fill('6');
  await questionCard.getByRole('button', { name: 'Submit answer' }).click();
  await expect(page.getByText('Correct', { exact: true })).toBeVisible();
  await questionCard.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(questionCard.getByText('Part 3 of 3', { exact: true })).toBeVisible();

  await page.getByLabel('Your answer').fill('-1');
  await questionCard.getByRole('button', { name: 'Submit answer' }).click();
  await expect(page.getByText('Correct', { exact: true })).toBeVisible();
  const completedResponse = await page.request.get(`/api/sessions/${session.id}`);
  await expect(completedResponse).toBeOK();
  const completedPayload = await completedResponse.json();
  expect(completedPayload.activities[0]).toMatchObject({
    kind: 'multistep',
    status: 'completed',
    progress: {
      completedExerciseIds: multistep.parts.map(({ exercise }) => exercise.id),
    },
  });

  await testInfo.attach('multistep session id', {
    body: session.id,
    contentType: 'text/plain',
  });
});
