import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { and, eq } from 'drizzle-orm';
import { env } from '../../apps/api/src/config.js';
import { createDb } from '../../apps/api/src/db/client.js';
import {
  lessonProblems,
  lessonRuns,
  sessionActivities,
  studySessions,
  users,
} from '../../apps/api/src/db/schema.js';
import { screenshot } from './diagnostic-screenshot.js';
import {
  conceptId,
  createSession,
  currentRun,
  resetLessonRunnerLearner,
} from './lesson-runner-fixture.js';

const screenshotDir = 'test-results/screenshots/screenshots/shadcn';
const lessonCardScreenshotDir = 'test-results/screenshots/screenshots/lesson-cards';
const stepReviewScreenshotDir = 'test-results/screenshots/ui-audit/step-review';
const feedbackCorrectScreenshotDir = 'test-results/screenshots/screenshots/feedback-correct';
const mcShuffleScreenshotDir = 'test-results/screenshots/screenshots/mc-shuffle';
const buttonLoadingScreenshotDir = 'test-results/screenshots/screenshots/button-loading';
const finalContinueScreenshotDir = 'test-results/screenshots/screenshots/final-continue';
const stepToastScreenshotDir = 'test-results/screenshots/screenshots/step-toast';
const lessonQuizScreenshotDir = 'test-results/screenshots/shots/lesson-quiz';
const lastTryScreenshotDir = 'test-results/screenshots/last-try';
const quizRetryScreenshotDir = 'test-results/screenshots/quiz-retry';
const explainItScreenshotDir = 'test-results/screenshots/explain-it';
const answerAutofocusScreenshotDir = 'test-results/screenshots/answer-autofocus';
mkdirSync(screenshotDir, { recursive: true });
mkdirSync(lessonCardScreenshotDir, { recursive: true });
mkdirSync(stepReviewScreenshotDir, { recursive: true });
mkdirSync(feedbackCorrectScreenshotDir, { recursive: true });
mkdirSync(mcShuffleScreenshotDir, { recursive: true });
mkdirSync(buttonLoadingScreenshotDir, { recursive: true });
mkdirSync(finalContinueScreenshotDir, { recursive: true });
mkdirSync(stepToastScreenshotDir, { recursive: true });
mkdirSync(lessonQuizScreenshotDir, { recursive: true });
mkdirSync(lastTryScreenshotDir, { recursive: true });
mkdirSync(quizRetryScreenshotDir, { recursive: true });
mkdirSync(explainItScreenshotDir, { recursive: true });
mkdirSync(answerAutofocusScreenshotDir, { recursive: true });

test.beforeEach(resetLessonRunnerLearner);

async function createLessonActivitySession(
  runConceptId: string,
  pointId: string,
  pendingExerciseId: string,
  answeredProblems: Array<{ pointId: string; exerciseId: string }> = [],
) {
  const db = createDb(env.TEST_DATABASE_URL);
  const [learner] = await db.select({ id: users.id }).from(users).limit(1);
  if (!learner) throw new Error('Missing E2E learner');
  const [session] = await db
    .insert(studySessions)
    .values({
      userId: learner.id,
      kind: 'weekday',
      plannedMinutes: 20,
      status: 'active',
      startedAt: new Date('2026-01-01T12:00:00.000Z'),
    })
    .returning();
  if (!session) throw new Error('Could not create lesson session');
  await db.insert(sessionActivities).values({
    sessionId: session.id,
    idx: 0,
    kind: 'learn',
    conceptId: runConceptId,
    exerciseIds: [],
    plannedMinutes: 5,
    status: 'in_progress',
  });
  const [run] = await db
    .insert(lessonRuns)
    .values({
      userId: learner.id,
      conceptId: runConceptId,
      status: 'in_progress',
      startedAt: new Date('2026-01-01T12:00:00.000Z'),
    })
    .returning();
  if (!run) throw new Error('Could not create lesson run');
  await db.insert(lessonProblems).values([
    ...answeredProblems.map((problem, position) => ({
      runId: run.id,
      knowledgePointId: problem.pointId,
      round: 1,
      position,
      exerciseId: problem.exerciseId,
      answeredAt: new Date(`2026-01-01T12:00:0${position}Z`),
      correct: 1,
    })),
    {
      runId: run.id,
      knowledgePointId: pointId,
      round: 1,
      position: 0,
      exerciseId: pendingExerciseId,
    },
  ]);
  await db.$client.end();
  return session.id;
}

test('resumes a lesson when its saved pending question was deleted', async ({ page }) => {
  const sessionId = await createLessonActivitySession(
    conceptId,
    'sl-inputs-targets',
    'removed-supervised-learning-question',
  );
  await page.goto(`/session/${sessionId}`);
  await expect(page.getByTestId('lesson-problem-prompt')).toBeVisible();
  const run = await currentRun(page);
  expect(run.pendingProblem.exerciseId).toBe('sl-inputs-targets-basics');
  await expect(page.getByRole('button', { name: 'Submit answer' })).toBeVisible();
});

async function createPracticeActivitySession() {
  const db = createDb(env.TEST_DATABASE_URL);
  const [learner] = await db.select({ id: users.id }).from(users).limit(1);
  if (!learner) throw new Error('Missing E2E learner');
  const [session] = await db
    .insert(studySessions)
    .values({
      userId: learner.id,
      kind: 'weekday',
      plannedMinutes: 20,
      status: 'active',
      startedAt: new Date('2026-01-01T12:00:00.000Z'),
    })
    .returning();
  if (!session) throw new Error('Could not create practice session');
  await db.insert(sessionActivities).values({
    sessionId: session.id,
    idx: 0,
    kind: 'practice',
    conceptId: 'supervised-learning',
    exerciseIds: ['sl-explain-setup'],
    plannedMinutes: 5,
    status: 'in_progress',
  });
  await db.$client.end();
  return session.id;
}

async function lessonStepWidthMeasurements(page: Page) {
  return page.evaluate(() => {
    const recap = Array.from(document.querySelectorAll<HTMLElement>('[data-slot="card"]')).find(
      (card) => card.querySelector('[data-slot="card-title"]')?.textContent?.trim() === 'Recap',
    );
    const prose = Array.from(
      document.querySelectorAll<HTMLElement>('[data-testid="lesson-step-content"] .markdown'),
    ).find((element) => element.textContent?.includes('Two answers written as 0 and 1'));
    if (!recap || !prose) throw new Error('Could not find the lesson recap card and prose block');
    const recapBounds = recap.getBoundingClientRect();
    const proseBounds = prose.getBoundingClientRect();
    return {
      recapLeft: recapBounds.left,
      recapRight: recapBounds.right,
      proseLeft: proseBounds.left,
      proseRight: proseBounds.right,
      pageWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
    };
  });
}

async function expectToastInViewport(page: Page, text: string) {
  const toast = page.locator('[data-sonner-toast]').filter({ hasText: text });
  await expect(toast).toBeVisible();
  const viewport = page.viewportSize();
  if (!viewport) throw new Error('Expected a viewport size');
  await expect
    .poll(async () => {
      const bounds = await toast.boundingBox();
      return (
        bounds !== null &&
        bounds.x >= 0 &&
        bounds.x + bounds.width <= viewport.width &&
        bounds.y >= 0 &&
        bounds.y + bounds.height <= viewport.height
      );
    })
    .toBe(true);
}

async function expectEnterToAdvance(page: Page, runConceptId: string, problemId: string) {
  let nextPostCount = 0;
  const onRequest = (request: import('@playwright/test').Request) => {
    if (request.url().endsWith(`/api/lessons/${runConceptId}/run`) && request.method() === 'POST') {
      nextPostCount += 1;
    }
  };
  const nextAction = page
    .getByTestId('lesson-problem')
    .getByRole('button', { name: /^(Next problem|Continue to next step)$/ });
  await expect(nextAction).toBeEnabled();
  page.on('request', onRequest);
  const nextResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith(`/api/lessons/${runConceptId}/run`) &&
      response.request().method() === 'POST',
    { timeout: 5000 },
  );
  await page.keyboard.press('Enter');
  expect((await nextResponse).status()).toBe(200);
  await expect(page.getByTestId('lesson-problem')).not.toHaveAttribute(
    'data-problem-id',
    problemId,
  );
  expect(nextPostCount).toBe(1);
  page.off('request', onRequest);
}

