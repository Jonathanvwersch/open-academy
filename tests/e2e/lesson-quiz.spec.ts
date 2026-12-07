import { mkdirSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';
import { eq } from 'drizzle-orm';
import { env } from '../../apps/api/src/config.js';
import { createDb } from '../../apps/api/src/db/client.js';
import {
  attempts,
  lessonProblems,
  lessonQuizItems,
  sessionActivities,
  users,
} from '../../apps/api/src/db/schema.js';
import { screenshot } from './diagnostic-screenshot.js';
import {
  conceptId,
  createSession,
  currentRun,
  resetLessonRunnerLearner,
} from './lesson-runner-fixture.js';

const lessonQuizScreenshotDir = 'test-results/screenshots/shots/lesson-quiz';
const quizUiScreenshotDir = 'test-results/screenshots/screenshots/quiz-ui';
const spacedReviewScreenshotDir = 'test-results/screenshots/screenshots/spaced-review';
const failedQuizScreenshotDir = 'test-results/screenshots/failed-quiz';
const quizRetryScreenshotDir = 'test-results/screenshots/quiz-retry';
const quizReviseScreenshotDir = 'test-results/screenshots/quiz-revise';
mkdirSync(quizUiScreenshotDir, { recursive: true });
mkdirSync(lessonQuizScreenshotDir, { recursive: true });
mkdirSync(spacedReviewScreenshotDir, { recursive: true });
mkdirSync(failedQuizScreenshotDir, { recursive: true });
mkdirSync(quizRetryScreenshotDir, { recursive: true });
mkdirSync(quizReviseScreenshotDir, { recursive: true });

type QuizItemForForm = {
  id: string;
  exercise: {
    id: string;
    type: string;
    multi?: boolean;
    options?: Array<{ id: string; text: string }>;
    code?: string;
    fix_options?: Array<{ id: string; text: string }>;
  };
};

function wrongQuizAnswer(item: QuizItemForForm, answer: unknown): unknown {
  if (item.exercise.type === 'mc') {
    const correctIds = new Set(Array.isArray(answer) ? answer : [answer]);
    const wrongOption = item.exercise.options?.find((option) => !correctIds.has(option.id));
    return item.exercise.multi ? [wrongOption?.id ?? 'incorrect-option'] : wrongOption?.id;
  }
  if (item.exercise.type === 'debug') {
    const correct = answer as { line: number; fixId: string };
    const lineCount = item.exercise.code?.split(/\\n|\n/).length ?? 0;
    const wrongLine = correct.line === 1 ? 2 : 1;
    const wrongFix = item.exercise.fix_options?.find((option) => option.id !== correct.fixId);
    return {
      line: wrongLine <= lineCount ? wrongLine : correct.line + 1,
      fixId: wrongFix?.id ?? '',
    };
  }
  return typeof answer === 'number' ? answer + 1_000_000 : `${String(answer)} incorrect`;
}

async function fillQuizAnswer(page: Page, item: QuizItemForForm, answer: unknown) {
  if (item.exercise.type === 'mc') {
    const selectedIds = new Set(
      (Array.isArray(answer) ? answer : [answer]).filter(
        (value): value is string => typeof value === 'string',
      ),
    );
    for (const option of item.exercise.options ?? []) {
      const controlId = `${item.exercise.id}-${option.id}`;
      const control = page.locator(`#${controlId}`);
      const selected = (await control.getAttribute('aria-checked')) === 'true';
      if (selected !== selectedIds.has(option.id)) {
        await page.locator(`label[for="${controlId}"]`).click();
      }
    }
    return;
  }
  if (item.exercise.type === 'debug') {
    const value = answer as { line: number; fixId: string };
    const fix = item.exercise.fix_options?.find((option) => option.id === value.fixId);
    if (!fix) throw new Error(`Missing debug fix option ${value.fixId}`);
    await page.getByLabel('Buggy line').click();
    await page.getByRole('option', { name: `Line ${value.line}` }).click();
    await page.getByLabel('Fix').click();
    await page.getByRole('option').filter({ hasText: fix.text }).click();
    return;
  }
  const value =
    typeof answer === 'object' && answer !== null && 'text' in answer
      ? (answer as { text: unknown }).text
      : answer;
  await page.getByLabel('Your answer').fill(String(value ?? ''));
}

async function expectQuizAnswerPrefilled(page: Page, item: QuizItemForForm, answer: unknown) {
  if (item.exercise.type === 'mc') {
    const selectedIds = new Set(
      (Array.isArray(answer) ? answer : [answer]).filter(
        (value): value is string => typeof value === 'string',
      ),
    );
    for (const option of item.exercise.options ?? []) {
      await expect(page.locator(`#${item.exercise.id}-${option.id}`)).toHaveAttribute(
        'aria-checked',
        String(selectedIds.has(option.id)),
      );
    }
    return;
  }
  if (item.exercise.type === 'debug') {
    const value = answer as { line: number; fixId: string };
    const fix = item.exercise.fix_options?.find((option) => option.id === value.fixId);
    await expect(page.getByLabel('Buggy line')).toHaveText(`Line ${value.line}`);
    if (fix) await expect(page.getByLabel('Fix')).toContainText(fix.text);
    return;
  }
  const value =
    typeof answer === 'object' && answer !== null && 'text' in answer
      ? (answer as { text: unknown }).text
      : answer;
  await expect(page.getByLabel('Your answer')).toHaveValue(String(value ?? ''));
}

test.beforeEach(resetLessonRunnerLearner);

test('lesson quiz results are hidden until submit, resume after reload, and allow review after passing', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.route('**/api/**', (route) =>
    route.continue({
      headers: { ...route.request().headers(), 'x-now': '2026-01-01T12:00:00.000Z' },
    }),
  );
  const sessionId = await createSession(page);
  const quizChip = page.getByTestId('lesson-quiz-chip');
  const tutorPanel = page.getByRole('complementary', { name: 'Tutor' });
  const askTutorButton = page.getByRole('button', { name: 'Ask the tutor' });
  await expect(askTutorButton).toBeVisible();
  await askTutorButton.click();
  await expect(tutorPanel).toBeVisible();
  await expect(quizChip).toHaveAttribute('aria-label', 'Lesson quiz, upcoming');
  await screenshot(page, { path: `${quizUiScreenshotDir}/step-row-desktop.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await screenshot(page, { path: `${quizUiScreenshotDir}/step-row-mobile.png` });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.setViewportSize({ width: 1280, height: 900 });
  await tutorPanel.getByRole('button', { name: 'Close tutor' }).click();
  await expect(tutorPanel).toBeHidden();
  const prepared = await page.evaluate(
    async ({ conceptId, sessionId }) => {
      const sessionResponse = await fetch(`/api/sessions/${sessionId}`);
      const session = await sessionResponse.json();
      const activity = session.activities.find(
        (item: { conceptId?: string }) => item.conceptId === conceptId,
      );
      let run = (await (await fetch(`/api/lessons/${conceptId}/run`)).json()).run;
      for (let count = 0; run.status === 'in_progress' && count < 200; count += 1) {
        if (!run.pendingProblem) {
          run = (
            await (
              await fetch(`/api/lessons/${conceptId}/run`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ activityId: activity.id }),
              })
            ).json()
          ).run;
          continue;
        }
        const answer = await (
          await fetch(`/api/test/lesson-problems/${run.pendingProblem.id}/answer`)
        ).json();
        const response = await fetch(`/api/lessons/${conceptId}/run/answer`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            problemId: run.pendingProblem.id,
            answer: answer.answer,
            activityId: activity.id,
          }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? 'Could not answer lesson step');
        run = result.state;
      }
      if (run.status !== 'quiz') throw new Error('Lesson steps did not reach the quiz');
      return { activityId: activity.id, questionCount: run.quiz.questionCount };
    },
    { conceptId, sessionId },
  );
  let currentActivityId = prepared.activityId;
  await page.reload();
  await page.getByTestId('lesson-explain-chip').getByRole('button', { name: 'Explain it' }).click();
  await expect(page).toHaveURL(/step=explain/);
  await expect(page.getByTestId('lesson-steps-complete')).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByTestId('exercise-prompt')).toContainText('Pick any real problem');
  await page
    .getByLabel('Your answer')
    .fill(
      'Inputs are distance and time of day; the target is delivery time. A linear model combines the inputs, squared error measures mistakes, and past deliveries provide the data.',
    );
  await page.getByRole('button', { name: 'Submit answer' }).click();
  const selfCheck = page.getByRole('button', { name: 'Submit self-check' });
  const retry = page.getByRole('button', { name: /Try again/ });
  const followUp = page.getByRole('button', { name: 'Submit again' });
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
    await followUp.click();
  }
  await expect(page.getByText('Model answer', { exact: true })).toBeVisible();
  await continueButton.click();
  await expect(page.getByTestId('lesson-quiz-intro')).toBeVisible();
  await expect(quizChip).toHaveAttribute('aria-label', 'Lesson quiz, current');
  await page.goto(`/lessons/${conceptId}`);
  const lessonQuizEntry = page.getByTestId('lesson-quiz-entry');
  await expect(lessonQuizEntry).toContainText('Lesson steps done; quiz not taken yet.');
  await lessonQuizEntry.getByRole('button', { name: 'Take the quiz' }).click();
  await expect(page.getByTestId('lesson-quiz-intro')).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/session/${sessionId}(?:\\?.*)?$`));
  await screenshot(page, {
    path: `${lessonQuizScreenshotDir}/quiz-intro.png`,
    fullPage: true,
  });
  await page.getByRole('button', { name: 'Start quiz' }).click();
  await expect(page.getByTestId('lesson-quiz-question')).toBeVisible();
  await screenshot(page, {
    path: `${lessonQuizScreenshotDir}/quiz-question.png`,
    fullPage: true,
  });
  await expect(tutorPanel).toBeHidden();
  await expect(page.getByRole('button', { name: 'Open tutor' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Ask the tutor' })).toHaveCount(0);
  await expect(page.getByText('Tutor is unavailable.', { exact: true })).toHaveCount(0);
  await page.keyboard.press('Control+b');
  await expect(tutorPanel).toBeHidden();

  const answerAttempt = async (
    wrong: boolean,
    oneWrong = false,
    wrongPointIds?: string[],
    itemPointIds: Record<string, string> = {},
  ) =>
    page.evaluate(
      async ({ conceptId, activityId, wrong, oneWrong, wrongPointIds, itemPointIds }) => {
        let run = (await (await fetch(`/api/lessons/${conceptId}/run`)).json()).run;
        let wrongUsed = false;
        for (const item of run.quiz.current.items) {
          if (item.answered) continue;
          const expected = await (
            await fetch(`/api/test/lesson-quiz-items/${item.id}/answer`)
          ).json();
          let answer = expected.answer;
          const makeWrong =
            (wrong && (wrongPointIds === null || wrongPointIds.includes(itemPointIds[item.id]))) ||
            (oneWrong && !wrongUsed);
          if (makeWrong) {
            wrongUsed = true;
            if (item.exercise.type === 'mc') {
              const correctIds = Array.isArray(answer) ? answer : [answer];
              const other = item.exercise.options.find(
                (option: { id: string }) => !correctIds.includes(option.id),
              )?.id;
              answer = item.exercise.multi ? [other] : other;
            } else if (typeof answer === 'number') {
              answer += 1_000_000;
            } else {
              answer = `${String(answer)} incorrect`;
            }
          }
          const response = await fetch(`/api/lessons/${conceptId}/quiz/answer`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ itemId: item.id, answer, activityId }),
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error ?? 'Could not save quiz answer');
          run = result.run;
        }
        const response = await fetch(`/api/lessons/${conceptId}/quiz/submit`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ activityId }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? 'Could not submit quiz');
        return result.run;
      },
      {
        conceptId,
        activityId: currentActivityId,
        wrong,
        oneWrong,
        wrongPointIds: wrongPointIds ?? null,
        itemPointIds,
      },
    );

  const quizRun = await currentRun(page);
  const questionCount = quizRun.quiz.current.items.length;
  expect(questionCount).toBeGreaterThan(1);
  const quizItemsDb = createDb(env.TEST_DATABASE_URL);
  const quizItemPoints = await quizItemsDb
    .select({ id: lessonQuizItems.id, pointId: lessonQuizItems.knowledgePointId })
    .from(lessonQuizItems)
    .where(eq(lessonQuizItems.quizAttemptId, quizRun.quiz.current.attemptId));
  await quizItemsDb.$client.end();
  const missedPointIds = [...new Set(quizItemPoints.map((item) => item.pointId))].slice(0, 2);
  if (missedPointIds.length !== 2) throw new Error('Expected quiz questions on two steps');
  const itemPointIds = Object.fromEntries(quizItemPoints.map((item) => [item.id, item.pointId]));
  const firstItem = await page.evaluate(async (concept) => {
    const run = await (await fetch(`/api/lessons/${concept}/run`)).json();
    return run.run.quiz.current.items[0];
  }, conceptId);
  if (!firstItem.exercise) throw new Error('Could not load the first quiz question');
  const firstAnswer = await page.evaluate(async (itemId) => {
    const response = await fetch(`/api/test/lesson-quiz-items/${itemId}/answer`);
    return (await response.json()).answer;
  }, firstItem.id);
  const firstWrongAnswer = wrongQuizAnswer(firstItem, firstAnswer);
  await fillQuizAnswer(page, firstItem, firstWrongAnswer);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByRole('heading', { name: `Question 2 of ${questionCount}` })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Back', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('heading', { name: `Question 1 of ${questionCount}` })).toBeVisible();
  await expectQuizAnswerPrefilled(page, firstItem, firstWrongAnswer);
  await fillQuizAnswer(page, firstItem, firstAnswer);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByRole('heading', { name: `Question 2 of ${questionCount}` })).toBeVisible();
  await screenshot(page, {
    path: `${quizReviseScreenshotDir}/question-with-back-1280.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await screenshot(page, {
    path: `${quizReviseScreenshotDir}/question-with-back-390.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();
  await expect(page.getByTestId('lesson-quiz-question')).toBeVisible();
  await expect(page.getByRole('heading', { name: `Question 2 of ${questionCount}` })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Back', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('heading', { name: `Question 1 of ${questionCount}` })).toBeVisible();
  await expectQuizAnswerPrefilled(page, firstItem, firstAnswer);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByRole('heading', { name: `Question 2 of ${questionCount}` })).toBeVisible();
  await answerAttempt(true, false, missedPointIds, itemPointIds);
  await page.reload();
  const failed = page.getByTestId('lesson-quiz-results');
  const finalQuizState = await currentRun(page);
  const finalQuizItemsDb = createDb(env.TEST_DATABASE_URL);
  const finalQuizItems = await finalQuizItemsDb
    .select({ id: lessonQuizItems.id, correct: lessonQuizItems.correct })
    .from(lessonQuizItems)
    .where(eq(lessonQuizItems.quizAttemptId, finalQuizState.quiz.last.attemptId));
  await finalQuizItemsDb.$client.end();
  expect(finalQuizItems.find((item) => item.id === firstItem.id)?.correct).toBe(1);
  expect(finalQuizState.quiz.last.correctCount).toBe(
    finalQuizItems.filter((item) => item.correct === 1).length,
  );
  await expect(failed).toContainText(/Not passed · \d+ of \d+ \(you need \d+\)/);
  await expect(failed.getByText(/Your answer:|Correct answer:|Question \d+/)).toHaveCount(0);
  await expect(failed).toContainText('You missed questions on:');
  const requiredReviews = (await currentRun(page)).quiz.reviewRequired as Array<{
    pointId: string;
    title: string;
    answered: number;
    needed: number;
  }>;
  expect(requiredReviews).toHaveLength(2);
  expect(requiredReviews.every((step) => step.answered === 0 && step.needed === 3)).toBe(true);
  await expect(failed.getByTestId('quiz-missed-steps').getByRole('listitem')).toHaveText(
    requiredReviews.map((step) => step.title),
  );
  await expect(failed.locator('button[data-variant="default"]')).toHaveCount(1);
  await expect(failed.getByRole('button', { name: 'Retry', exact: true })).toBeVisible();
  await expect(failed.getByRole('button', { name: /Practise/ })).toHaveCount(0);
  await expect(failed.getByRole('button', { name: 'Retake quiz' })).toHaveCount(0);
  const doThisLater = failed.getByRole('button', { name: 'Do this later' });
  await expect(doThisLater).toHaveAttribute('data-variant', 'ghost');
  const prepareQuizRetryScreenshot = async (actionName?: string) => {
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.mouse.move(0, 0);
    if (actionName) {
      const action = page.getByRole('button', { name: actionName, exact: true });
      await expect(action).toBeEnabled();
      await expect(action).not.toHaveAttribute('data-loading', 'true');
      await expect(action).toHaveAttribute('data-variant', 'default');
      await expect(action).toHaveCSS('background-color', 'rgb(60, 73, 57)');
    }
  };
  await prepareQuizRetryScreenshot('Retry');
  await screenshot(page, {
    path: `${quizRetryScreenshotDir}/failed-card-desktop.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await prepareQuizRetryScreenshot('Retry');
  await screenshot(page, {
    path: `${quizRetryScreenshotDir}/failed-card-390.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await screenshot(page, {
    path: `${spacedReviewScreenshotDir}/failed-quiz-pending-desktop.png`,
    fullPage: true,
  });
  const db = createDb(env.TEST_DATABASE_URL);
  await db
    .update(sessionActivities)
    .set({ status: 'planned' })
    .where(eq(sessionActivities.id, prepared.activityId));
  await db.$client.end();
  await page.goto(`/lessons/${conceptId}`);
  const failedLessonEntry = page.getByTestId('lesson-quiz-entry');
  await expect(failedLessonEntry).toContainText(
    /Quiz not passed yet · \d+ of \d+\. Practise the steps you missed, then retake it\./,
  );
  await screenshot(page, {
    path: `${failedQuizScreenshotDir}/lesson-page-card.png`,
    fullPage: true,
  });
  await failedLessonEntry.getByRole('button', { name: 'Go to the quiz' }).click();
  await expect(page).toHaveURL(new RegExp(`/session/${sessionId}(?:\\?.*)?$`));
  await expect(page).toHaveURL(/\/session\/[^/?]+(?:\?.*)?$/);
  const failedSessionId = new URL(page.url()).pathname.split('/').at(-1);
  if (!failedSessionId) throw new Error('Expected an active quiz session');
  await expect(page.getByTestId('lesson-quiz-results')).toBeVisible();
  await page
    .getByTestId('lesson-quiz-results')
    .getByRole('button', { name: 'Do this later' })
    .click();
  await expect
    .poll(async () =>
      page.evaluate(
        async ({ sessionId, activityId }) => {
          const session = await (await fetch(`/api/sessions/${sessionId}`)).json();
          const activity = session.activities.find(
            (item: { id: string; progress?: { quizContinued?: boolean } }) =>
              item.id === activityId,
          );
          return activity?.progress?.quizContinued;
        },
        { sessionId: failedSessionId, activityId: prepared.activityId },
      ),
    )
    .toBe(true);
  const completeResponse = await page.evaluate(
    async ({ sessionId, activityId }) => {
      const response = await fetch(`/api/sessions/${sessionId}/activities/${activityId}/progress`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ complete: true, lessonRunnerContinued: true, quizContinued: true }),
      });
      return response.status;
    },
    { sessionId: failedSessionId, activityId: prepared.activityId },
  );
  expect(completeResponse).toBe(200);
  await page.reload();
  await expect(page.getByText('Supervised learning complete.', { exact: true })).toBeVisible();
  await expect(page.getByTestId('lesson-quiz-results')).toHaveCount(0);
  await expect(page.getByTestId('lesson-problem')).toHaveCount(0);
  const completedActivityStatus = await page.evaluate(
    async ({ sessionId, activityId }) => {
      const response = await fetch(`/api/sessions/${sessionId}`);
      const session = await response.json();
      return session.activities.find((activity: { id: string }) => activity.id === activityId)
        ?.status;
    },
    { sessionId: failedSessionId, activityId: prepared.activityId },
  );
  expect(completedActivityStatus).toBe('completed');
  const lessonRun = await page.evaluate(async (id) => {
    const response = await fetch(`/api/lessons/${id}/run`);
    return (await response.json()).run;
  }, conceptId);
  expect(lessonRun.status).toBe('quiz');
  const endResponse = await page.evaluate(async (id) => {
    const response = await fetch(`/api/sessions/${id}/end`, { method: 'POST' });
    return response.status;
  }, failedSessionId);
  expect(endResponse).toBe(200);
  await page.goto(`/lessons/${conceptId}`);
  await page
    .getByTestId('lesson-quiz-entry')
    .getByRole('button', { name: 'Go to the quiz' })
    .click();
  await expect(page.getByTestId('lesson-quiz-results')).toBeVisible();
  const newSessionId = new URL(page.url()).pathname.split('/').at(-1);
  if (!newSessionId) throw new Error('Expected the quiz entry to create a focused session');
  currentActivityId = await page.evaluate(
    async ({ sessionId, conceptId }) => {
      const session = await (await fetch(`/api/sessions/${sessionId}`)).json();
      const activity = session.activities.find(
        (item: { kind: string; conceptId: string }) =>
          item.kind === 'learn' && item.conceptId === conceptId,
      );
      if (!activity) throw new Error('Focused session did not contain the quiz lesson');
      return activity.id;
    },
    { sessionId: newSessionId, conceptId },
  );
  await expect(page.getByTestId('lesson-quiz-results')).toContainText('You missed questions on:');
  let uiPracticeTime = Date.parse('2026-01-01T12:01:00.000Z');
  await page.route(`**/api/lessons/${conceptId}/run/answer`, async (route) => {
    uiPracticeTime += 1_000;
    await route.continue({
      headers: {
        ...route.request().headers(),
        'x-now': new Date(uiPracticeTime).toISOString(),
      },
    });
  });

  const captureQuizRetryState = async (name: string) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const actionName =
      name === 'warmup-next'
        ? 'Next'
        : name === 'warmup-last-answer'
          ? 'Start the retake'
          : undefined;
    await prepareQuizRetryScreenshot(actionName);
    await screenshot(page, {
      path: `${quizRetryScreenshotDir}/${name}-desktop.png`,
      fullPage: true,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390,
    );
    await prepareQuizRetryScreenshot(actionName);
    await screenshot(page, {
      path: `${quizRetryScreenshotDir}/${name}-390.png`,
      fullPage: true,
    });
    await page.setViewportSize({ width: 1280, height: 900 });
  };
  const waitForPracticeRun = async () => {
    await expect
      .poll(async () => Boolean((await currentRun(page)).pendingPracticeProblem))
      .toBe(true);
    return currentRun(page);
  };
  const answerPracticeQuestion = async (
    problem: Awaited<ReturnType<typeof currentRun>>['pendingPracticeProblem'],
    wrong: boolean,
    nextAction: string,
    expectedAnswered?: number,
  ) => {
    if (!problem) throw new Error('Expected a pending practice question');
    const expected = await page.evaluate(async (id) => {
      const response = await fetch(`/api/test/lesson-problems/${id}/answer`);
      return response.json();
    }, problem.id);
    if (problem.exercise.type === 'mc') {
      const correctIds = Array.isArray(expected.answer) ? expected.answer : [expected.answer];
      const selectedIds = wrong
        ? [
            problem.exercise.options.find(
              (option: { id: string }) => !correctIds.includes(option.id),
            )?.id,
          ]
        : correctIds;
      for (const id of selectedIds) {
        await page.locator(`[id="${problem.exercise.id}-${id}"]`).click();
      }
    } else {
      const expectedAnswer =
        expected.answer && typeof expected.answer === 'object' && 'text' in expected.answer
          ? expected.answer.text
          : expected.answer;
      const answer =
        wrong && typeof expectedAnswer === 'number'
          ? String(expectedAnswer + 1_000_000)
          : wrong
            ? `${String(expectedAnswer)} incorrect`
            : String(expectedAnswer);
      await page.getByLabel('Your answer').fill(answer);
    }
    await page.getByRole('button', { name: 'Submit answer', exact: true }).click();
    if (expectedAnswered !== undefined) {
      await expect
        .poll(
          async () =>
            (await currentRun(page)).quiz.reviewRequired.find(
              (step: { pointId: string }) => step.pointId === problem.knowledgePointId,
            )?.answered,
        )
        .toBe(expectedAnswered);
    }
    await expect(page.getByRole('button', { name: nextAction, exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: nextAction, exact: true })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Submit answer', exact: true })).toHaveCount(0);
  };

  await page.getByTestId('lesson-quiz-results').getByRole('button', { name: 'Retry' }).click();
  const warmupProgress = page.getByTestId('quiz-warmup-progress');
  await expect(warmupProgress).toHaveText('Warm-up before the retake · 1 of 6');
  await expect(page.getByTestId('lesson-step-content')).toHaveCount(0);
  await expect(page.getByTestId('lesson-problem-header')).toHaveCount(0);
  await expect(page.getByText(/^Question \d+/)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Retake quiz', exact: true })).toHaveCount(0);
  await captureQuizRetryState('warmup-question');
  let practiceRun = await waitForPracticeRun();
  await answerPracticeQuestion(practiceRun.pendingPracticeProblem, false, 'Next', 1);
  await expect(warmupProgress).toHaveText('Warm-up before the retake · 1 of 6');
  await captureQuizRetryState('warmup-next');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  practiceRun = await waitForPracticeRun();
  await expect(warmupProgress).toHaveText('Warm-up before the retake · 2 of 6');
  await answerPracticeQuestion(practiceRun.pendingPracticeProblem, false, 'Next', 2);

  await page.getByRole('button', { name: 'Do this later', exact: true }).click();
  await expect(page.getByTestId('lesson-quiz-results')).toBeVisible();
  await page.reload();
  const continuedResults = page.getByTestId('lesson-quiz-results');
  await expect(continuedResults.getByRole('button', { name: 'Continue retry' })).toBeVisible();
  await continuedResults.getByRole('button', { name: 'Continue retry' }).click();
  await expect(warmupProgress).toHaveText('Warm-up before the retake · 3 of 6');
  const resumedPractice = (await waitForPracticeRun()).pendingPracticeProblem;
  if (!resumedPractice) throw new Error('Expected the third warm-up question');
  await page.getByRole('button', { name: 'Do this later', exact: true }).click();
  await expect(page.getByTestId('lesson-quiz-results')).toBeVisible();
  await page
    .getByTestId('lesson-quiz-results')
    .getByRole('button', { name: 'Continue retry' })
    .click();
  await expect(warmupProgress).toHaveText('Warm-up before the retake · 3 of 6');
  await expect(page.getByTestId('lesson-problem')).toHaveAttribute(
    'data-problem-id',
    resumedPractice.id,
  );

  practiceRun = await waitForPracticeRun();
  await answerPracticeQuestion(practiceRun.pendingPracticeProblem, false, 'Next', 3);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  practiceRun = await waitForPracticeRun();
  expect(practiceRun.pendingPracticeProblem?.knowledgePointId).toBe(requiredReviews[1].pointId);
  await expect(warmupProgress).toHaveText('Warm-up before the retake · 4 of 6');
  await answerPracticeQuestion(practiceRun.pendingPracticeProblem, true, 'Next', 1);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  practiceRun = await waitForPracticeRun();
  await answerPracticeQuestion(practiceRun.pendingPracticeProblem, false, 'Next', 2);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  practiceRun = await waitForPracticeRun();
  await expect(warmupProgress).toHaveText('Warm-up before the retake · 6 of 6');
  await answerPracticeQuestion(practiceRun.pendingPracticeProblem, false, 'Start the retake', 3);
  await expect(warmupProgress).toHaveText('Warm-up before the retake · 6 of 6');
  await captureQuizRetryState('warmup-last-answer');
  const completedReviewRun = await currentRun(page);
  expect(
    completedReviewRun.quiz.reviewRequired.every(
      (step: { answered: number }) => step.answered === 3,
    ),
  ).toBe(true);
  await page.getByRole('button', { name: 'Do this later', exact: true }).click();
  await page.getByRole('button', { name: /Step 1 of \d+, passed/ }).click();
  await expect(page.getByTestId('lesson-step-content')).toBeVisible();
  await page.getByRole('button', { name: 'Practise this step', exact: true }).click();
  await expect(page.getByTestId('lesson-quiz-warmup')).toHaveCount(0);
  practiceRun = await waitForPracticeRun();
  await answerPracticeQuestion(practiceRun.pendingPracticeProblem, false, 'Another question');
  await expect(warmupProgress).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Back', exact: true })).toHaveCount(0);
  await expect(page.getByTestId('lesson-quiz-chip')).toHaveAttribute(
    'aria-label',
    'Lesson quiz, available',
  );
  await page.getByTestId('lesson-quiz-chip').click();
  await expect(page.getByTestId('lesson-quiz-results')).toBeVisible();
  await page.reload();
  const completedReviewResults = page.getByTestId('lesson-quiz-results');
  await expect(
    completedReviewResults.getByRole('button', { name: 'Continue retry' }),
  ).toBeVisible();
  const extraPendingPractice = await page.evaluate(
    async ({ conceptId, pointId, activityId, now }) => {
      const response = await fetch(`/api/lessons/${conceptId}/run/practice`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-now': now },
        body: JSON.stringify({ pointId, activityId }),
      });
      return { status: response.status, run: (await response.json()).run };
    },
    {
      conceptId,
      pointId: requiredReviews[0].pointId,
      activityId: currentActivityId,
      now: new Date(uiPracticeTime + 1_000).toISOString(),
    },
  );
  expect(extraPendingPractice.status).toBe(200);
  const extraPendingPracticeId = extraPendingPractice.run.pendingPracticeProblem?.id;
  if (!extraPendingPracticeId) throw new Error('Expected an extra pending practice question');
  let completedReviewPracticeRequests = 0;
  await page.route(`**/api/lessons/${conceptId}/run/practice`, async (route) => {
    completedReviewPracticeRequests += 1;
    await route.continue();
  });
  await page.reload();
  const reloadedCompletedReviewResults = page.getByTestId('lesson-quiz-results');
  await expect(
    reloadedCompletedReviewResults.getByRole('button', { name: 'Continue retry' }),
  ).toBeVisible();
  await reloadedCompletedReviewResults.getByRole('button', { name: 'Continue retry' }).click();
  await expect(page.getByTestId('lesson-quiz-question')).toBeVisible();
  expect(completedReviewPracticeRequests).toBe(0);
  const cleanupDb = createDb(env.TEST_DATABASE_URL);
  await cleanupDb.delete(lessonProblems).where(eq(lessonProblems.id, extraPendingPracticeId));
  await cleanupDb.$client.end();
  await page.reload();
  await expect(page.getByTestId('lesson-quiz-question')).toBeVisible();
  await captureQuizRetryState('quiz-start');
  await answerAttempt(false, true);
  await page.reload();
  const passed = page.getByTestId('lesson-quiz-results');
  await expect(passed).toContainText(/^Quiz passed ·/);
  await expect(passed.getByRole('heading')).not.toContainText('XP');
  await expect(passed.getByText(/^\+\d+ XP$/)).toBeVisible();
  await expect(quizChip).toHaveAttribute('aria-label', 'Lesson quiz, passed');
  await expect(quizChip).toContainText('✓ Quiz');
  const seeAnswers = passed.getByRole('button', { name: 'See answers' });
  const retake = passed.getByRole('button', { name: 'Retake quiz' });
  await expect(retake).toBeEnabled();
  const resultsContinueButton = passed.getByRole('button', { name: 'Continue' });
  const [seeBounds, retakeBounds, continueBounds] = await Promise.all([
    seeAnswers.boundingBox(),
    retake.boundingBox(),
    resultsContinueButton.boundingBox(),
  ]);
  if (!seeBounds || !retakeBounds || !continueBounds) {
    throw new Error('Quiz result buttons should be visible');
  }
  expect(seeBounds.x).toBeLessThan(retakeBounds.x);
  expect(retakeBounds.x).toBeLessThan(continueBounds.x);
  await screenshot(page, {
    path: `${lessonQuizScreenshotDir}/passed-results.png`,
    fullPage: true,
  });
  await screenshot(page, {
    path: `${quizUiScreenshotDir}/passed-desktop.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await screenshot(page, {
    path: `${quizUiScreenshotDir}/passed-mobile.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.route(`**/api/lessons/${conceptId}/quiz/*/review`, async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    data.items[0].yourAnswer = '$-1$';
    await route.fulfill({ response, json: data });
  });
  await seeAnswers.click();
  const review = page.getByTestId('lesson-quiz-review');
  const mathAnswer = review
    .locator('article')
    .first()
    .locator('p')
    .filter({ hasText: 'Your answer:' });
  await expect(mathAnswer.locator('.katex')).toBeVisible();
  await expect(mathAnswer).not.toContainText('$');
  const wrongMark = review
    .locator('[data-testid="quiz-review-mark"][data-correct="false"]')
    .first();
  const rightMark = review.locator('[data-testid="quiz-review-mark"][data-correct="true"]').first();
  await expect(wrongMark).toContainText('Incorrect');
  await expect(
    wrongMark.locator('xpath=ancestor::article').getByText('Correct answer:'),
  ).toBeVisible();
  await expect(rightMark).toContainText('Correct');
  await expect(
    rightMark.locator('xpath=ancestor::article').getByText('Correct answer:'),
  ).toHaveCount(0);
  await screenshot(page, {
    path: `${quizUiScreenshotDir}/review-desktop.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await screenshot(page, {
    path: `${quizUiScreenshotDir}/review-mobile.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(review).toContainText('Correct answer:');
  await screenshot(page, {
    path: `${lessonQuizScreenshotDir}/see-answers.png`,
    fullPage: true,
  });
  await page.getByRole('button', { name: 'Back to results' }).click();
  await page.getByRole('button', { name: 'Retake quiz' }).click();
  await expect(page.getByTestId('lesson-quiz-question')).toBeVisible();
  await answerAttempt(true);
  await page.reload();
  const failedRetake = page.getByTestId('lesson-quiz-results');
  await expect(failedRetake).toContainText(/Not passed · \d+ of \d+ \(you need \d+\)/);
  await expect(failedRetake).toContainText('You missed questions on:');
  await expect(failedRetake.getByRole('button', { name: 'See answers' })).toHaveCount(0);
  await expect(failedRetake.getByText(/Your answer:|Correct answer:|Question \d+/)).toHaveCount(0);
  await expect(failedRetake.getByRole('button', { name: 'Retry', exact: true })).toBeVisible();
  await failedRetake.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(page.getByTestId('lesson-quiz-question')).toBeVisible();
  expect(prepared.questionCount).toBeGreaterThan(0);
});

test('legacy quiz answers can be navigated and submitted without resaving', async ({ page }) => {
  test.setTimeout(90_000);
  await page.route('**/api/**', (route) =>
    route.continue({
      headers: { ...route.request().headers(), 'x-now': '2026-01-01T12:00:00.000Z' },
    }),
  );
  const sessionId = await createSession(page);
  const preparedAttemptId = await page.evaluate(
    async ({ conceptId, sessionId }) => {
      const session = await (await fetch(`/api/sessions/${sessionId}`)).json();
      const activity = session.activities.find(
        (item: { conceptId?: string }) => item.conceptId === conceptId,
      );
      if (!activity) throw new Error('Missing lesson activity');
      let run = (await (await fetch(`/api/lessons/${conceptId}/run`)).json()).run;
      for (let count = 0; run.status === 'in_progress' && count < 200; count += 1) {
        if (!run.pendingProblem) {
          const response = await fetch(`/api/lessons/${conceptId}/run`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ activityId: activity.id }),
          });
          run = (await response.json()).run;
          continue;
        }
        const expected = await (
          await fetch(`/api/test/lesson-problems/${run.pendingProblem.id}/answer`)
        ).json();
        const response = await fetch(`/api/lessons/${conceptId}/run/answer`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            problemId: run.pendingProblem.id,
            answer: expected.answer,
            activityId: activity.id,
          }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? 'Could not prepare quiz');
        run = result.state;
      }
      if (run.status !== 'quiz') throw new Error('Lesson steps did not reach the quiz');
      const response = await fetch(`/api/lessons/${conceptId}/quiz/start`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ activityId: activity.id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Could not start quiz');
      return result.run.quiz.current.attemptId as string;
    },
    { conceptId, sessionId },
  );

  const legacyAnswers = await page.evaluate(
    async ({ concept, attemptId }) => {
      const run = (await (await fetch(`/api/lessons/${concept}/run`)).json()).run;
      if (run.quiz.current.attemptId !== attemptId) throw new Error('Quiz attempt changed');
      return Promise.all(
        run.quiz.current.items.map(async (item: { id: string }) => {
          const response = await fetch(`/api/test/lesson-quiz-items/${item.id}/answer`);
          return { id: item.id, answer: (await response.json()).answer };
        }),
      );
    },
    { concept: conceptId, attemptId: preparedAttemptId },
  );
  const db = createDb(env.TEST_DATABASE_URL);
  const [learner] = await db.select({ id: users.id }).from(users).limit(1);
  if (!learner) throw new Error('Missing E2E learner');
  const [legacyAttempt] = await db
    .select({ id: attempts.id })
    .from(attempts)
    .where(eq(attempts.userId, learner.id))
    .limit(1);
  if (!legacyAttempt) throw new Error('Expected an existing lesson attempt');
  for (const item of legacyAnswers) {
    await db
      .update(lessonQuizItems)
      .set({
        answer: item.answer,
        correct: 1,
        attemptId: legacyAttempt.id,
        answeredAt: new Date('2026-01-01T12:00:00.000Z'),
      })
      .where(eq(lessonQuizItems.id, item.id));
  }
  await db.$client.end();

  await page.reload();
  await expect(page.getByTestId('lesson-quiz-question')).toBeVisible();
  const run = await currentRun(page);
  const quizItems = run.quiz.current.items;
  expect(quizItems).toHaveLength(legacyAnswers.length);
  expect(quizItems.every((item: { locked: boolean }) => item.locked)).toBe(true);
  const lastItem = quizItems.at(-1);
  if (!lastItem) throw new Error('Expected legacy quiz items');
  await expect(
    page.getByRole('heading', { name: `Question ${quizItems.length} of ${quizItems.length}` }),
  ).toBeVisible();
  await expectQuizAnswerPrefilled(page, lastItem, lastItem.answer);

  let answerPosts = 0;
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/quiz/answer')) answerPosts += 1;
  });
  await expect(page.getByRole('button', { name: 'Back', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(
    page.getByRole('heading', {
      name: `Question ${quizItems.length - 1} of ${quizItems.length}`,
    }),
  ).toBeVisible();
  const previousItem = quizItems.at(-2);
  if (!previousItem) throw new Error('Expected a previous quiz item');
  await expectQuizAnswerPrefilled(page, previousItem, previousItem.answer);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: `Question ${quizItems.length} of ${quizItems.length}` }),
  ).toBeVisible();
  const submitResponse = page.waitForResponse(
    (response) => response.request().method() === 'POST' && response.url().endsWith('/quiz/submit'),
  );
  await page.getByRole('button', { name: 'Submit quiz', exact: true }).click();
  expect((await submitResponse).status()).toBe(200);
  await expect(page.getByTestId('lesson-quiz-results')).toContainText(/^Quiz passed ·/);
  expect(answerPosts).toBe(0);
});
