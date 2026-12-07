import { mkdirSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';
import { eq } from 'drizzle-orm';
import { env } from '../../apps/api/src/config.js';
import { createDb } from '../../apps/api/src/db/client.js';
import { sessionActivities, studySessions, users, xpEvents } from '../../apps/api/src/db/schema.js';
import { screenshot } from './diagnostic-screenshot.js';

const db = createDb(env.TEST_DATABASE_URL);
const screenshotDir = 'test-results/screenshots/screenshots/shadcn';
const lessonCardScreenshotDir = 'test-results/screenshots/screenshots/lesson-cards';
const questionDotsScreenshotDir = 'test-results/screenshots/screenshots/question-dots';
const xpFinishScreenshotDir = 'test-results/screenshots/screenshots/xp-finish';
const lessonReviewScreenshotDir = 'test-results/screenshots/lesson-review';
mkdirSync(screenshotDir, { recursive: true });
mkdirSync(lessonCardScreenshotDir, { recursive: true });
mkdirSync(questionDotsScreenshotDir, { recursive: true });
mkdirSync(xpFinishScreenshotDir, { recursive: true });
mkdirSync(lessonReviewScreenshotDir, { recursive: true });
let userId = '';

test.beforeEach(async () => {
  await db.delete(users);
  const [user] = await db
    .insert(users)
    .values({
      displayName: 'Session cleanup E2E learner',
      timezone: 'UTC',
      startDate: '2026-01-01',
      prefs: { scheduleMinutes: 60 },
    })
    .returning();
  if (!user) throw new Error('Could not create E2E learner');
  userId = user.id;
});

test.afterAll(async () => {
  await db.$client.end();
});

async function createActivity(
  conceptId: string,
  exerciseIds: string | string[],
  kind: 'practice' | 'learn' = 'practice',
  progress?: Record<string, unknown>,
) {
  const [session] = await db
    .insert(studySessions)
    .values({
      userId,
      kind: 'weekday',
      plannedMinutes: 20,
      status: 'active',
      startedAt: new Date('2026-01-01T12:00:00.000Z'),
    })
    .returning();
  if (!session) throw new Error('Could not create E2E session');
  await db.insert(sessionActivities).values({
    sessionId: session.id,
    idx: 0,
    kind,
    conceptId,
    exerciseIds: Array.isArray(exerciseIds) ? exerciseIds : [exerciseIds],
    plannedMinutes: 10,
    status: 'in_progress',
    ...(progress ? { progress } : {}),
  });
  return session.id;
}

async function openExplainActivity(page: Page) {
  const sessionId = await createActivity('supervised-learning', 'sl-explain-setup', 'learn', {
    lessonRunnerContinued: true,
  });
  await page.goto(`/session/${sessionId}`);
  await expect(page.getByRole('heading', { name: 'Supervised learning' })).toBeVisible();
  return sessionId;
}

test('legacy session header links to a read-only lesson and returns with the result intact', async ({
  page,
}) => {
  const sessionId = await createActivity('vectors', 'vectors-magnitude');
  await page.goto(`/session/${sessionId}`);
  await expect(page.getByRole('heading', { name: 'Vectors' })).toBeVisible();
  await expect(page.getByText(/Activity \d+ of \d+ today/)).toHaveCount(0);
  await expect(page.getByRole('list', { name: 'Session timeline' })).toHaveCount(0);
  await expect(page.getByText(/About \d+ minutes remaining/)).toHaveCount(0);
  await expect(page.getByText('Review', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'View full lesson' })).toBeVisible();
  await screenshot(page, {
    path: `${screenshotDir}/legacy-practice-header.png`,
    fullPage: true,
  });

  await page.getByLabel('Your answer').fill('0');
  await page.getByRole('button', { name: 'Submit answer' }).click();
  await expect(page.getByText('Not quite', { exact: true })).toBeVisible();
  const questionText = (await page.getByTestId('exercise-prompt').textContent()) ?? '';
  expect(questionText.trim()).not.toBe('');
  await page.getByRole('link', { name: 'View full lesson' }).click();
  await expect(page).toHaveURL(new RegExp(`/lessons/vectors\\?from=${sessionId}`));
  await expect(page.getByRole('heading', { name: 'Vectors' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Show answer' }).first()).toBeVisible();
  await screenshot(page, {
    path: `${screenshotDir}/legacy-lesson.png`,
    fullPage: true,
  });
  await page.getByRole('link', { name: 'Back to session' }).click();
  await expect(page.getByRole('heading', { name: 'Vectors' })).toBeVisible();
  await expect(page.getByText('Not quite', { exact: true })).toBeVisible();
  await expect(page.getByTestId('exercise-prompt')).toContainText(questionText);
});

test('wrong numeric answers offer one persisted retry', async ({ page }) => {
  const sessionId = await createActivity('vectors', 'vectors-magnitude');
  await page.goto(`/session/${sessionId}`);
  await page.getByLabel('Your answer').fill('0');
  await page.getByRole('button', { name: 'Submit answer' }).click();
  await expect(page.getByText('Not quite', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again · 1 try left' })).toBeVisible();
  await screenshot(page, {
    path: `${screenshotDir}/wrong-numeric-retry.png`,
    fullPage: true,
  });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Try again · 1 try left' })).toBeVisible();
});

test('session hints stack in order and remain until the answer is graded', async ({ page }) => {
  const sessionId = await createActivity('derivatives', 'derivatives-fixture-practice-1');
  await page.route('**/api/sessions/*', async (route) => {
    const requestUrl = new URL(route.request().url());
    if (
      route.request().method() !== 'GET' ||
      requestUrl.pathname !== `/api/sessions/${sessionId}`
    ) {
      await route.continue();
      return;
    }
    const response = await route.fetch();
    const data = await response.json();
    await route.fulfill({ response, json: { ...data, tutorEnabled: false } });
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/session/${sessionId}`);

  const hint1 = page.getByText('Hint 1', { exact: true });
  const hint2 = page.getByText('Hint 2', { exact: true });
  await page.getByRole('button', { name: 'Hint', exact: true }).click();
  await expect(hint1).toBeVisible();
  await page.getByRole('button', { name: 'Hint', exact: true }).click();
  await expect(hint1).toBeVisible();
  await expect(hint2).toBeVisible();

  const firstHintBox = await hint1.boundingBox();
  const secondHintBox = await hint2.boundingBox();
  if (!firstHintBox || !secondHintBox) throw new Error('Hint headings must have bounding boxes');
  expect(firstHintBox.y + firstHintBox.height).toBeLessThanOrEqual(secondHintBox.y);
  await screenshot(page, {
    path: `${lessonReviewScreenshotDir}/stacked-hints.png`,
    fullPage: true,
  });

  await page.getByRole('button', { name: 'Show solution', exact: true }).click();
  const solution = page.getByText('Solution', { exact: true });
  await expect(hint1).toBeVisible();
  await expect(hint2).toBeVisible();
  await expect(solution).toBeVisible();
  const secondHintAfterSolution = await hint2.boundingBox();
  const solutionBox = await solution.boundingBox();
  if (!secondHintAfterSolution || !solutionBox) {
    throw new Error('Solution and hint headings must have bounding boxes');
  }
  expect(secondHintAfterSolution.y + secondHintAfterSolution.height).toBeLessThanOrEqual(
    solutionBox.y,
  );

  await page.getByLabel('Your answer').fill('0');
  await page.getByRole('button', { name: 'Submit answer' }).click();
  await expect(page.getByText('Not quite', { exact: true })).toBeVisible();
  await expect(hint1).toHaveCount(0);
  await expect(hint2).toHaveCount(0);
  await expect(solution).toHaveCount(0);
});

test('session hints render valid SVG and replace malformed SVG', async ({ page }) => {
  const sessionId = await createActivity('derivatives', 'derivatives-fixture-practice-1');
  await page.route('**/api/hints', (route) =>
    route.fulfill({
      json: {
        level: 1,
        revealedSolution: false,
        hasMore: false,
        text: [
          'Follow the line.',
          '',
          '```svg',
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 64" aria-label="A rising line"><path d="M0 64L320 0" stroke="#475569"/></svg>',
          '```',
          '',
          '```svg',
          '<svg xmlns="http://www.w3.org/2000/svg" aria-label="Broken hint diagram"><path',
          '```',
        ].join('\n'),
      },
    }),
  );
  await page.goto(`/session/${sessionId}`);
  await page.getByRole('button', { name: 'Hint', exact: true }).click();

  await expect(page.getByRole('img', { name: 'A rising line' })).toBeVisible();
  await expect(page.getByText("Diagram couldn't be shown")).toBeVisible();
  await expect(page.getByRole('img', { name: 'Broken hint diagram' })).toHaveCount(0);
});

test('session completion shows XP and daily goal progress', async ({ page }) => {
  const sessionId = await createActivity('vectors', 'vectors-magnitude');
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/session/${sessionId}`);
  await page.getByLabel('Your answer').fill('5');
  await page.getByRole('button', { name: 'Submit answer' }).click();
  await expect(page.getByText('Correct', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Session complete', exact: true })).toBeVisible();

  const xp = await page.evaluate(async (id) => {
    const response = await fetch(`/api/sessions/${id}`);
    return (await response.json()).xp as {
      session: number;
      today: number;
      goal: number;
      activityResults: Array<{ amount: number; reason: 'perfect_bonus' | 'rushed_answers' }>;
    };
  }, sessionId);
  const bonus = xp.activityResults.find(({ reason }) => reason === 'perfect_bonus');
  if (!bonus) throw new Error('Expected a perfect-bonus activity result');
  await expect(page.getByText(`+${xp.session} XP`, { exact: true })).toBeVisible();
  await expect(page.getByText('Perfect bonus', { exact: true })).toBeVisible();
  await expect(page.getByText(`Today: ${xp.today} / ${xp.goal} XP`, { exact: true })).toBeVisible();
  const goalBar = page.getByRole('progressbar', { name: "Today's XP goal" });
  await expect
    .poll(async () => Number(await goalBar.getAttribute('aria-valuenow')))
    .toBeCloseTo(Math.min(100, (xp.today / xp.goal) * 100), 1);
  await goalBar.locator('[data-slot="progress-indicator"]').evaluate(async (indicator) => {
    await Promise.all(
      indicator.getAnimations().map((animation) => animation.finished.catch(() => undefined)),
    );
  });
  await screenshot(page, {
    path: `${xpFinishScreenshotDir}/session-complete-desktop.png`,
    fullPage: true,
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByText(`+${xp.session} XP`, { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await screenshot(page, {
    path: `${xpFinishScreenshotDir}/session-complete-mobile.png`,
    fullPage: true,
  });
});

test('session completion keeps amounts for multiple activity results', async ({ page }) => {
  const sessionId = await createActivity('vectors', 'vectors-magnitude');
  const [activity] = await db
    .select({ id: sessionActivities.id })
    .from(sessionActivities)
    .where(eq(sessionActivities.sessionId, sessionId));
  if (!activity) throw new Error('Could not load the E2E activity');
  const earnedAt = new Date('2026-01-01T12:00:00.000Z');
  const [secondActivity] = await db
    .insert(sessionActivities)
    .values({
      sessionId,
      idx: 1,
      kind: 'practice',
      conceptId: 'vectors',
      exerciseIds: ['vectors-magnitude'],
      plannedMinutes: 10,
      status: 'completed',
      completedAt: earnedAt,
    })
    .returning({ id: sessionActivities.id });
  if (!secondActivity) throw new Error('Could not create the second E2E activity');
  await db
    .update(sessionActivities)
    .set({ status: 'completed', completedAt: earnedAt })
    .where(eq(sessionActivities.id, activity.id));
  await db.insert(xpEvents).values([
    {
      userId,
      kind: 'activity',
      sourceKey: `activity:${activity.id}`,
      conceptId: 'vectors',
      amount: 6,
      reason: 'perfect_bonus',
      earnedAt,
      localDate: '2026-01-01',
    },
    {
      userId,
      kind: 'activity',
      sourceKey: `activity:${secondActivity.id}`,
      conceptId: 'vectors',
      amount: -10,
      reason: 'rushed_answers',
      earnedAt,
      localDate: '2026-01-01',
    },
  ]);

  await page.goto(`/session/${sessionId}`);
  await expect(page.getByText('−4 XP', { exact: true })).toBeVisible();
  await expect(page.getByText('+6 XP · Perfect bonus', { exact: true })).toBeVisible();
  await expect(
    page.getByText('−10 XP · Answers were too quick to be careful work', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Today: −4 / 60 XP', { exact: true })).toBeVisible();
});

test('session completion identifies a rushed-answer penalty', async ({ page }) => {
  const sessionId = await createActivity('vectors', 'vectors-magnitude');
  const [activity] = await db
    .select({ id: sessionActivities.id })
    .from(sessionActivities)
    .where(eq(sessionActivities.sessionId, sessionId));
  if (!activity) throw new Error('Could not load the E2E activity');
  const earnedAt = new Date('2026-01-01T12:00:00.000Z');
  await db
    .update(sessionActivities)
    .set({ status: 'completed', completedAt: earnedAt })
    .where(eq(sessionActivities.id, activity.id));
  await db.insert(xpEvents).values({
    userId,
    kind: 'activity',
    sourceKey: `activity:${activity.id}`,
    conceptId: 'vectors',
    amount: -10,
    reason: 'rushed_answers',
    earnedAt,
    localDate: '2026-01-01',
  });

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/session/${sessionId}`);
  await expect(page.getByText('−10 XP', { exact: true })).toBeVisible();
  await expect(
    page.getByText('Answers were too quick to be careful work', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Today: −10 / 60 XP', { exact: true })).toBeVisible();
  await screenshot(page, {
    path: `${xpFinishScreenshotDir}/session-penalty-desktop.png`,
    fullPage: true,
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByText('Answers were too quick to be careful work', { exact: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await screenshot(page, {
    path: `${xpFinishScreenshotDir}/session-penalty-mobile.png`,
    fullPage: true,
  });
});

test('practice question progress shows outcomes, current question, and wraps on mobile', async ({
  page,
}) => {
  const sessionId = await createActivity('vectors', [
    'vectors-magnitude',
    'vectors-component-sum',
    'vectors-dot-product',
  ]);
  await page.goto(`/session/${sessionId}`);

  await expect(page.getByText(/Activity \d+ of \d+ today/)).toHaveCount(0);
  const progress = page.getByTestId('question-progress');
  const dots = progress.getByRole('list', { name: 'Questions' }).locator('li');
  await expect(progress).toContainText('Question 1 of 3');
  await expect(dots).toHaveCount(3);
  await expect(dots.nth(0)).toHaveAttribute('data-state', 'current');
  await expect(dots.nth(1)).toHaveAttribute('data-state', 'upcoming');
  await expect(dots.nth(2)).toHaveAttribute('data-state', 'upcoming');

  await page.getByLabel('Your answer').fill('5');
  await page.getByRole('button', { name: 'Submit answer' }).click();
  await expect(page.getByText('Correct', { exact: true })).toBeVisible();
  await expect(dots.nth(0)).toHaveAttribute('data-state', 'correct');

  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByTestId('exercise-prompt')).toContainText('sum of the coordinates');
  await expect(progress).toContainText('Question 2 of 3');
  await expect(dots.nth(0)).toHaveAttribute('data-state', 'correct');
  await expect(dots.nth(1)).toHaveAttribute('data-state', 'current');
  await expect(dots.nth(2)).toHaveAttribute('data-state', 'upcoming');

  await page.getByLabel('Your answer').fill('0');
  await page.getByRole('button', { name: 'Submit answer' }).click();
  await expect(page.getByText('Not quite', { exact: true })).toBeVisible();
  await expect(progress).toContainText('Question 2 of 3');
  await expect(dots.nth(0)).toHaveAttribute('data-state', 'correct');
  await expect(dots.nth(1)).toHaveAttribute('data-state', 'incorrect');
  await expect(dots.nth(2)).toHaveAttribute('data-state', 'upcoming');
  await screenshot(page, {
    path: `${questionDotsScreenshotDir}/practice-desktop.png`,
    fullPage: true,
  });

  await page.setViewportSize({ width: 390, height: 844 });
  const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(pageWidth).toBeLessThanOrEqual(390);
  await screenshot(page, {
    path: `${questionDotsScreenshotDir}/practice-mobile.png`,
    fullPage: true,
  });
});

test('knowledge-point lesson review shows explanations, final check and summary without practice problems', async ({
  page,
}) => {
  await page.goto('/lessons/supervised-learning');
  await expect(page.getByRole('heading', { name: 'Supervised learning' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'In short', exact: true })).toHaveCount(0);
  await expect(page.getByText('Worked example').first()).toBeVisible();
  await expect(page.getByTestId('lesson-problem')).toHaveCount(0);
  await expect(page.getByText(/Pick any real problem you care about/)).toBeVisible();
  const finalCheck = page.getByRole('heading', { name: 'Check yourself', exact: true });
  const finalCheckCard = finalCheck.locator('xpath=../..');
  const summary = page.getByRole('heading', { name: 'Key takeaways', exact: true });
  await expect(finalCheck).toBeVisible();
  await expect(finalCheckCard.getByRole('button', { name: 'Show answer' })).toBeVisible();
  await finalCheckCard.getByRole('button', { name: 'Show answer' }).click();
  await expect(
    finalCheckCard.getByText(
      'Predict delivery time in minutes from distance and time of day. Inputs: distance and time of day; target: delivery time. Model: a line that combines the two inputs. Loss: squared error. Data: 5,000 past deliveries.',
      { exact: true },
    ),
  ).toBeVisible();
  await expect(summary).toBeVisible();
  expect(
    await page.evaluate(() => {
      const headings = [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')];
      const check = headings.find((heading) => heading.textContent?.trim() === 'Check yourself');
      const takeaways = headings.find((heading) => heading.textContent?.trim() === 'Key takeaways');
      const points = [...document.querySelectorAll('article h2')];
      const lastPoint = points.at(-1);
      return Boolean(
        lastPoint &&
          check &&
          takeaways &&
          (lastPoint.compareDocumentPosition(check) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0 &&
          (check.compareDocumentPosition(takeaways) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
      );
    }),
  ).toBe(true);
  await screenshot(page, {
    path: `${screenshotDir}/knowledge-point-lesson.png`,
    fullPage: true,
  });
});

test('@authored legacy lesson review presents labelled blocks as cards with checks inside', async ({
  page,
}) => {
  test.skip(
    process.env.PLAYWRIGHT_CONTENT_DIR !== 'content',
    'requires the repository content directory',
  );
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.route('**/api/lessons/train-test-split/review', (route) =>
    route.fulfill({
      json: {
        lesson: {
          blocks: [
            {
              kind: 'objective',
              md: '**Goal:** explain what training, validation and test sets are each for.',
            },
            {
              kind: 'intuition',
              md: 'A model that has seen the answers will look better than it is.',
            },
            {
              kind: 'example',
              md: 'Keep copies of one sale together in the same split.',
            },
            {
              kind: 'faded',
              md: '```svg\n<svg viewBox="0 0 10 10" aria-label="Data split diagram"><rect x="1" y="1" width="8" height="8" fill="#abc"/></svg>\n```',
            },
            {
              kind: 'math',
              md: 'The test error estimates future error when the split is representative.',
            },
            { kind: 'check', exercise: 'tts-check-purpose' },
            { kind: 'faded', md: 'Fit preprocessing statistics on the training set only.' },
            { kind: 'summary', md: 'Train to fit, validate to choose, test once to report.' },
          ],
        },
        checks: {},
        canRestart: false,
        runStatus: null,
        checkAnswers: {
          'tts-check-purpose': 'Hyperparameter selection uses validation data.',
        },
        conceptTitle: 'Training and evaluation splits',
      },
    }),
  );
  await page.route('**/api/exercises/tts-check-purpose', (route) =>
    route.fulfill({
      json: {
        id: 'tts-check-purpose',
        type: 'mc',
        prompt: 'You try 20 hyperparameter settings and keep the one with the best score.',
        options: [
          { id: 'validation', text: 'Validation' },
          { id: 'test', text: 'Test' },
        ],
      },
    }),
  );
  await page.goto('/lessons/train-test-split');
  await expect(page.getByRole('heading', { name: 'Training and evaluation splits' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Data split diagram' })).toBeVisible();
  for (const [label, count] of [
    ['Goal', 0],
    ['Example', 1],
    ['Key formula', 1],
    ['Check yourself', 1],
    ['Fill in the steps', 2],
    ['Key takeaways', 1],
  ] as const) {
    const title = page.getByRole('heading', { name: label, exact: true });
    await expect(title).toHaveCount(count);
    for (const heading of await title.all()) {
      await expect(heading).toBeVisible();
      await expect(heading.locator('xpath=../..')).toHaveAttribute('data-slot', 'card');
    }
  }
  const intuition = page.getByText(
    'A model that has seen the answers will look better than it is.',
    { exact: true },
  );
  await expect(intuition.locator('xpath=ancestor::*[@data-slot="card"]')).toHaveCount(0);
  const checkCard = page
    .getByRole('heading', { name: 'Check yourself', exact: true })
    .locator('xpath=../..');
  await expect(checkCard.getByRole('button', { name: 'Show answer' })).toBeVisible();
  await screenshot(page, {
    path: `${lessonCardScreenshotDir}/legacy-train-test-split.png`,
    fullPage: true,
  });
  await checkCard.getByRole('button', { name: 'Show answer' }).click();
  await expect(
    checkCard.getByText('Hyperparameter selection uses validation data.', { exact: true }),
  ).toBeVisible();
});

test('explain tutor feedback shows rubric and model answer, and survives reload', async ({
  page,
}) => {
  await openExplainActivity(page);
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await expect(page.getByLabel('Your answer')).toBeVisible();
  await page.getByLabel('Your answer').fill('Inputs go in and a target comes out.');
  const firstAttemptResponse = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname === '/api/attempts',
  );
  await page.getByRole('button', { name: 'Submit answer' }).click();
  const firstBody = await (await firstAttemptResponse).json();
  expect(firstBody).not.toHaveProperty('exemplar');
  expect(firstBody).not.toHaveProperty('solution');
  await expect(page.getByText('Almost', { exact: true })).toBeVisible();
  await expect(page.getByText('Model answer', { exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Your answer')).toHaveValue('Inputs go in and a target comes out.');
  await expect(page.getByLabel('Your answer')).not.toHaveAttribute('readonly', '');
  await expect(page.getByRole('button', { name: 'Submit again' })).toBeVisible();
  await expect(page.getByText('Rubric', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Your answer:', { exact: true })).toHaveCount(0);
  await expect(
    page.getByText('Inputs and targets are clearly identified', { exact: false }),
  ).toBeVisible();
  const rubricList = page.getByRole('list', { name: 'Rubric' });
  const extrasList = page.getByRole('list', { name: 'Also worth mentioning' });
  await expect(rubricList.locator('.katex')).toBeVisible();
  await expect(rubricList).not.toContainText('$');
  await expect(extrasList).toContainText('Names a plausible model family and data source');

  await page.reload();
  await expect(page.getByText('Almost', { exact: true })).toBeVisible();
  await expect(page.getByText('Model answer', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Your answer:', { exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Your answer')).toHaveValue('Inputs go in and a target comes out.');
  await expect(page.getByLabel('Your answer')).not.toHaveAttribute('readonly', '');
  await page
    .getByLabel('Your answer')
    .fill('Inputs go in and a target comes out; loss measures error.');
  const secondAttemptResponse = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname === '/api/attempts',
  );
  await page.getByRole('button', { name: 'Submit again' }).click();
  const secondBody = await (await secondAttemptResponse).json();
  expect(secondBody).toMatchObject({ retryAllowed: false, exemplar: expect.any(String) });
  await expect(page.getByText('Partly correct', { exact: true })).toBeVisible();
  await expect(page.getByText('Model answer', { exact: true })).toBeVisible();
  await expect(page.getByText('Predict delivery time in minutes', { exact: false })).toBeVisible();
  await screenshot(page, {
    path: `${screenshotDir}/explain-rubric-feedback.png`,
    fullPage: true,
  });
  await page.reload();
  await expect(page.getByText('Model answer', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Your answer')).toHaveAttribute('readonly', '');
  await expect(
    page.getByText('Inputs and targets are clearly identified', { exact: false }),
  ).toBeVisible();
});

test('fallback explain flow reveals the answer for self-check and then offers Almost', async ({
  page,
}) => {
  await openExplainActivity(page);
  let submissions = 0;
  await page.route('**/api/attempts', async (route) => {
    submissions += 1;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(
        submissions === 1
          ? {
              status: 'self_check_required',
              graded_by: 'self',
              feedback: 'Read the model answer, then review your response.',
              yourAnswer: 'A model predicts an answer.',
              rubric: [
                { id: 'r1', criterion: 'A key idea is named.', required: true },
                { id: 'r2', criterion: 'A second idea is named.', required: false },
              ],
              exemplar: 'A model maps inputs to a target.',
            }
          : {
              status: 'graded',
              correct: 0.5,
              credit: 0.5,
              attemptNo: 1,
              retryAllowed: true,
              followUp: true,
              graded_by: 'self',
              feedback: 'Compare your explanation with the criteria.',
              yourAnswer: 'A model predicts an answer.',
              rubric: [
                {
                  id: 'norms',
                  criterion: 'States $a\\cdot b = \\|a\\|\\|b\\|\\cos\\theta$.',
                  judgement: 'met',
                },
              ],
            },
      ),
    });
  });
  await page.getByLabel('Your answer').fill('A model predicts an answer.');
  await page.getByRole('button', { name: 'Submit answer' }).click();
  await expect(page.getByText('Model answer', { exact: true })).toBeVisible();
  await expect(page.getByText('Your answer:', { exact: true })).toHaveCount(0);
  await expect(
    page.getByRole('status').getByText('A model predicts an answer.', { exact: true }),
  ).toHaveCount(0);
  await expect(page.getByLabel('Your answer')).toHaveCount(1);
  await expect(page.getByLabel('Your answer')).toHaveAttribute('readonly', '');
  await expect(page.getByLabel('Your answer')).toHaveValue('A model predicts an answer.');
  await expect(page.getByText('Which of these did your answer include?')).toBeVisible();
  await expect(page.getByText('key point', { exact: true })).toHaveCount(2);
  await expect(page.getByRole('checkbox')).toHaveCount(3);
  await screenshot(page, {
    path: `${screenshotDir}/explain-fallback-step-2.png`,
    fullPage: true,
  });
  await page.getByRole('checkbox').nth(1).click();
  await expect(page.getByRole('checkbox').nth(1)).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('button', { name: 'Submit self-check' }).click();
  await expect(page.getByText('Almost', { exact: true })).toBeVisible();
  await expect(page.getByText('Model answer', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Your answer:', { exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Your answer')).toHaveValue('A model predicts an answer.');
  await expect(page.getByLabel('Your answer')).not.toHaveAttribute('readonly', '');
  await expect(page.getByRole('button', { name: 'Submit again' })).toBeVisible();
  const rubricList = page.getByRole('list', { name: 'Rubric' });
  await expect(rubricList.locator('.katex')).toBeVisible();
  await expect(rubricList).not.toContainText('$');
  await expect(rubricList.locator('.katex-html')).toContainText('∥');
});