async function answerAndReload(page: Page, correct: boolean, runConceptId = conceptId) {
  const run = await currentRun(page, runConceptId);
  const stepBeforeAnswer = new URL(page.url()).searchParams.get('step');
  const problem = run.pendingProblem;
  const hook = await page.evaluate(async (id) => {
    const response = await fetch(`/api/test/lesson-problems/${id}/answer`);
    return response.json();
  }, problem.id);
  const exercise = problem.exercise;
  let answer = hook.answer;
  if (!correct) {
    if (exercise.type === 'mc') {
      const correctIds = Array.isArray(answer) ? answer : [answer];
      answer = exercise.options.find(
        (option: { id: string }) => !correctIds.includes(option.id),
      )?.id;
    } else {
      answer = Number(answer) + 1_000_000;
    }
  }

  if (exercise.type === 'mc') {
    const ids = Array.isArray(answer) ? answer : [answer];
    for (const id of ids) {
      const input = page.locator(`[id="${exercise.id}-${id}"]`);
      await input.click();
      await expect(input).toHaveAttribute('aria-checked', 'true');
    }
  } else {
    await page.getByLabel('Your answer').fill(String(answer));
  }
  const responsePromise = page.waitForResponse(
    (response) =>
      response.url().endsWith(`/api/lessons/${runConceptId}/run/answer`) &&
      response.request().method() === 'POST',
  );
  const submit = page.getByRole('button', { name: 'Submit answer', exact: true });
  await submit.scrollIntoViewIfNeeded();
  const scrollBeforeAnswer = await page.evaluate(() => window.scrollY);
  await submit.click();
  const response = await responsePromise;
  const body = await response.json();
  expect(response.status()).toBe(200);
  const currentPointIndex = body.state.points.findIndex(
    (point: { id: string }) => point.id === body.state.currentPointId,
  );
  const stepFromState =
    currentPointIndex >= 0
      ? String(currentPointIndex + 1)
      : body.state.status === 'completed'
        ? 'quiz'
        : body.state.status === 'quiz'
          ? 'explain'
          : null;
  const stepCompleted =
    body.state.status === 'in_progress' && run.currentPointId !== body.state.currentPointId;
  const expectedStep =
    stepCompleted || run.currentPointId === body.state.currentPointId
      ? stepBeforeAnswer
      : stepFromState;
  if (stepCompleted) {
    await expect(
      page.getByRole('button', { name: 'Continue to next step', exact: true }),
    ).toBeEnabled();
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollBeforeAnswer);
  }
  await expect.poll(() => new URL(page.url()).searchParams.get('step')).toBe(expectedStep);
  await page.reload();
  if (body.state.status === 'needs_retry') {
    await expect(page.getByText('This lesson is paused.')).toBeVisible();
  } else if (body.state.status === 'in_progress' && currentPointIndex >= 0) {
    await expect(
      page.getByRole('button', {
        name: stepCompleted
          ? `Step ${run.points.findIndex((point: { id: string }) => point.id === run.currentPointId) + 1} of ${body.state.points.length}, passed`
          : `Step ${currentPointIndex + 1} of ${body.state.points.length}, current`,
      }),
    ).toBeVisible();
    const problemCard = page.getByTestId('lesson-problem');
    await expect(problemCard).toBeVisible();
    await expect(page.getByTestId('lesson-problem-prompt')).toBeVisible();
    if (run.currentPointId === body.state.currentPointId || !body.state.pendingProblem) {
      await expect(problemCard).toHaveAttribute('data-problem-id', problem.id);
      await expect(problemCard.getByRole('status')).toContainText(
        correct ? 'Correct' : 'Not quite',
      );
    } else {
      await expect(problemCard).toHaveAttribute('data-problem-id', body.state.pendingProblem.id);
    }
  } else if (body.state.status === 'quiz') {
    await expect(page.getByTestId('lesson-steps-complete')).toBeVisible();
    if (expectedStep === 'explain') {
      await expect(page.getByTestId('lesson-explain-chip')).toHaveAttribute(
        'aria-label',
        'Explain it, current',
      );
    }
  } else if (body.state.status === 'completed') {
    await expect(page.getByTestId('lesson-quiz-results')).toBeVisible();
  }
  expect(await currentRun(page, runConceptId)).toEqual(body.state);
  expect(body.state.lastAnsweredProblem.id).toBe(problem.id);
  return body.state;
}

async function nextProblemAndReload(
  page: Page,
  runConceptId = conceptId,
  assertWithinStepScroll = false,
) {
  const before = await currentRun(page, runConceptId);
  const pointPassed =
    before.points.find(
      (point: { id: string }) => point.id === before.lastAnsweredProblem?.knowledgePointId,
    )?.status === 'passed';
  const buttonName = pointPassed ? 'Continue to next step' : 'Next problem';
  if (pointPassed || assertWithinStepScroll) {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  }
  const responsePromise = page.waitForResponse(
    (response) =>
      response.url().endsWith(`/api/lessons/${runConceptId}/run`) &&
      response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: buttonName }).click();
  const response = await responsePromise;
  const body = await response.json();
  expect(response.status()).toBe(200);
  if (pointPassed) {
    await expect(
      page.getByRole('heading', { name: body.run.currentPoint.title, exact: true }),
    ).toBeVisible();
    await expect(page.getByTestId('lesson-problem')).toBeVisible();
    await expect(page.getByTestId('kp-checkpoint')).toHaveCount(0);
  } else if (assertWithinStepScroll) {
    await expect(page.getByTestId('lesson-problem')).toHaveAttribute(
      'data-problem-id',
      body.run.pendingProblem.id,
    );
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  }
  await page.reload();
  await expect(page.getByText(/^Question \d+$/)).toBeVisible();
  expect(await currentRun(page, runConceptId)).toEqual(body.run);
  return body.run;
}

async function actionButtonBox(page: Page, name: string) {
  const button = page.getByRole('button', { name, exact: true });
  await button.scrollIntoViewIfNeeded();
  return button.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return {
      x: rect.x + window.scrollX,
      y: rect.y + window.scrollY,
      height: rect.height,
    };
  });
}

async function passFirstKnowledgePoint(page: Page) {
  const sessionId = await createSession(page);
  const lesson = await page.evaluate(async () => {
    const response = await fetch('/api/lessons/supervised-learning');
    return response.json();
  });
  let run = await currentRun(page);
  let actionBefore: { x: number; y: number; height: number } | undefined;
  while (run.points[0].status !== 'passed') {
    if (!run.pendingProblem) run = await nextProblemAndReload(page, conceptId, true);
    if (run.points[0].streak === 1) {
      actionBefore = await actionButtonBox(page, 'Submit answer');
      expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    }
    run = await answerAndReload(page, true);
  }
  const nextTitle = run.currentPoint?.title;
  if (!nextTitle) throw new Error('Expected a next knowledge point');
  const actionAfter = await actionButtonBox(page, 'Continue to next step');
  if (actionBefore) {
    expect(Math.abs(actionAfter.x - actionBefore.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(actionAfter.y - actionBefore.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(actionAfter.height - actionBefore.height)).toBeLessThanOrEqual(1);
  }
  return {
    sessionId,
    run,
    firstTitle: lesson.knowledge_points[0].title as string,
    nextTitle,
  };
}

async function advanceToNextStep(page: Page) {
  const run = await currentRun(page);
  const nextTitle = run.currentPoint?.title;
  if (!nextTitle) throw new Error('Expected a next knowledge point');
  const responsePromise = page.waitForResponse(
    (response) =>
      response.url().endsWith(`/api/lessons/${conceptId}/run`) &&
      response.request().method() === 'POST',
  );
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Continue to next step', exact: true }).click();
  const response = await responsePromise;
  expect(response.status()).toBe(200);
  const body = await response.json();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  const nextStep =
    run.points.findIndex((point: { id: string }) => point.id === run.currentPointId) + 1;
  await expect.poll(() => new URL(page.url()).searchParams.get('step')).toBe(String(nextStep));
  await expect(page.getByRole('heading', { name: nextTitle, exact: true })).toBeVisible();
  await expect(page.getByTestId('lesson-problem')).toBeVisible();
  await expect(page.getByTestId('kp-checkpoint')).toHaveCount(0);
  return body.run;
}

test('lesson session header shows the active step title', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await createSession(page);
  const run = await currentRun(page);
  expect(run.currentPointId).toBe(run.points[0].id);
  const firstTitle = run.currentPoint?.title as string;
  expect(firstTitle).toBeTruthy();
  await expect(page.locator('section > header h2')).toHaveText(firstTitle);
  await expect(page.getByText(/Activity \d+ of \d+ today/)).toHaveCount(0);
  await expect(page.getByTestId('lesson-step-content').locator(':scope > h2')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'View full lesson' })).toBeVisible();
  if (process.env.TITLES_STEP_SCREENSHOT) {
    await screenshot(page, { path: process.env.TITLES_STEP_SCREENSHOT });
  }
});

test('lesson course context links to its course from the session and the full lesson', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await createSession(page);
  const line = page.getByTestId('lesson-course');
  await expect(line).toHaveText('Fixture course · Unit 1 · 1.4');
  await expect(line.getByRole('link')).toHaveAttribute('href', '/courses/fixture-course');
  const dir = 'test-results/screenshots/lesson-course';
  mkdirSync(dir, { recursive: true });
  await screenshot(page, { path: `${dir}/session-desktop.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await screenshot(page, { path: `${dir}/session-mobile.png` });
  await page.getByRole('link', { name: 'View full lesson' }).click();
  await expect(line).toHaveText('Fixture course · Unit 1 · 1.4');
  await screenshot(page, { path: `${dir}/full-mobile.png` });
  await page.setViewportSize({ width: 1440, height: 900 });
  await screenshot(page, { path: `${dir}/full-desktop.png` });
  await line.getByRole('link').click();
  await expect(page).toHaveURL(/\/courses\/fixture-course$/);
});

test('@authored recap prose fills desktop and mobile widths', async ({ page }, testInfo) => {
  test.skip(
    resolve(process.env.PLAYWRIGHT_CONTENT_DIR ?? 'tests/fixtures/content') !== resolve('content'),
    'Requires the full curriculum content; run with PLAYWRIGHT_CONTENT_DIR=content.',
  );
  const sessionId = await createLessonActivitySession(
    'logistic-regression',
    'lr-classification',
    'lr-classification-basics',
  );
  mkdirSync(testInfo.outputDir, { recursive: true });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/session/${sessionId}`);
  await expect(page.getByTestId('lesson-step-content')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Recap' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Worked example' })).toBeVisible();
  await expect(page.getByTestId('lesson-problem-prompt')).toBeVisible();
  const desktopWidths = await lessonStepWidthMeasurements(page);
  expect(Math.abs(desktopWidths.proseLeft - desktopWidths.recapLeft)).toBeLessThanOrEqual(1);
  expect(Math.abs(desktopWidths.proseRight - desktopWidths.recapRight)).toBeLessThanOrEqual(1);
  console.log('Desktop lesson prose/card bounds:', desktopWidths);
  await screenshot(page, {
    path: testInfo.outputPath('lesson-step-1440x900.png'),
  });

  await page.setViewportSize({ width: 390, height: 844 });
  const mobileWidths = await lessonStepWidthMeasurements(page);
  expect(Math.abs(mobileWidths.proseLeft - mobileWidths.recapLeft)).toBeLessThanOrEqual(1);
  expect(Math.abs(mobileWidths.proseRight - mobileWidths.recapRight)).toBeLessThanOrEqual(1);
  expect(mobileWidths.pageWidth).toBeLessThanOrEqual(mobileWidths.viewportWidth);
  console.log('Mobile lesson prose/card bounds:', mobileWidths);
  await screenshot(page, {
    path: testInfo.outputPath('lesson-step-390x844.png'),
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('link', { name: 'View full lesson' }).click();
  await expect(
    page.getByRole('heading', { name: 'Logistic regression and cross-entropy' }),
  ).toBeVisible();
  await screenshot(page, {
    path: testInfo.outputPath('full-lesson-1440x900.png'),
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole('heading', { name: 'Logistic regression and cross-entropy' }),
  ).toBeVisible();
  const mobileFullLesson = await page.evaluate(() => ({
    pageWidth: document.documentElement.scrollWidth,
    viewportWidth: window.innerWidth,
  }));
  expect(mobileFullLesson.pageWidth).toBeLessThanOrEqual(mobileFullLesson.viewportWidth);
  await screenshot(page, {
    path: testInfo.outputPath('full-lesson-390x844.png'),
  });

  await page.goto('/lessons/convolutions');
  await expect(page.locator('.markdown').first()).toBeVisible();
  const mobileMathLayout = await page.evaluate(() => {
    const displays = Array.from(document.querySelectorAll<HTMLElement>('.katex-display')).map(
      (element) => ({
        tex: element.querySelector('annotation[encoding="application/x-tex"]')?.textContent ?? '',
        clientWidth: element.clientWidth,
        scrollWidth: element.scrollWidth,
        overflowX: getComputedStyle(element).overflowX,
      }),
    );
    return {
      pageWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
      displays,
    };
  });
  expect(mobileMathLayout.pageWidth).toBeLessThanOrEqual(mobileMathLayout.viewportWidth);
  expect(mobileMathLayout.displays.some(({ tex }) => tex.includes('\\sum'))).toBe(true);
  expect(mobileMathLayout.displays.some(({ tex }) => tex.includes('\\begin{pmatrix}'))).toBe(true);
  expect(
    mobileMathLayout.displays
      .filter(({ scrollWidth, clientWidth }) => scrollWidth > clientWidth)
      .every(({ overflowX }) => overflowX === 'auto' || overflowX === 'scroll'),
  ).toBe(true);
  console.log('Mobile matrix/sum equation layout:', mobileMathLayout);
});

test('lesson runner shows pulsing Thinking while preparing a question', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  let releaseRun = () => {};
  const requestGate = new Promise<void>((resolve) => {
    releaseRun = resolve;
  });
  await page.route('**/api/lessons/supervised-learning/run', async (route) => {
    if (route.request().method() === 'POST') await requestGate;
    await route.continue();
  });
  try {
    await createSession(page, true, false);
    const thinking = page.getByRole('status', { name: 'Thinking', exact: true });
    await expect(thinking).toBeVisible();
    const animatedTortoise = thinking.locator('span').first();
    await expect(animatedTortoise).toHaveCSS('animation-name', 'pulse');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(animatedTortoise).toHaveCSS('animation-name', 'none');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.getByTestId('route-skeleton')).toHaveCount(0);
    await screenshot(page, {
      path: testInfo.outputPath('question-loading-desktop.png'),
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(thinking).toBeVisible();
    await screenshot(page, {
      path: testInfo.outputPath('question-loading-mobile.png'),
    });
    if (process.env.TITLES_LOADING_SCREENSHOT) {
      await screenshot(page, { path: process.env.TITLES_LOADING_SCREENSHOT });
    }
  } finally {
    releaseRun();
  }
  await expect(page.getByTestId('lesson-problem')).toBeVisible();
});

test('a passed knowledge point opens the next step and shows an XP toast', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const { sessionId, run, nextTitle } = await passFirstKnowledgePoint(page);
  expect(run.points[0].xpEarned).toBe(15);
  await expect(page.getByText('Correct · +15 XP')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Continue to next step', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Submit answer', exact: true })).toHaveCount(0);

  const advancedRun = await advanceToNextStep(page);
  await expect(page.locator('section > header h2')).toHaveText(nextTitle);
  const session = await page.evaluate(async (id) => {
    const response = await fetch(`/api/sessions/${id}`);
    return response.json();
  }, sessionId);
  expect(session.xp.session).toBe(15);
  expect(session.xp.today).toBe(15);
  await expect(page.getByTestId('kp-checkpoint')).toHaveCount(0);
  const toastTitle = 'Step 1 done';
  const toastDescription = `+${run.points[0].xpEarned} XP · Today: ${session.xp.today} / ${session.xp.goal} XP`;
  await expect(page.getByText(toastTitle, { exact: true })).toBeVisible();
  await expect(page.getByText(toastDescription, { exact: true })).toBeVisible();
  await expectToastInViewport(page, toastTitle);
  const [toastFont, appFont] = await Promise.all([
    page
      .locator('[data-sonner-toaster]')
      .evaluate((element) => getComputedStyle(element).fontFamily),
    page.locator('body').evaluate((element) => getComputedStyle(element).fontFamily),
  ]);
  expect(toastFont).toBe(appFont);
  await screenshot(page, { path: `${stepToastScreenshotDir}/desktop.png` });

  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await expect(page.getByText(toastTitle, { exact: true })).toBeVisible();
  await expect(page.getByText(toastDescription, { exact: true })).toBeVisible();
  await expectToastInViewport(page, toastTitle);
  await screenshot(page, { path: `${stepToastScreenshotDir}/mobile.png` });
  await expect(page.getByRole('heading', { name: nextTitle, exact: true })).toBeVisible();
  await expect(page.getByTestId('lesson-problem')).toBeVisible();
  expect(advancedRun.currentPoint.title).toBe(nextTitle);

  await page.setViewportSize({ width: 1280, height: 900 });
  let runAfterAnswer = advancedRun;
  while (runAfterAnswer.points[1].status !== 'passed') {
    if (!runAfterAnswer.pendingProblem) runAfterAnswer = await nextProblemAndReload(page);
    runAfterAnswer = await answerAndReload(page, true);
  }
  expect(runAfterAnswer.pendingProblem).toBeUndefined();
  const sessionUrl = new URL(page.url());
  sessionUrl.searchParams.delete('step');
  await page.goto(sessionUrl.toString());
  await page.getByRole('button', { name: /Step 1 of \d+, passed/ }).click();
  await expect(page.getByTestId('lesson-step-content')).toBeVisible();
  await page.getByRole('button', { name: 'Practise this step', exact: true }).click();
  await expect
    .poll(async () => Boolean((await currentRun(page)).pendingPracticeProblem))
    .toBe(true);
  const ordinaryProblem = (await currentRun(page)).pendingPracticeProblem;
  if (!ordinaryProblem) throw new Error('Expected a practice question for the passed step');
  const ordinaryAnswer = await page.evaluate(async (id) => {
    const response = await fetch(`/api/test/lesson-problems/${id}/answer`);
    return response.json();
  }, ordinaryProblem.id);
  if (ordinaryProblem.exercise.type === 'mc') {
    const ids = Array.isArray(ordinaryAnswer.answer)
      ? ordinaryAnswer.answer
      : [ordinaryAnswer.answer];
    for (const optionId of ids) {
      await page.locator(`[id="${ordinaryProblem.exercise.id}-${optionId}"]`).click();
    }
  } else {
    const value =
      ordinaryAnswer.answer &&
      typeof ordinaryAnswer.answer === 'object' &&
      'text' in ordinaryAnswer.answer
        ? ordinaryAnswer.answer.text
        : ordinaryAnswer.answer;
    await page.getByLabel('Your answer').fill(String(value));
  }
  // The test server uses a fixed clock. Put this answer after the two passed steps.
  await page.route('**/run/answer', (route) =>
    route.continue({
      headers: { ...route.request().headers(), 'x-now': '2026-01-01T12:00:01.000Z' },
    }),
  );
  await page.getByRole('button', { name: 'Submit answer', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Another question', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Another question', exact: true })).toBeEnabled();
  await expect(page).toHaveURL(/[?&]step=1(?:&|$)/);
  await expect(page.getByRole('button', { name: 'Submit answer', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Ask the tutor', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Back', exact: true })).toHaveCount(0);
  await expect(page.getByText(toastTitle, { exact: true })).toBeHidden();
  await screenshot(page, {
    path: `${quizRetryScreenshotDir}/ordinary-practice-answer-desktop.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await screenshot(page, {
    path: `${quizRetryScreenshotDir}/ordinary-practice-answer-390.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  const practiceRun = await currentRun(page);
  const currentStepIndex = practiceRun.points.findIndex(
    (point: { id: string }) => point.id === practiceRun.currentPointId,
  );
  const currentStepButtonName = `Step ${currentStepIndex + 1} of ${practiceRun.points.length}, current`;
  expect(practiceRun.pendingProblem).toBeUndefined();
  await page.goBack();
  await expect(page).toHaveURL(sessionUrl.toString());
  await expect(page.getByRole('button', { name: 'Submit answer', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: /Step 1 of \d+, passed/ }).click();
  await expect(page.getByRole('button', { name: 'Practise this step', exact: true })).toBeVisible();
  await page.getByRole('button', { name: currentStepButtonName, exact: true }).click();
  await expect(
    page.getByRole('heading', { name: practiceRun.currentPoint.title, exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Submit answer', exact: true })).toBeEnabled();
});

test('leaving after a step resumes on the next knowledge point', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const { sessionId, nextTitle } = await passFirstKnowledgePoint(page);
  await advanceToNextStep(page);
  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  const currentLesson = navigation.getByText('Supervised learning', { exact: true });
  await expect(currentLesson).toHaveText('Supervised learning');
  await navigation.getByRole('link', { name: 'Learn', exact: true }).click();
  await expect(page).toHaveURL('/');
  await expect(currentLesson).toHaveCount(0);
  await page.getByRole('link', { name: 'Resume session', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/session/${sessionId}(?:\\?.*)?$`));
  await expect(page.getByRole('heading', { name: nextTitle, exact: true })).toBeVisible();
  await expect(currentLesson).toBeVisible();
  await expect(page.getByTestId('kp-checkpoint')).toHaveCount(0);
  await expect(page.getByTestId('lesson-problem')).toBeVisible();
  const resumedRun = await currentRun(page);
  expect(resumedRun.currentPoint.title).toBe(nextTitle);
  expect(resumedRun.pendingProblem).toBeTruthy();
});

test('passes every knowledge point and restores the exact problem and result after reloads', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const sessionId = await createSession(page);
  const firstStepTitle = await page.evaluate(async () => {
    const response = await fetch('/api/lessons/supervised-learning');
    const lesson = await response.json();
    return lesson.knowledge_points[0].title as string;
  });
  const fitsHeading = page.getByRole('heading', { name: "What you're learning", exact: true });
  await expect(fitsHeading).toHaveCount(0);
  await expect(
    page.getByText('Many useful tasks start with examples whose correct answers are already known'),
  ).toBeVisible();
  const workedExample = page.getByRole('heading', { name: 'Worked example', exact: true });
  await expect(workedExample).toBeVisible();
  await expect(workedExample.locator('xpath=../..')).toHaveAttribute('data-slot', 'card');
  await screenshot(page, {
    path: `${lessonCardScreenshotDir}/kp-runner-worked-example.png`,
    fullPage: true,
  });
  await screenshot(page, {
    path: `${screenshotDir}/explanation-first-problem.png`,
    fullPage: true,
  });

  let run = await currentRun(page);
  expect(run.pendingProblem.exercise.role).toBe('basics');
  expect(run.pendingProblem.exercise.id).toBe(`${run.points[0].id}-basics`);
  await expect(page.getByText('Question 1', { exact: true })).toBeVisible();
  await screenshot(page, {
    path: `${lessonQuizScreenshotDir}/step-question.png`,
    fullPage: true,
  });
  await expect(page.getByTestId('lesson-problem-prompt')).toContainText(
    'Which statement best describes the main idea of this concept?',
  );
  await screenshot(page.getByTestId('lesson-problem'), {
    path: `${mcShuffleScreenshotDir}/mc.png`,
  });
  const firstDisplayedOption = page.getByRole('radio').first();
  await firstDisplayedOption.focus();
  await page.keyboard.press('1');
  await expect(firstDisplayedOption).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByLabel('0 of 2 correct in a row')).toBeVisible();
  await expect(page.getByText('2 correct in a row', { exact: true })).toBeVisible();
  run = await answerAndReload(page, true);
  expect(run.points[0]).toMatchObject({ status: 'active', answered: 1, streak: 1 });
  await expect(page.getByLabel('1 of 2 correct in a row')).toBeVisible();
  await expect(
    page.getByText('1 more correct to finish', { exact: true }).filter({ visible: true }),
  ).toBeVisible();

  for (let pointIndex = 0; pointIndex < run.points.length; pointIndex += 1) {
    while (run.points[pointIndex].status !== 'passed') {
      if (!run.pendingProblem) run = await nextProblemAndReload(page, conceptId, true);
      run = await answerAndReload(page, true);
      if (pointIndex === 0 && run.points[0].streak === 1) {
        await expect(page.getByLabel('1 of 2 correct in a row')).toBeVisible();
        await screenshot(page, {
          path: `${screenshotDir}/correct-answer-streak.png`,
          fullPage: true,
        });
      }
      if (pointIndex === 0 && run.points[0].status === 'passed') {
        await expect(page.getByText('Correct · +15 XP')).toBeVisible();
        await expect(page.getByText('Question 2', { exact: true })).toBeVisible();
        await expect(page.getByText('Your answer:')).toHaveCount(0);
        await expect(page.getByText('Correct answer:')).toHaveCount(0);
        await screenshot(page, {
          path: `${screenshotDir}/knowledge-point-passed.png`,
          fullPage: true,
        });
      }
    }
    if (pointIndex < run.points.length - 1) {
      run = await nextProblemAndReload(page);
      if (pointIndex === 0) {
        await expect(fitsHeading).toHaveCount(0);
        const problem = page.getByTestId('lesson-problem');
        const problemId = await problem.getAttribute('data-problem-id');
        const firstStepButtonName = `Step 1 of ${run.points.length}, passed`;
        const currentStepIndex = run.points.findIndex(
          (point: { id: string }) => point.id === run.currentPointId,
        );
        expect(currentStepIndex).toBe(1);
        const currentStepButtonName = `Step ${currentStepIndex + 1} of ${run.points.length}, current`;

        await expect(problemId).toBeTruthy();
        await page.getByRole('button', { name: firstStepButtonName }).click();
        await expect(
          page.getByRole('heading', { name: firstStepTitle, exact: true }),
        ).toBeVisible();
        await expect(page.getByTestId('lesson-problem')).toHaveCount(0);
        await expect(page.getByRole('button', { name: 'Back', exact: true })).toHaveCount(0);
        await expect(page.getByRole('button', { name: firstStepButtonName })).toHaveAttribute(
          'aria-current',
          'step',
        );
        if (run.points.length > 2) {
          await expect(page.getByText('Step 3', { exact: true })).toBeVisible();
          await expect(page.getByRole('button', { name: /^Step 3 of/ })).toHaveCount(0);
        }
        await screenshot(page, {
          path: `${stepReviewScreenshotDir}/desktop-viewing.png`,
        });
        await page.setViewportSize({ width: 390, height: 844 });
        await screenshot(page, {
          path: `${stepReviewScreenshotDir}/mobile-viewing.png`,
        });
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.getByRole('button', { name: firstStepButtonName }).hover();
        await screenshot(page, {
          path: `${stepReviewScreenshotDir}/desktop-pills-hover.png`,
        });
        await expect(page.getByRole('button', { name: 'Back', exact: true })).toHaveCount(0);
        await page.getByRole('button', { name: currentStepButtonName, exact: true }).click();
        await expect(
          page.getByRole('heading', { name: run.currentPoint.title, exact: true }),
        ).toBeVisible();
        await expect(page.getByTestId('lesson-problem')).toHaveAttribute(
          'data-problem-id',
          problemId ?? '',
        );
        await screenshot(page, {
          path: `${stepReviewScreenshotDir}/desktop-current-step-pill.png`,
        });
        const quizUrl = new URL(page.url());
        quizUrl.searchParams.delete('step');
        await page.goto(quizUrl.toString());
        await expect(page.getByTestId('lesson-problem')).toHaveAttribute(
          'data-problem-id',
          problemId ?? '',
        );
      }
    }
  }

  expect(run.status).toBe('quiz');
  expect(run.xpEarned).toBe(60);
  await expect(page.getByTestId('lesson-steps-complete')).toBeVisible();
  await screenshot(page, {
    path: `${screenshotDir}/lesson-steps-complete.png`,
    fullPage: true,
  });
  const firstStepButtonName = `Step 1 of ${run.points.length}, passed`;
  await page.getByRole('button', { name: firstStepButtonName }).click();
  await expect(page.getByRole('heading', { name: firstStepTitle, exact: true })).toBeVisible();
  await expect(page.getByTestId('lesson-problem')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Back', exact: true })).toHaveCount(0);
  await expect(page.getByTestId('lesson-explain-chip')).toHaveAttribute(
    'aria-label',
    'Explain it, current',
  );
  await expect(page.getByTestId('lesson-quiz-chip')).toHaveAttribute(
    'aria-label',
    'Lesson quiz, upcoming',
  );
  await page.getByTestId('lesson-explain-chip').getByRole('button', { name: 'Explain it' }).click();
  await expect(page.getByTestId('lesson-steps-complete')).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByLabel('Your answer')).toBeVisible();
  await expect(page.getByTestId('exercise-prompt')).toContainText('Pick any real problem');
  await page.reload();
  await expect(page.getByLabel('Your answer')).toBeVisible();
  await page
    .getByLabel('Your answer')
    .fill(
      'Predict delivery time in minutes from distance and time of day. Inputs: distance and time of day; target: delivery time. Model: a line that combines the two inputs. Loss: squared error. Data: 5,000 past deliveries.',
    );
  const problemCard = page.getByTestId('session-exercise');
  const submitButton = problemCard.locator('button[type="submit"]');
  const submitButtonBefore = await submitButton.boundingBox();
  if (!submitButtonBefore) throw new Error('Submit answer button is not visible');
  await expect(submitButton.getByTestId('button-spinner')).toHaveCount(0);
  await screenshot(problemCard, {
    path: `${buttonLoadingScreenshotDir}/submit-idle.png`,
  });
  let markGradingRequestStarted!: () => void;
  let releaseGradingRequest!: () => void;
  const gradingRequestStarted = new Promise<void>((resolve) => {
    markGradingRequestStarted = resolve;
  });
  const gradingRequestGate = new Promise<void>((resolve) => {
    releaseGradingRequest = resolve;
  });
  await page.route('**/api/attempts', async (route) => {
    markGradingRequestStarted();
    await gradingRequestGate;
    const response = await route.fetch();
    await route.fulfill({ response });
  });
  await submitButton.click();
  await gradingRequestStarted;
  await expect(submitButton).toHaveAttribute('aria-busy', 'true');
  await expect(submitButton).toHaveAttribute('data-loading', 'true');
  await expect(submitButton).toBeDisabled();
  await expect(submitButton.getByTestId('button-spinner')).toBeVisible();
  await expect(submitButton.getByText('Submit answer', { exact: true })).toHaveCSS('opacity', '0');
  const submitButtonAfter = await submitButton.boundingBox();
  if (!submitButtonAfter) throw new Error('Loading Submit answer button is not visible');
  expect(Math.abs(submitButtonAfter.width - submitButtonBefore.width)).toBeLessThanOrEqual(0.5);
  expect(Math.abs(submitButtonAfter.height - submitButtonBefore.height)).toBeLessThanOrEqual(0.5);
  await expect
    .poll(() => submitButton.evaluate((element) => getComputedStyle(element).opacity))
    .toBe('1');
  await screenshot(problemCard, {
    path: `${buttonLoadingScreenshotDir}/submit-busy.png`,
  });
  releaseGradingRequest();
  const selfCheck = page.getByRole('button', { name: 'Submit self-check' });
  const retry = page.getByRole('button', { name: /Try again/ });
  const followUp = page.getByRole('button', { name: 'Submit again' });
  await expect
    .poll(
      async () =>
        (await selfCheck.isVisible()) ||
        (await retry.isVisible()) ||
        (await followUp.isVisible()) ||
        (await page.getByRole('button', { name: 'Continue' }).isVisible()),
    )
    .toBe(true);
  if (await selfCheck.isVisible()) {
    for (const checkbox of await page.getByRole('checkbox').all()) await checkbox.click();
    await selfCheck.click();
  } else if (await retry.isVisible()) {
    await retry.click();
  } else if (await followUp.isVisible()) {
    await followUp.click();
  }
  await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Model answer', { exact: true })).toBeVisible();
  await expect(page.getByText('Solution', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Your answer:', { exact: true })).toHaveCount(0);
  const finalActivity = await page.evaluate(async (session) => {
    const response = await fetch(`/api/sessions/${session}`);
    const data = await response.json();
    return data.activities.find(
      (item: { conceptId: string }) => item.conceptId === 'supervised-learning',
    );
  }, sessionId);
  expect(finalActivity.status).toBe('in_progress');
  expect(finalActivity.progress.completedExerciseIds).toContain('sl-explain-setup');
  expect(finalActivity.lastAttempt.exerciseId).toBe('sl-explain-setup');
  expect(finalActivity.lastAttempt.status).toBe('graded');
  expect(finalActivity.lastAttempt.yourAnswer).toContain('Predict delivery time');
  expect(page.url()).toContain(`/session/${sessionId}`);
  await page.goto('/lessons/supervised-learning');
  await expect(
    page.getByRole('heading', { name: "What you're learning", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText('Many useful tasks start with examples whose correct answers are already known'),
  ).toBeVisible();
});

test('shows a correct lesson-run solution without repeating generic feedback', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const db = createDb(env.TEST_DATABASE_URL);
  const [learner] = await db.select({ id: users.id }).from(users).limit(1);
  if (!learner) throw new Error('Missing E2E learner');
  const [session] = await db
    .insert(studySessions)
    .values({
      userId: learner.id,
      kind: 'weekday',
      plannedMinutes: 20,
      status: 'active',
      startedAt: new Date(),
    })
    .returning();
  if (!session) throw new Error('Could not create practice session');
  const [activity] = await db
    .insert(sessionActivities)
    .values({
      sessionId: session.id,
      idx: 0,
      kind: 'learn',
      conceptId: 'loss-functions',
      exerciseIds: [],
      plannedMinutes: 5,
      status: 'in_progress',
    })
    .returning();
  await db.$client.end();
  if (!activity) throw new Error('Could not create practice activity');

  await page.goto(`/session/${session.id}`);
  await expect(page.getByText('Question 1', { exact: true })).toBeVisible();
  await expect
    .poll(async () => (await currentRun(page, 'loss-functions'))?.pendingProblem?.id)
    .toBeTruthy();
  let run = await currentRun(page, 'loss-functions');
  expect(run.pendingProblem.exercise.id).toBe('loss-functions-fixture-1-basics');
  run = await answerAndReload(page, true, 'loss-functions');
  run = await nextProblemAndReload(page, 'loss-functions');
  expect(run.pendingProblem.exercise.id).toBe('loss-functions-fixture-practice-1');
  run = await answerAndReload(page, true, 'loss-functions');
  expect(run.lastAnsweredProblem.exercise.id).toBe('loss-functions-fixture-practice-1');

  const status = page.getByTestId('lesson-problem').getByRole('status');
  await expect(status).toContainText('Correct');
  await expect(status.getByText(/^Correct(?: · \+\d+ XP)?$/)).toHaveCount(1);
  await expect(status.getByText('Correct.', { exact: true })).toHaveCount(0);
  await expect(status).toContainText('1 + 1 = 2.');
  await expect(page.getByText('Solution', { exact: true })).toHaveCount(0);
  await screenshot(page, {
    path: `${feedbackCorrectScreenshotDir}/correct.png`,
    fullPage: true,
  });
});

test('Enter advances a correct knowledge-point answer without another answer POST', async ({
  page,
}) => {
  const db = createDb(env.TEST_DATABASE_URL);
  const [learner] = await db.select({ id: users.id }).from(users).limit(1);
  if (!learner) throw new Error('Missing E2E learner');
  const [session] = await db
    .insert(studySessions)
    .values({
      userId: learner.id,
      kind: 'weekday',
      plannedMinutes: 20,
      status: 'active',
      startedAt: new Date('2026-01-01T12:00:00.000Z'),
    })
    .returning();
  if (!session) throw new Error('Could not create lesson session');
  const [activity] = await db
    .insert(sessionActivities)
    .values({
      sessionId: session.id,
      idx: 0,
      kind: 'learn',
      conceptId: 'loss-functions',
      exerciseIds: [],
      plannedMinutes: 5,
      status: 'in_progress',
    })
    .returning();
  await db.$client.end();
  if (!activity) throw new Error('Could not create lesson activity');

  await page.goto(`/session/${session.id}`);
  await expect(page.getByText('Question 1', { exact: true })).toBeVisible();
  let run = await currentRun(page, 'loss-functions');
  run = await answerAndReload(page, false, 'loss-functions');
  run = await nextProblemAndReload(page, 'loss-functions');
  expect(run.pendingProblem.exercise.id).toBe('loss-functions-fixture-practice-1');
  expect(run.pendingProblem.exercise.type).toBe('numeric');
  const answer = await page.evaluate(async (problemId: string) => {
    const response = await fetch(`/api/test/lesson-problems/${problemId}/answer`);
    return (await response.json()).answer;
  }, run.pendingProblem.id);
  const problemId = run.pendingProblem.id as string;
  let answerPostCount = 0;
  page.on('request', (request) => {
    if (
      request.url().endsWith('/api/lessons/loss-functions/run/answer') &&
      request.method() === 'POST'
    ) {
      answerPostCount += 1;
    }
  });

  const answerField = page.getByLabel('Your answer');
  await answerField.fill(String(answer));
  const answerResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/lessons/loss-functions/run/answer') &&
      response.request().method() === 'POST',
  );
  await answerField.press('Enter');
  expect((await answerResponse).status()).toBe(200);
  await expect(page.getByText(/^Correct(?: · \+\d+ XP)?$/)).toHaveCount(1);
  await expect(answerField).toBeFocused();
  await expect(answerField).toHaveAttribute('readonly', '');
  await expectEnterToAdvance(page, 'loss-functions', problemId);
  await expect(page.getByTestId('lesson-problem')).not.toHaveAttribute(
    'data-problem-id',
    problemId,
  );
  await expect(page.getByText('Not quite', { exact: true })).toHaveCount(0);
  expect(answerPostCount).toBe(1);
});

test('Next focuses the next typed lesson answer', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const sessionId = await createLessonActivitySession(
    'loss-functions',
    'loss-functions-fixture-1',
    'loss-functions-fixture-1-basics',
  );
  await page.goto(`/session/${sessionId}`);
  await expect
    .poll(async () => (await currentRun(page, 'loss-functions'))?.pendingProblem?.id)
    .toBeTruthy();
  let run = await currentRun(page, 'loss-functions');
  expect(run.pendingProblem.exercise.type).toBe('mc');
  await answerAndReload(page, false, 'loss-functions');
  run = await nextProblemAndReload(page, 'loss-functions');
  expect(run.pendingProblem.exercise.id).toBe('loss-functions-fixture-practice-1');
  expect(run.pendingProblem.exercise.type).toBe('numeric');
  const answer = await page.evaluate(async (problemId: string) => {
    const response = await fetch(`/api/test/lesson-problems/${problemId}/answer`);
    return (await response.json()).answer;
  }, run.pendingProblem.id);

  const answerField = page.getByLabel('Your answer');
  await expect(answerField).toBeFocused();
  await answerField.fill(String(answer));
  const answerResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/lessons/loss-functions/run/answer') &&
      response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Submit answer' }).click();
  expect((await answerResponse).status()).toBe(200);
  await expect(page.getByText(/^Correct(?: · \+\d+ XP)?$/)).toBeVisible();

  const nextButton = page.getByTestId('lesson-problem').getByRole('button', { name: /^Next/ });
  const nextResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/lessons/loss-functions/run') &&
      response.request().method() === 'POST',
  );
  await nextButton.click();
  expect((await nextResponse).status()).toBe(200);
  await expect
    .poll(async () => (await currentRun(page, 'loss-functions'))?.pendingProblem?.id)
    .not.toBe(run.pendingProblem.id);
  const nextRun = await currentRun(page, 'loss-functions');
  expect(nextRun.pendingProblem.exercise.type).toBe('numeric');

  const nextAnswerField = page.getByLabel('Your answer');
  await expect(nextAnswerField).toBeFocused();
  await screenshot(page, {
    path: `${answerAutofocusScreenshotDir}/after-next.png`,
  });
  await nextAnswerField.fill('typed into the focused answer');
  await expect(nextAnswerField).toHaveValue('typed into the focused answer');
});

test('Next preserves focus in the tutor composer', async ({ page }) => {
  const sessionId = await createLessonActivitySession(
    'loss-functions',
    'loss-functions-fixture-1',
    'loss-functions-fixture-practice-1',
  );
  await page.goto(`/session/${sessionId}`);
  await expect
    .poll(async () => (await currentRun(page, 'loss-functions'))?.pendingProblem?.id)
    .toBeTruthy();
  const run = await currentRun(page, 'loss-functions');
  expect(run.pendingProblem.exercise.type).toBe('numeric');

  const problemCard = page.getByTestId('lesson-problem');
  await problemCard.getByRole('button', { name: 'Ask the tutor' }).click();
  const tutorComposer = page
    .getByRole('complementary', { name: 'Tutor' })
    .getByLabel('Ask the tutor');
  await expect(tutorComposer).toBeFocused();

  const answer = await page.evaluate(async (problemId: string) => {
    const response = await fetch(`/api/test/lesson-problems/${problemId}/answer`);
    return (await response.json()).answer;
  }, run.pendingProblem.id);
  await page.getByLabel('Your answer').fill(String(answer));
  const answerResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/lessons/loss-functions/run/answer') &&
      response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Submit answer' }).click();
  expect((await answerResponse).status()).toBe(200);
  await expect(page.getByText(/^Correct(?: · \+\d+ XP)?$/)).toBeVisible();

  await tutorComposer.focus();
  await expect(tutorComposer).toBeFocused();
  const nextButton = page.getByTestId('lesson-problem').getByRole('button', { name: /^Next/ });
  const nextResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/lessons/loss-functions/run') &&
      response.request().method() === 'POST',
  );
  await nextButton.evaluate((button) => (button as HTMLButtonElement).click());
  expect((await nextResponse).status()).toBe(200);
  await expect
    .poll(async () => (await currentRun(page, 'loss-functions'))?.pendingProblem?.id)
    .not.toBe(run.pendingProblem.id);
  await expect(tutorComposer).toBeFocused();
});

test('LessonRunner advances from a locked expression textarea with Enter', async ({ page }) => {
  const sessionId = await createLessonActivitySession(
    'derivatives',
    'derivatives-fixture-1',
    'dx-derivatives',
  );
  await page.goto(`/session/${sessionId}`);
  await expect
    .poll(async () => (await currentRun(page, 'derivatives'))?.pendingProblem?.id)
    .toBeTruthy();
  const run = await currentRun(page, 'derivatives');
  expect(run.currentPointId).toBe('derivatives-fixture-1');
  expect(run.pendingProblem.exercise).toMatchObject({
    id: 'dx-derivatives',
    type: 'expression',
  });
  await expect(page.getByTestId('lesson-problem')).toHaveAttribute(
    'data-problem-id',
    run.pendingProblem.id,
  );
  const answer = await page.evaluate(async (problemId: string) => {
    const response = await fetch(`/api/test/lesson-problems/${problemId}/answer`);
    return (await response.json()).answer;
  }, run.pendingProblem.id);
  const problemId = run.pendingProblem.id as string;
  let answerPostCount = 0;
  page.on('request', (request) => {
    if (
      request.url().endsWith('/api/lessons/derivatives/run/answer') &&
      request.method() === 'POST'
    ) {
      answerPostCount += 1;
    }
  });
  const answerField = page.getByLabel('Your answer');
  await answerField.fill(String(answer));
  const answerResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/lessons/derivatives/run/answer') &&
      response.request().method() === 'POST',
  );
  await answerField.press('Enter');
  expect((await answerResponse).status()).toBe(200);
  await expect(page.getByText(/^Correct(?: · \+\d+ XP)?$/)).toHaveCount(1);
  await expect(answerField).toBeFocused();
  await expect(answerField).toHaveAttribute('readonly', '');
  await expectEnterToAdvance(page, 'derivatives', problemId);
  expect(answerPostCount).toBe(1);
});

test('LessonRunner advances after MC feedback when the selected label focuses its radio group', async ({
  page,
}) => {
  const sessionId = await createLessonActivitySession(
    'derivatives',
    'derivatives-fixture-1',
    'derivatives-fixture-1-basics',
  );
  await page.goto(`/session/${sessionId}`);
  await expect
    .poll(async () => (await currentRun(page, 'derivatives'))?.pendingProblem?.id)
    .toBeTruthy();
  const run = await currentRun(page, 'derivatives');
  const problem = run.pendingProblem;
  expect(problem.exercise.type).toBe('mc');
  await expect(page.getByRole('radiogroup').locator('label')).toHaveText([
    /^A\./,
    /^B\./,
    /^C\./,
    /^D\./,
  ]);
  await expect(page.getByTestId('lesson-problem')).toHaveAttribute('data-problem-id', problem.id);
  const answer = await page.evaluate(async (problemId: string) => {
    const response = await fetch(`/api/test/lesson-problems/${problemId}/answer`);
    return (await response.json()).answer;
  }, problem.id);
  const answerId = Array.isArray(answer) ? answer[0] : answer;
  const radio = page.locator(`[id="${problem.exercise.id}-${answerId}"]`);
  await radio.click();
  const answerResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/lessons/derivatives/run/answer') &&
      response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Submit answer' }).click();
  expect((await answerResponse).status()).toBe(200);
  await expect(page.getByText(/^Correct(?: · \+\d+ XP)?$/)).toHaveCount(1);
  const selectedLabel = page.locator('[data-option-state="correct"]');
  await selectedLabel.click({ force: true });
  const radioGroup = page.getByRole('radiogroup');
  await expect(radioGroup).toBeFocused();
  await expectEnterToAdvance(page, 'derivatives', problem.id);
});

test('typing a question mark in the tutor composer does not show shortcut help', async ({
  page,
}) => {
  const sessionId = await createPracticeActivitySession();
  await page.goto(`/session/${sessionId}`);
  const exercise = page.getByTestId('session-exercise');
  await expect(exercise).toBeVisible();
  await page.getByRole('button', { name: 'Ask the tutor' }).click();
  const tutor = page.getByRole('complementary', { name: 'Tutor' });
  const textarea = tutor.getByLabel('Ask the tutor');
  await textarea.pressSequentially('?');
  await expect(textarea).toHaveValue('?');
  await expect(exercise.getByText(/Enter submits/)).toHaveCount(0);
});

test('asking the tutor does not block a correct answer from completing the step', async ({
  page,
}) => {
  await createSession(page);
  let run = await answerAndReload(page, true);
  expect(run.points[0]).toMatchObject({ status: 'active', streak: 1 });

  run = await nextProblemAndReload(page);
  await page.getByRole('button', { name: 'Ask the tutor' }).click();
  const tutor = page.getByRole('complementary', { name: 'Tutor' });
  const question = 'Can you explain the reasoning for this question?';
  await tutor.getByLabel('Ask the tutor').fill(question);
  await tutor.getByLabel('Ask the tutor').press('Enter');
  await expect(tutor.getByTestId('tutor-user-message').filter({ hasText: question })).toBeVisible();
  await expect(
    tutor.getByTestId('tutor-assistant-message').filter({ hasText: `Tutor reply to: ${question}` }),
  ).toBeVisible();

  run = await answerAndReload(page, true);
  expect(run.points[0]).toMatchObject({ status: 'passed', streak: 2 });
  expect(run.lastAnsweredProblem.result).not.toHaveProperty('assisted');
  await expect(page.getByTestId('lesson-problem').getByRole('status')).toContainText('Correct');
  await expect(page.getByText(/doesn't count|without help|with help/)).toHaveCount(0);
  await expect(page.getByText('Step complete', { exact: true })).toBeVisible();
  await expect(
    tutor.getByTestId('tutor-assistant-message').filter({ hasText: `Tutor reply to: ${question}` }),
  ).toBeVisible();
  await page.getByText('Step complete', { exact: true }).scrollIntoViewIfNeeded();
  await screenshot(page, {
    path: 'test-results/academy-streak-assisted.png',
    fullPage: false,
  });
  run = await nextProblemAndReload(page);
  run = await answerAndReload(page, true);
  expect(run.points[0]).toMatchObject({ status: 'passed', streak: 2 });
  expect(run.points[1]).toMatchObject({ status: 'active', streak: 1 });
});

test('reloading restores progress earned before tutor-assisted answers counted', async ({
  page,
}) => {
  await createSession(page);
  const initial = await currentRun(page);
  const first = initial.pending;
  const db = createDb(env.TEST_DATABASE_URL);
  try {
    await db
      .update(lessonProblems)
      .set({ correct: 1, answeredAt: new Date('2026-01-01T12:00:01Z') })
      .where(eq(lessonProblems.id, first.id));
    await db.insert(lessonProblems).values(
      [2, 3, 4].map((position) => ({
        runId: initial.id,
        knowledgePointId: first.knowledgePointId,
        round: first.round,
        position,
        exerciseId: first.exerciseId,
        seed: first.seed,
        assisted: true,
        correct: position < 4 ? 1 : null,
        servedAt: new Date(`2026-01-01T12:00:0${position}Z`),
        answeredAt: position < 4 ? new Date(`2026-01-01T12:00:0${position}Z`) : null,
      })),
    );
  } finally {
    await db.$client.end();
  }
  const synchronized = page.waitForResponse(
    (response) => response.url().endsWith('/run') && response.request().method() === 'POST',
  );
  await page.reload();
  expect((await synchronized).status()).toBe(200);
  const recovered = await currentRun(page);
  expect(recovered.needsProgressSync).toBeUndefined();
  expect(recovered.points[0]).toMatchObject({ status: 'passed', streak: 2 });
  expect(recovered.pending.knowledgePointId).not.toBe(first.knowledgePointId);
  expect(recovered.xpEarned).toBe(15);
  const pendingPointIndex = recovered.points.findIndex(
    (point: { id: string }) => point.id === recovered.pending.knowledgePointId,
  );
  expect(pendingPointIndex).toBeGreaterThanOrEqual(0);
  await page
    .getByRole('button', {
      name: `Step ${pendingPointIndex + 1} of ${recovered.points.length}, current`,
    })
    .click();
  await expect(page.getByTestId('lesson-problem')).toHaveAttribute(
    'data-problem-id',
    recovered.pending.id,
  );
  await page.reload();
  expect((await currentRun(page)).xpEarned).toBe(15);
});

test('explains when a final explain question is locked after the last try', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const db = createDb(env.TEST_DATABASE_URL);
  const [learner] = await db.select({ id: users.id }).from(users).limit(1);
  if (!learner) throw new Error('Missing E2E learner');
  const [session] = await db
    .insert(studySessions)
    .values({
      userId: learner.id,
      kind: 'weekday',
      plannedMinutes: 20,
      status: 'active',
      startedAt: new Date('2026-01-01T12:00:00.000Z'),
    })
    .returning();
  if (!session) throw new Error('Could not create final-question session');
  const [activity] = await db
    .insert(sessionActivities)
    .values({
      sessionId: session.id,
      idx: 0,
      kind: 'learn',
      conceptId: 'supervised-learning',
      exerciseIds: ['sl-explain-setup'],
      plannedMinutes: 10,
      status: 'in_progress',
      progress: { lessonRunnerContinued: true },
    })
    .returning();
  await db.$client.end();
  if (!activity) throw new Error('Could not create final-question activity');

  await page.goto(`/session/${session.id}`);
  await expect(page.getByText('Explain it in your own words', { exact: true })).toBeVisible();
  await expect(page.getByTestId('exercise-prompt')).toBeVisible();

  const answer = page.getByLabel('Your answer');
  await answer.fill('A model uses inputs to predict a target.');
  await page.getByRole('button', { name: 'Submit answer' }).click();
  await expect(page.getByText('Almost', { exact: true })).toBeVisible();
  await expect(
    page.getByText(
      'That was your last try at this question. Read the model answer, then press Continue.',
      { exact: true },
    ),
  ).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Submit again' })).toBeVisible();

  await answer.fill('A model uses inputs to predict a target, and loss measures its errors.');
  await page.getByRole('button', { name: 'Submit again' }).click();
  await expect(page.getByText('Partly correct', { exact: true })).toBeVisible();
  await expect(
    page.getByText(
      'That was your last try at this question. Read the model answer, then press Continue.',
      { exact: true },
    ),
  ).toBeVisible();
  await expect(
    page.getByText(
      'That was your last try at this question. Read the model answer, then press Continue.',
      { exact: true },
    ),
  ).toHaveCount(1);
  await expect(answer).toHaveAttribute('readonly', '');
  await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Submit answer', exact: true })).toHaveCount(0);
  await screenshot(page, {
    path: `${lastTryScreenshotDir}/final-explain-locked.png`,
    fullPage: true,
  });
});

test('session inline checks remove Submit after the final retry', async ({ page }) => {
  const db = createDb(env.TEST_DATABASE_URL);
  const [learner] = await db.select({ id: users.id }).from(users).limit(1);
  if (!learner) throw new Error('Missing E2E learner');
  const [session] = await db
    .insert(studySessions)
    .values({
      userId: learner.id,
      kind: 'weekday',
      plannedMinutes: 20,
      status: 'active',
      startedAt: new Date('2026-01-01T12:00:00.000Z'),
    })
    .returning();
  if (!session) throw new Error('Could not create inline-check session');
  await db.insert(sessionActivities).values({
    sessionId: session.id,
    idx: 0,
    kind: 'learn',
    conceptId,
    exerciseIds: ['sl-explain-setup'],
    plannedMinutes: 10,
    status: 'in_progress',
    progress: {},
  });
  await db.$client.end();

  await page.route(`**/api/lessons/${conceptId}`, async (route) => {
    const response = await route.fetch();
    const lesson = await response.json();
    delete lesson.knowledge_points;
    lesson.blocks = [{ kind: 'worked', md: 'Inline check fixture.', exercise: 'sl-explain-setup' }];
    await route.fulfill({ response, json: lesson });
  });
  await page.route(`**/api/sessions/${session.id}`, async (route) => {
    const response = await route.fetch();
    const payload = await response.json();
    payload.activities[0].lessonRunner = false;
    await route.fulfill({ response, json: payload });
  });
  await page.goto(`/session/${session.id}`);

  const answer = page.getByLabel('Your answer');
  await answer.fill('A model uses inputs to predict a target.');
  await page.getByRole('button', { name: 'Submit answer', exact: true }).click();
  await expect(page.getByText('Almost', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Submit answer', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue to practice' })).toBeDisabled();

  await answer.fill('A model uses inputs to predict a target, and loss measures its errors.');
  await page.getByRole('button', { name: 'Submit answer', exact: true }).click();
  await expect(page.getByText('Partly correct', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Submit answer', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Continue to practice' })).toBeEnabled();
});

test('a legacy v1 learn activity resumes through the KP runner and final question', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const db = createDb(env.TEST_DATABASE_URL);
  const [learner] = await db.select({ id: users.id }).from(users).limit(1);
  if (!learner) throw new Error('Missing E2E learner');
  const [session] = await db
    .insert(studySessions)
    .values({
      userId: learner.id,
      kind: 'weekday',
      plannedMinutes: 60,
      status: 'active',
      startedAt: new Date('2026-01-01T12:00:00.000Z'),
    })
    .returning();
  if (!session) throw new Error('Could not create legacy session');
  const [activity] = await db
    .insert(sessionActivities)
    .values({
      sessionId: session.id,
      idx: 0,
      kind: 'learn',
      conceptId: 'vectors',
      exerciseIds: ['vectors-component-sum'],
      plannedMinutes: 20,
      status: 'in_progress',
    })
    .returning();
  await db.$client.end();
  if (!activity) throw new Error('Could not create legacy learn activity');

  await page.goto(`/session/${session.id}`);
  await expect(page.getByText('Question 1', { exact: true })).toBeVisible();
  await expect
    .poll(async () => (await currentRun(page, 'vectors'))?.pendingProblem?.id)
    .toBeTruthy();
  let run = await currentRun(page, 'vectors');
  expect(run.currentPointId).toBe('vectors-fixture-1');
  expect(run.points[0]).toMatchObject({ status: 'active', round: 1, answered: 0 });

  while (run.status === 'in_progress') {
    run = run.pendingProblem
      ? await answerAndReload(page, true, 'vectors')
      : await nextProblemAndReload(page, 'vectors');
  }
  expect(run.status).toBe('quiz');
  await expect(page.getByTestId('lesson-steps-complete')).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('section > header h2')).toHaveText('Explain it in your own words');
  await expect(page.getByTestId('explain-memory-note')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'View full lesson' })).toHaveCount(0);
  const stepChips = page.getByTestId('lesson-step-chip');
  await expect(stepChips).not.toHaveCount(0);
  for (const stepChip of await stepChips.all()) {
    await expect(stepChip).toHaveText(/^✓ Step \d+$/);
    await expect(stepChip.locator('button')).toHaveCount(1);
  }
  const explainChip = page.getByTestId('lesson-explain-chip');
  await expect(explainChip).toHaveAttribute('aria-label', 'Explain it, current');
  await expect(explainChip).toHaveText('Explain it');
  const quizChip = page.getByTestId('lesson-quiz-chip');
  await expect(quizChip).toHaveAttribute('aria-label', 'Lesson quiz, upcoming');
  await screenshot(page, {
    path: `${explainItScreenshotDir}/final-before-1280.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await screenshot(page, {
    path: `${explainItScreenshotDir}/final-before-390.png`,
    fullPage: true,
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.getByTestId('exercise-prompt')).toContainText(
    "Explain what a vector's magnitude represents.",
  );
  const migrated = await page.evaluate(
    async ({ sessionId, activityId }) => {
      const response = await fetch(`/api/sessions/${sessionId}`);
      const data = await response.json();
      return data.activities.find((item: { id: string }) => item.id === activityId);
    },
    { sessionId: session.id, activityId: activity.id },
  );
  expect(migrated.exerciseIds).toEqual(['vectors-fixture-final']);
  expect(migrated.progress.lessonRunnerContinued).toBe(true);
  expect(migrated.status).toBe('in_progress');
  await page.reload();
  await expect(page.getByTestId('exercise-prompt')).toContainText(
    "Explain what a vector's magnitude represents.",
  );
  await page.getByLabel('Your answer').fill("A vector's magnitude is its length.");
  await page.getByRole('button', { name: 'Submit answer' }).click();
  const selfCheck = page.getByRole('button', { name: 'Submit self-check' });
  const retry = page.getByRole('button', { name: /Try again/ });
  const followUp = page.getByRole('button', { name: 'Submit again' });
  const nextStep = page.getByTestId('almost-next-step');
  const continueButton = page.getByRole('button', { name: 'Continue' });
  await expect
    .poll(
      async () =>
        (await selfCheck.isVisible()) ||
        (await retry.isVisible()) ||
        (await followUp.isVisible()) ||
        (await continueButton.isVisible()),
    )
    .toBe(true);
  if (await selfCheck.isVisible()) {
    for (const checkbox of await page.getByRole('checkbox').all()) await checkbox.click();
    await selfCheck.click();
  } else if (await retry.isVisible()) {
    await retry.click();
  } else if (await followUp.isVisible()) {
    await expect(nextStep).toBeVisible();
    await expect(nextStep).toContainText('Submit again');
    await expect(nextStep).toContainText('one more try');
    await followUp.click();
    await expect(nextStep).toHaveCount(0);
  }
  await expect(page.getByText('Model answer', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'View full lesson' })).toBeVisible();
  await expect(page.getByText('Partly correct · +5 XP', { exact: true })).toBeVisible();
  await expect(page.getByText('Your answer:', { exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Your answer')).toHaveAttribute('readonly', '');
  await screenshot(page, {
    path: `${explainItScreenshotDir}/final-after-1280.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await screenshot(page, {
    path: `${explainItScreenshotDir}/final-after-390.png`,
    fullPage: true,
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.setViewportSize({ width: 1280, height: 900 });
  await screenshot(page, {
    path: `${finalContinueScreenshotDir}/after-submit.png`,
    fullPage: true,
  });
  await continueButton.click();
  await expect(page.getByTestId('lesson-quiz-intro')).toBeVisible();
  await expect(explainChip).toHaveText('✓ Explain it');
  await expect(quizChip).toHaveAttribute('aria-label', 'Lesson quiz, current');
  await expect(page.getByText('Your answer:', { exact: true })).toHaveCount(0);
  const lessonStepsRow = page.getByRole('list', { name: 'Lesson steps' });
  await screenshot(lessonStepsRow, {
    path: `${explainItScreenshotDir}/quiz-chips-1280.png`,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await screenshot(lessonStepsRow, {
    path: `${explainItScreenshotDir}/quiz-chips-390.png`,
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.setViewportSize({ width: 1280, height: 900 });
  await screenshot(page, {
    path: `${finalContinueScreenshotDir}/after-single-continue.png`,
    fullPage: true,
  });
  const continued = await page.evaluate(
    async ({ sessionId, activityId }) => {
      const response = await fetch(`/api/sessions/${sessionId}`);
      const data = await response.json();
      return data.activities.find((item: { id: string }) => item.id === activityId);
    },
    { sessionId: session.id, activityId: activity.id },
  );
  expect(continued.status).toBe('in_progress');
  expect(continued.progress.finalQuestionContinued).toBe(true);
  expect(continued.lastAttempt).toMatchObject({
    exerciseId: 'vectors-fixture-final',
    xpAwarded: 5,
  });

  await page.goto('/');
  const progressPercent = Math.round(((run.points.length + 1) / (run.points.length + 2)) * 100);
  await expect(page.getByText(`${progressPercent}% complete · Quiz remaining`)).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Lesson progress' })).toHaveAttribute(
    'aria-valuenow',
    String(progressPercent),
  );
  await screenshot(page, {
    path: `${explainItScreenshotDir}/home-progress-1280.png`,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByText(`${progressPercent}% complete · Quiz remaining`)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await screenshot(page, {
    path: `${explainItScreenshotDir}/home-progress-390.png`,
  });
  await page.getByRole('link', { name: 'Resume session' }).click();
  await expect(page.getByTestId('lesson-quiz-intro')).toBeVisible();
});

test('three misses pause a lesson until the next local day, then eligible retry starts at step one', async ({
  page,
}) => {
  const sessionId = await createSession(page);
  let run = await currentRun(page);
  for (let answerIndex = 0; answerIndex < 3; answerIndex += 1) {
    run = await answerAndReload(page, false);
    if (answerIndex === 0) {
      expect(run.points[0]).toMatchObject({ status: 'active', answered: 1, streak: 0 });
    }
    if (answerIndex === 0) {
      await expect(page.getByText('Your answer:')).toHaveCount(0);
      await expect(page.getByText('Correct answer:')).toHaveCount(0);
      await screenshot(page, {
        path: `${screenshotDir}/wrong-answer.png`,
        fullPage: true,
      });
    }
    if (answerIndex < 2) run = await nextProblemAndReload(page);
  }
  expect(run.status).toBe('needs_retry');
  await expect(page.getByText('This lesson is paused.')).toBeVisible();
  await expect(page.getByText('It comes back tomorrow.')).toBeVisible();
  await expect(page.getByLabel('Your answer')).toHaveCount(0);
  await expect(page.locator('[data-problem-id]')).toHaveCount(0);

  const db = createDb(env.TEST_DATABASE_URL);
  try {
    const [session] = await db
      .select({ userId: studySessions.userId })
      .from(studySessions)
      .where(eq(studySessions.id, sessionId));
    if (!session) throw new Error('Missing test session');
    await db
      .update(lessonRuns)
      .set({ retryAfter: new Date('2025-12-31T00:00:00.000Z') })
      .where(and(eq(lessonRuns.userId, session.userId), eq(lessonRuns.conceptId, conceptId)));
  } finally {
    await db.$client.end();
  }

  await page.reload();
  await expect(page.getByTestId('lesson-problem')).toBeVisible();
  await expect(page.getByText('This lesson is paused.')).toHaveCount(0);
  await expect.poll(async () => (await currentRun(page)).points[0].round).toBe(2);
});
