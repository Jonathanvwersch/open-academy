import { mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { LessonSchema, normalizeLesson } from '@open-academy/engine/internal/course/schemas';
import { newReviewCard } from '@open-academy/engine/internal/memory/fsrs';
import { expect, type Page, test } from '@playwright/test';
import { eq } from 'drizzle-orm';
import { parse } from 'yaml';
import { env } from '../../apps/api/src/config.js';
import { createDb } from '../../apps/api/src/db/client.js';
import {
  courseEnrollments,
  lessonRuns,
  mastery,
  projectProgress,
  projectSubmissions,
  reviewCards,
  sessionActivities,
  studySessions,
  users,
  xpEvents,
} from '../../apps/api/src/db/schema.js';
import { enrollInDefaultCourse, markProjectPrerequisitesDone } from './course-start.js';
import { screenshot } from './diagnostic-screenshot.js';

const db = createDb(env.TEST_DATABASE_URL);
const screenshotDir = 'test-results/screenshots/screenshots/learn-course';
const brandScreenshotDir = 'test-results/screenshots/screenshots/brand';
const courseStructureScreenshotDir = 'test-results/screenshots/screenshots/course-structure';
const courseStructureBatch1ScreenshotDir = `${courseStructureScreenshotDir}/batch1`;
const courseStructureBatch2ScreenshotDir = `${courseStructureScreenshotDir}/batch2`;
const courseStructureBatch3ScreenshotDir = `${courseStructureScreenshotDir}/batch3`;
const mathLinesScreenshotDir = 'test-results/screenshots/screenshots/math-lines';
const courseComingSoonScreenshotDir = 'test-results/screenshots/screenshots/course-coming-soon';
const navCleanupScreenshotDir = 'test-results/screenshots/screenshots/nav-cleanup';
const xpFinishScreenshotDir = 'test-results/screenshots/screenshots/xp-finish';
const chooseLessonScreenshotDir = 'test-results/screenshots/screenshots/choose-lesson';
const failedQuizScreenshotDir = 'test-results/screenshots/failed-quiz';
const courseModelScreenshotDir = 'test-results/screenshots/courses';
const restartTopicScreenshotDir = 'test-results/screenshots/restart-topic';
const masteryLevelsScreenshotDir = 'test-results/screenshots/mastery-levels';
mkdirSync(screenshotDir, { recursive: true });
mkdirSync(brandScreenshotDir, { recursive: true });
mkdirSync(courseStructureScreenshotDir, { recursive: true });
mkdirSync(courseStructureBatch1ScreenshotDir, { recursive: true });
mkdirSync(courseStructureBatch2ScreenshotDir, { recursive: true });
mkdirSync(courseStructureBatch3ScreenshotDir, { recursive: true });
mkdirSync(mathLinesScreenshotDir, { recursive: true });
mkdirSync(courseComingSoonScreenshotDir, { recursive: true });
mkdirSync(navCleanupScreenshotDir, { recursive: true });
mkdirSync(xpFinishScreenshotDir, { recursive: true });
mkdirSync(chooseLessonScreenshotDir, { recursive: true });
mkdirSync(failedQuizScreenshotDir, { recursive: true });
mkdirSync(courseModelScreenshotDir, { recursive: true });
mkdirSync(restartTopicScreenshotDir, { recursive: true });
mkdirSync(masteryLevelsScreenshotDir, { recursive: true });
let userId = '';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) =>
    route.continue({
      headers: { ...route.request().headers(), 'x-now': '2026-01-01T12:00:00.000Z' },
    }),
  );
  await db.delete(users);
  const [user] = await db
    .insert(users)
    .values({
      displayName: 'Learn course E2E learner',
      timezone: 'UTC',
      startDate: '2026-01-01',
      prefs: { scheduleMinutes: 60 },
    })
    .returning();
  if (!user) throw new Error('Could not create Learn course learner');
  userId = user.id;
});

test.afterAll(async () => {
  await db.$client.end();
});

async function markCourseStarted() {
  await enrollInDefaultCourse(db, userId);
}

test('Learn shows XP and tasks, starts a session, and Course links to lessons and projects', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await markCourseStarted();
  await markProjectPrerequisitesDone(db, userId, 'linreg-numpy');
  await db.insert(xpEvents).values([
    {
      userId,
      kind: 'activity',
      sourceKey: 'activity:earlier-week',
      conceptId: 'vectors',
      amount: 35,
      earnedAt: new Date('2025-12-30T12:00:00.000Z'),
      localDate: '2025-12-30',
    },
    {
      userId,
      kind: 'knowledge_point',
      sourceKey: 'kp:today:point',
      conceptId: 'supervised-learning',
      amount: 10,
      earnedAt: new Date('2026-01-01T12:00:00.000Z'),
      localDate: '2026-01-01',
    },
  ]);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Learn', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Learn', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Next up' })).toBeVisible();
  const lessonTasks = page.locator('li').filter({ has: page.getByText('Lesson', { exact: true }) });
  await expect(lessonTasks.first()).toContainText('Linear algebra for ML');
  const learn = await page.evaluate(async () => {
    const response = await fetch('/api/learn');
    return response.json();
  });
  const isoDate = expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/);
  expect(learn.course).toMatchObject({
    estimatedFinish: isoDate,
    estimatedFinishAtGoal: isoDate,
  });

  await expect(
    page.getByText(`${learn.xp.today} / ${learn.xp.goal} XP`, { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/^All current lessons done by /)).toBeVisible();
  await expect(page.getByRole('main').getByText('Fixture course', { exact: true })).toBeVisible();
  const progressCard = page
    .locator('[data-slot="card"]')
    .filter({ has: page.getByRole('heading', { name: 'Your progress' }) });
  const progressCourse = progressCard.getByRole('link', { name: 'Fixture course', exact: true });
  await expect(progressCourse).toHaveAttribute('href', '/courses/fixture-course');
  const progressCourseRow = progressCourse.locator('xpath=../..');
  await expect(progressCourseRow.getByText(/\d+\/\d+/)).toBeVisible();
  const finishStatus = progressCourseRow.locator('span[title]');
  await expect(finishStatus.locator('[aria-hidden="true"]')).toHaveText(/^[A-Z][a-z]{2} \d{1,2}$/);
  const finishDescription = /^Finishes around .+ at your pace$/;
  await expect(finishStatus).toHaveAttribute('title', finishDescription);
  await expect(finishStatus.locator('.sr-only')).toHaveText(finishDescription);
  await expect(page.getByText('Total XP').locator('..')).toContainText('45');
  await expect(page.getByRole('button', { name: 'Start learning' })).toBeEnabled();
  await screenshot(page, {
    path: `${screenshotDir}/learn-with-xp.png`,
    fullPage: true,
  });
  await screenshot(page, {
    path: `${xpFinishScreenshotDir}/home-progress.png`,
    fullPage: true,
  });

  await progressCourse.click();
  await expect(page.getByRole('heading', { name: 'Fixture course', exact: true })).toBeVisible();
  await expect(page.getByText('Studying now', { exact: true })).toBeVisible();
  await expect(page.getByText(/You'll build the simplest model that learns:/)).toBeVisible();
  await expect(page.getByRole('region', { name: 'Optional reading' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Optional reading', exact: true })).toBeVisible();
  await expect(page.getByText('Reading ML papers', { exact: true })).toHaveCount(0);
  await expect(page.getByText('1.1', { exact: true })).toBeVisible();
  await expect(page.locator('li').filter({ hasText: '1.2' })).toContainText('Complete');
  const weekOneProject = page.getByRole('region', { name: 'Project' }).first();
  await expect(
    weekOneProject.getByRole('link', { name: 'Linear regression in NumPy' }),
  ).toHaveAttribute('href', '/projects/linreg-numpy');
  const supervisedRow = page
    .getByRole('listitem')
    .filter({ has: page.getByText('Supervised learning', { exact: true }) });
  await expect(supervisedRow).not.toContainText('Builds on:');
  await expect(supervisedRow).not.toContainText('Leads to:');
  await screenshot(page, {
    path: `${courseStructureScreenshotDir}/course-week-1.png`,
    fullPage: true,
  });
  await screenshot(page, { path: `${screenshotDir}/course.png`, fullPage: true });
  await weekOneProject.getByRole('link', { name: 'Linear regression in NumPy' }).click();
  await expect(page).toHaveURL('/projects/linreg-numpy');
  await expect(page.getByRole('heading', { name: 'Linear regression in NumPy' })).toBeVisible();
  await page.goto('/courses/fixture-course');
  await page
    .getByRole('link', { name: /Vectors/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/lessons\/vectors$/);
  await expect(page.getByRole('heading', { name: 'Vectors' })).toBeVisible();

  await page.goto('/');
  let createdSessionRequest: Record<string, unknown> | null = null;
  await page.route('**/api/sessions', async (route) => {
    if (route.request().method() === 'POST') {
      createdSessionRequest = JSON.parse(route.request().postData() ?? '{}');
    }
    await route.continue();
  });
  const documentStartedAt = await page.evaluate(() => performance.timeOrigin);
  await page.getByRole('button', { name: 'Start learning' }).click();
  await expect(page).toHaveURL(/\/session\//);
  expect(createdSessionRequest).toEqual({ kind: 'weekday' });
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentStartedAt);
});

test('Learn formats net-negative XP and keeps the weekly bar at zero', async ({ page }) => {
  await markCourseStarted();
  await db.insert(xpEvents).values({
    userId,
    kind: 'activity',
    sourceKey: 'activity:rushed-negative-home',
    conceptId: 'vectors',
    amount: -10,
    reason: 'rushed_answers',
    earnedAt: new Date('2026-01-01T12:00:00.000Z'),
    localDate: '2026-01-01',
  });

  await page.goto('/');
  const learn = await page.evaluate(async () => {
    const response = await fetch('/api/learn');
    return response.json();
  });
  const negativeDay = learn.xp.week.find((day: { date: string }) => day.date === '2026-01-01');
  if (!negativeDay) throw new Error('Missing the negative XP day from the weekly chart');
  await expect(page.getByText(`−10 / ${learn.xp.goal} XP`, { exact: true })).toBeVisible();
  await expect(page.getByText('−10 XP', { exact: true })).toBeVisible();
  await expect(
    page.locator(`[title="−10 XP earned; goal ${negativeDay.goal} XP"] .bg-emerald-600`),
  ).toHaveCSS('height', '0px');
});

test('Learn focus changes the plan and keeps outside reviews visible', async ({ page }) => {
  let focusSubjectId: string | null = null;
  await page.route('**/api/learn', async (route) => {
    const response = await route.fetch();
    const learn = await response.json();
    learn.activeSubjects = [
      { id: 'mathematics', title: 'Mathematics', hasLessons: true },
      { id: 'ai', title: 'AI', hasLessons: true },
    ];
    learn.focusSubjectId = focusSubjectId;
    learn.activeSessionId = 'focus-session';
    learn.today.studyFinish = {
      atPace: '2026-01-20',
      atGoal: '2026-01-21',
    };
    learn.studyCourses = [
      {
        id: 'maths-for-ml',
        title: 'Mathematics for Machine Learning',
        subjectId: 'mathematics',
        topicsDone: 1,
        topicsTotal: 3,
        unitTitle: 'Linear algebra',
        estimatedFinish: null,
        estimatedFinishAtGoal: null,
      },
    ];
    learn.dueReviewsOutsideFocus = focusSubjectId ? 2 : 0;
    learn.today.needsCourseChoice = false;
    learn.today.courseStart = { courseId: null, needed: false, placementRunId: null };
    learn.tasks = [
      {
        id: focusSubjectId ? 'ai-task' : 'maths-task',
        activityKind: 'learn',
        label: 'Lesson',
        title: focusSubjectId ? 'AI Topic' : 'Mathematics Topic',
        xp: 20,
        prerequisites: [],
      },
    ];
    const projectedTopic = {
      conceptId: focusSubjectId ? 'ai-projected' : 'maths-projected',
      courseId: focusSubjectId ? 'ml-foundations' : 'maths-for-ml',
      courseTitle: focusSubjectId ? 'ML Foundations' : 'Mathematics for Machine Learning',
      title: focusSubjectId ? 'AI projected topic' : 'Mathematics projected topic',
      unitTitle: 'Unit 1',
      date: '2026-01-07',
      dayLabel: 'Today',
    };
    learn.upNext = {
      upcoming: [projectedTopic],
      allSubjects: focusSubjectId
        ? [
            projectedTopic,
            {
              conceptId: 'maths-all-subjects',
              courseId: 'maths-for-ml',
              courseTitle: 'Mathematics for Machine Learning',
              title: 'Mathematics projected topic',
              unitTitle: 'Unit 1',
              date: '2026-01-08',
              dayLabel: 'Tomorrow',
            },
          ]
        : null,
      finished: [],
    };
    await route.fulfill({ response, json: learn });
  });
  await page.route('**/api/focus', async (route) => {
    focusSubjectId = route.request().postDataJSON().subjectId;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ focusSubjectId }),
    });
  });
  await markCourseStarted();
  await page.goto('/');

  await page.getByRole('link', { name: 'Upcoming topics', exact: true }).click();
  await expect(page.getByRole('link', { name: /Mathematics projected topic/ })).toBeVisible();
  await page.getByRole('link', { name: 'Learn', exact: true }).click();

  const focus = page.getByRole('group', { name: 'Study today' });
  const all = focus.getByRole('button', { name: 'All', exact: true });
  const ai = focus.getByRole('button', { name: 'AI', exact: true });
  await expect(all).toHaveAttribute('aria-pressed', 'true');
  await expect(focus.getByRole('button')).toHaveCount(3);
  await expect(page.getByRole('link', { name: 'Resume session', exact: true })).toBeVisible();
  await expect(page.getByText('Mathematics Topic', { exact: true })).toBeVisible();
  await ai.click();
  await expect(ai).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('link', { name: 'Resume AI', exact: true })).toBeVisible();
  await expect(page.getByText('AI Topic', { exact: true })).toBeVisible();
  await expect(page.getByText('Mathematics Topic', { exact: true })).toHaveCount(0);
  await expect(page.getByText('2 reviews from other subjects are waiting.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Review them' })).toHaveAttribute('href', '/reviews');
  const pausedStatus = page.locator('[title="Paused while you focus on AI"]');
  await expect(pausedStatus).toBeVisible();
  await expect(pausedStatus.locator('[aria-hidden="true"]')).toHaveText('Paused');
  await expect(pausedStatus.locator('.sr-only')).toHaveText('Paused while you focus on AI');
  await expect(page.getByText(/^All current AI lessons done by /)).toBeVisible();
  await page.getByRole('link', { name: 'Upcoming topics', exact: true }).click();
  await expect(page.getByRole('link', { name: /AI projected topic/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Mathematics projected topic/ })).toHaveCount(0);
  await page.getByRole('link', { name: 'Learn', exact: true }).click();
  await all.click();
  await expect(all).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('link', { name: 'Resume session', exact: true })).toBeVisible();
  await expect(page.getByText('Mathematics Topic', { exact: true })).toBeVisible();
});

test('Course units default to the current unit and remember toggles', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/courses/fixture-course');
  const weekOneCard = page
    .locator('[data-slot="card"]')
    .filter({ has: page.getByRole('heading', { name: 'Unit 1 · ML fundamentals' }) });
  const weekTwoCard = page
    .locator('[data-slot="card"]')
    .filter({ has: page.getByRole('heading', { name: 'Unit 2 · Optimization' }) });
  await expect(weekOneCard.getByRole('button', { name: 'Collapse unit 1' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await expect(weekOneCard.locator('ol')).toBeVisible();
  const weekOneTrigger = weekOneCard.getByRole('button', { name: 'Collapse unit 1' });
  await expect(weekOneTrigger.locator('svg')).toHaveCSS('rotate', '180deg');
  const weekOneIntro = weekOneCard.locator('p').first();
  await expect(weekOneIntro).toContainText("You'll build the simplest model that learns:");
  const weekOneTitleBounds = await weekOneTrigger.locator('span').first().boundingBox();
  const weekOneIntroBounds = await weekOneIntro.boundingBox();
  if (!weekOneTitleBounds || !weekOneIntroBounds) {
    throw new Error('Expected the open Unit 1 header and intro');
  }
  const weekOneIntroGap = weekOneIntroBounds.y - (weekOneTitleBounds.y + weekOneTitleBounds.height);
  expect(weekOneIntroGap).toBeGreaterThanOrEqual(8);
  expect(weekOneIntroGap).toBeLessThanOrEqual(12);
  await screenshot(page, {
    path: `${failedQuizScreenshotDir}/course-week1-open-with-intro-desktop.png`,
    fullPage: true,
  });
  await expect(weekTwoCard.getByRole('button', { name: 'Expand unit 2' })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  await expect(weekTwoCard.locator('ol')).toBeHidden();
  await expect(weekTwoCard.getByText('Project coming soon')).toBeHidden();

  await weekTwoCard.getByRole('button', { name: 'Expand unit 2' }).click();
  await expect(weekTwoCard.locator('ol')).toBeVisible();
  await weekTwoCard.getByRole('heading', { name: 'Unit 2 · Optimization' }).click();
  await expect(weekTwoCard.locator('ol')).toBeHidden();
  await weekTwoCard.getByRole('button', { name: 'Expand unit 2' }).click();
  await weekOneCard.getByRole('button', { name: 'Collapse unit 1' }).click();
  await expect(weekOneCard.getByRole('button', { name: 'Expand unit 1' }).locator('svg')).toHaveCSS(
    'rotate',
    'none',
  );
  await expect(
    weekTwoCard.getByRole('button', { name: 'Collapse unit 2' }).locator('svg'),
  ).toHaveCSS('rotate', '180deg');
  const weekOnePadding = await weekOneCard
    .getByRole('button', { name: 'Expand unit 1' })
    .evaluate((element) => {
      const style = getComputedStyle(element);
      return [style.paddingTop, style.paddingBottom];
    });
  expect(weekOnePadding[0]).toBe(weekOnePadding[1]);
  const weekTwoTitle = await weekTwoCard
    .getByRole('button', { name: 'Collapse unit 2' })
    .locator('span')
    .first()
    .boundingBox();
  const weekTwoContent = await weekTwoCard.locator('ol').boundingBox();
  if (!weekTwoTitle || !weekTwoContent) {
    throw new Error('Expected the open Unit 2 header and first content row');
  }
  const contentGap = weekTwoContent.y - (weekTwoTitle.y + weekTwoTitle.height);
  expect(contentGap).toBeGreaterThanOrEqual(8);
  expect(contentGap).toBeLessThanOrEqual(12);
  await screenshot(page, {
    path: `${failedQuizScreenshotDir}/course-week1-collapsed-week2-open-desktop.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await screenshot(page, {
    path: `${failedQuizScreenshotDir}/course-week1-collapsed-week2-open-mobile.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 1280, height: 900 });

  await page.reload();
  await expect(weekOneCard.getByRole('button', { name: 'Expand unit 1' })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  await expect(weekOneCard.locator('ol')).toBeHidden();
  await expect(weekTwoCard.getByRole('button', { name: 'Collapse unit 2' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await expect(weekTwoCard.locator('ol')).toBeVisible();
});

test('course detail shows prerequisite foundations and catalog navigation', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/courses/fixture-course');
  await expect(page.getByRole('heading', { name: 'Fixture course', exact: true })).toBeVisible();
  await expect(page.getByText(/^\d+ of \d+ topics done$/)).toBeVisible();
  await screenshot(page, {
    path: `${courseModelScreenshotDir}/course-1280.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await screenshot(page, {
    path: `${courseModelScreenshotDir}/course-390.png`,
    fullPage: true,
  });

  const targetCourseTitle = 'Fixture switching course';
  await page.goto('/courses/browse');
  await page.getByRole('link', { name: new RegExp(targetCourseTitle) }).click();
  await expect(page.getByRole('heading', { name: targetCourseTitle, exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Enroll again' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Take the placement check' })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Start Fixture switching course', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Unit 1 · Linear models', exact: true }),
  ).toBeVisible();
  const foundations = page.getByText('Foundations · 1 topic', { exact: true });
  await expect(foundations).toBeVisible();
  const buildsOnLine = page.getByText('Builds on Fixture course (1 of 1 topic left).', {
    exact: true,
  });
  await expect(buildsOnLine).toBeVisible();
  await expect(buildsOnLine.getByRole('link')).toHaveAttribute('href', '/courses/fixture-course');
  const foundationIntro = page.getByText(
    "Topics from other courses that this course needs. They're scheduled when a unit needs them.",
    { exact: true },
  );
  await expect(foundationIntro).toBeHidden();
  await page.getByRole('button', { name: 'Expand foundations' }).click();
  await expect(foundationIntro).toBeVisible();
  await screenshot(page, {
    path: `${courseModelScreenshotDir}/foundations-1280.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await screenshot(page, {
    path: `${courseModelScreenshotDir}/foundations-390.png`,
    fullPage: true,
  });
});

test('completed activity deep links can continue or show the session finish screen', async ({
  page,
}) => {
  const [session] = await db
    .insert(studySessions)
    .values({
      userId,
      kind: 'saturday',
      plannedMinutes: 30,
      status: 'active',
      startedAt: new Date('2026-01-03T12:00:00.000Z'),
    })
    .returning();
  if (!session) throw new Error('Could not create session fixture');
  const [paper, nextActivity] = await db
    .insert(sessionActivities)
    .values([
      {
        sessionId: session.id,
        idx: 0,
        kind: 'paper',
        exerciseIds: [],
        plannedMinutes: 10,
        status: 'completed',
      },
      {
        sessionId: session.id,
        idx: 1,
        kind: 'practice',
        conceptId: 'vectors',
        exerciseIds: ['vectors-magnitude'],
        plannedMinutes: 20,
        status: 'planned',
      },
    ])
    .returning();
  if (!paper || !nextActivity) throw new Error('Could not create activity fixtures');

  await page.goto(`/session/${session.id}?activity=${paper.id}`);
  await expect(page.getByRole('status').filter({ hasText: 'Paper reading complete.' })).toHaveText(
    'Paper reading complete.',
  );
  await expect(page.getByRole('link', { name: 'Continue' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('link', { name: 'Continue' })).toBeVisible();
  await page.getByRole('link', { name: 'Continue' }).click();
  await expect(page).toHaveURL(`/session/${session.id}`);
  await expect(page.getByRole('button', { name: 'Submit answer' })).toBeVisible();

  await db
    .update(sessionActivities)
    .set({ status: 'completed' })
    .where(eq(sessionActivities.id, nextActivity.id));
  await page.goto(`/session/${session.id}?activity=${paper.id}`);
  await expect(page.getByRole('heading', { name: 'Session complete' })).toBeVisible();
});

test('project evidence and reflection survive reloading the project page', async ({ page }) => {
  await page.goto('/projects/linreg-numpy');
  await page.getByLabel('Upload results.json').setInputFiles({
    name: 'results.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        project: 'linreg-numpy',
        version: 1,
        tests: [],
        metrics: { 'validation-mse': 999 },
        generated_at: '2026-01-01T12:00:00.000Z',
      }),
    ),
  });
  const submissionResponse = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      response.url().endsWith('/api/projects/linreg-numpy/results'),
  );
  await page.getByRole('button', { name: 'Upload results', exact: true }).click();
  const response = await submissionResponse;
  const responseBody = await response.json();
  expect(response.status(), JSON.stringify(responseBody)).toBe(201);
  await expect(page.getByRole('heading', { name: 'Project evidence' })).toBeVisible();
  await expect(page.getByText('No verifier tests were reported')).toBeVisible();
  await expect(page.getByText(/Validation MSE \(999\) must be below 0\.3/)).toBeVisible();
  await expect(page.getByText('Complete a gradient update.')).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Project evidence' })).toBeVisible();
  await expect(page.getByText('No verifier tests were reported')).toBeVisible();
  await expect(page.getByText(/Validation MSE \(999\) must be below 0\.3/)).toBeVisible();
  await expect(page.getByText('Complete a gradient update.')).toBeVisible();
});

test('failed project uploads update the Course status without a reload', async ({ page }) => {
  await markProjectPrerequisitesDone(db, userId, 'linreg-numpy');
  await db.insert(projectProgress).values({
    userId,
    projectId: 'linreg-numpy',
    status: 'completed',
    completedAt: new Date('2026-01-01T11:00:00.000Z'),
  });
  await page.goto('/courses/fixture-course');
  const project = page.getByRole('region', { name: 'Project' }).first();
  const projectLink = project.getByRole('link', { name: 'Linear regression in NumPy' });
  await expect(projectLink).toContainText('Complete');
  await projectLink.click();
  await expect(page).toHaveURL('/projects/linreg-numpy');
  await page.getByLabel('Upload results.json').setInputFiles({
    name: 'results.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        project: 'linreg-numpy',
        version: 1,
        tests: [],
        metrics: { 'validation-mse': 999 },
        generated_at: '2026-01-01T12:00:00.000Z',
      }),
    ),
  });

  const submissionResponse = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      response.url().endsWith('/api/projects/linreg-numpy/results'),
  );
  await page.getByRole('button', { name: 'Upload results', exact: true }).click();
  const response = await submissionResponse;
  const result = await response.json();
  expect(response.status(), JSON.stringify(result)).toBe(201);
  expect(result.status).toBe('in_progress');

  await page.getByRole('link', { name: 'Library', exact: true }).click();
  await expect(page).toHaveURL('/courses');
  await page.getByRole('link', { name: /Fixture course/ }).click();
  const updatedProject = page.getByRole('region', { name: 'Project' }).first();
  await expect(updatedProject).toContainText('In progress');
  await expect(updatedProject).not.toContainText('Complete');
});

test('lab activities show project progress and finish without awarding XP', async ({ page }) => {
  await markProjectPrerequisitesDone(db, userId, 'linreg-numpy');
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
  if (!session) throw new Error('Could not create lab session');
  await db.insert(sessionActivities).values({
    sessionId: session.id,
    idx: 0,
    kind: 'lab',
    projectId: 'linreg-numpy',
    exerciseIds: [],
    plannedMinutes: 20,
    status: 'in_progress',
  });

  await page.goto(`/session/${session.id}`);
  await expect(
    page.getByRole('heading', { name: 'Linear regression in NumPy' }).last(),
  ).toBeVisible();
  await expect(page.getByText('Not started', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open project' })).toHaveAttribute(
    'href',
    '/projects/linreg-numpy',
  );

  await db.insert(projectSubmissions).values({
    userId,
    projectId: 'linreg-numpy',
    results: {
      project: 'linreg-numpy',
      version: 1,
      tests: [{ id: 'test-predict', passed: true, message: 'passed' }],
      metrics: { 'validation-mse': 0.2 },
      generated_at: '2026-01-01T12:00:00.000Z',
    },
    passed: 1,
    total: 1,
    metrics: { 'validation-mse': 0.2 },
  });
  await page.reload();
  await expect(page.getByText('1 of 1 checks passed', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Done for today' }).click();
  await expect(page.getByRole('heading', { name: 'Session complete' })).toBeVisible();
  const sessionData = await page.evaluate(async (sessionId) => {
    const response = await fetch(`/api/sessions/${sessionId}`);
    return response.json() as Promise<{ xp: { session: number } }>;
  }, session.id);
  expect(sessionData.xp.session).toBe(0);
  expect(await db.select().from(xpEvents).where(eq(xpEvents.userId, userId))).toHaveLength(0);
});

test('Learn links to upcoming topics and progress, and Lab redirects to Library', async ({
  page,
}) => {
  await markCourseStarted();
  await page.goto('/');
  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  for (const label of ['Learn', 'Reviews', 'Library', 'Browse courses']) {
    await expect(navigation.getByRole('link', { name: label, exact: true })).toBeVisible();
  }
  await expect(navigation.getByRole('link', { name: /^(Up next|Progress)$/ })).toHaveCount(0);
  const main = page.getByRole('main');
  await expect(main.getByRole('link', { name: 'Upcoming topics', exact: true })).toHaveAttribute(
    'href',
    '/map',
  );
  await expect(main.getByRole('link', { name: 'View progress', exact: true })).toHaveAttribute(
    'href',
    '/progress',
  );

  await page.goto('/lab');
  await expect(page).toHaveURL('/courses');
  await expect(page.getByRole('heading', { name: 'Library', exact: true })).toBeVisible();
});

test('Learn offers alternative lessons and starts the selected lesson', async ({ page }) => {
  await markCourseStarted();
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  const learn = await page.evaluate(async () => {
    const response = await fetch('/api/learn');
    return response.json() as Promise<{
      choices: Array<{
        conceptId: string;
        title: string;
        xp: number;
        recommended: boolean;
      }>;
    }>;
  });
  expect(learn.choices.length).toBeGreaterThan(1);
  const chosen = learn.choices.find((choice) => !choice.recommended);
  if (!chosen) throw new Error('Expected a non-recommended lesson choice');

  await expect(page.getByRole('heading', { name: 'Or pick a lesson', exact: true })).toBeVisible();
  const choicesList = page
    .getByRole('heading', { name: 'Or pick a lesson', exact: true })
    .locator('..')
    .getByRole('list');
  await expect(choicesList.getByRole('listitem')).toHaveCount(learn.choices.length);
  for (const choice of learn.choices) {
    await expect(choicesList.getByText(choice.title, { exact: true })).toBeVisible();
  }
  const recommended = learn.choices.find((choice) => choice.recommended);
  if (recommended) {
    await expect(
      choicesList
        .getByRole('listitem')
        .filter({ hasText: recommended.title })
        .getByText('Recommended', { exact: true }),
    ).toBeVisible();
  }
  const chosenRow = choicesList.getByRole('listitem').filter({ hasText: chosen.title });
  await expect(chosenRow.getByText(`+${chosen.xp} XP`, { exact: true })).toBeVisible();
  await expect(chosenRow.getByRole('button', { name: 'Start', exact: true })).toBeVisible();
  await screenshot(page, {
    path: `${chooseLessonScreenshotDir}/home-desktop.png`,
    fullPage: true,
  });

  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await screenshot(page, {
    path: `${chooseLessonScreenshotDir}/home-mobile.png`,
    fullPage: true,
  });

  await page.setViewportSize({ width: 1280, height: 900 });
  await chosenRow.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page).toHaveURL(/\/session\//);
  await expect(page.getByRole('heading', { name: chosen.title, exact: true })).toBeVisible();
  const sessionId = new URL(page.url()).pathname.split('/').at(-1);
  if (!sessionId) throw new Error('Expected a session id after starting the lesson');
  const session = await page.evaluate(async (id) => {
    const response = await fetch(`/api/sessions/${id}`);
    return response.json() as Promise<{
      activities: Array<{ kind: string; conceptId?: string }>;
    }>;
  }, sessionId);
  expect(
    session.activities.some(
      (activity) => activity.kind === 'learn' && activity.conceptId === chosen.conceptId,
    ),
  ).toBe(true);
  await page.getByRole('link', { name: 'Learn', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Resume session', exact: true })).toHaveAttribute(
    'href',
    `/session/${sessionId}`,
  );
});

test('stub projects have no lab link or results form', async ({ page }) => {
  const [session] = await db
    .insert(studySessions)
    .values({
      userId,
      kind: 'saturday',
      plannedMinutes: 120,
      status: 'active',
      startedAt: new Date('2026-01-01T12:00:00.000Z'),
    })
    .returning();
  if (!session) throw new Error('Could not create stub project session');
  await db.insert(sessionActivities).values({
    sessionId: session.id,
    idx: 0,
    kind: 'lab',
    projectId: 'optimization-project',
    exerciseIds: [],
    plannedMinutes: 50,
    status: 'in_progress',
  });

  await page.goto(`/session/${session.id}`);
  await expect(page.getByRole('heading', { name: 'Session complete' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Optimization playground' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Open project' })).toHaveCount(0);

  await page.goto('/projects/optimization-project');
  await expect(page.getByRole('heading', { name: 'Optimization playground' })).toBeVisible();
  await expect(page.getByText('Coming soon', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Submit results' })).toHaveCount(0);
  await expect(page.getByLabel('Upload results.json')).toHaveCount(0);
});

test('unknown projects show the unavailable route message', async ({ page }) => {
  await page.goto('/projects/unknown-project');
  await expect(page.getByRole('alert')).toHaveText('Project unavailable.');
});

test('available project rows display learner progress', async ({ page }) => {
  await markProjectPrerequisitesDone(db, userId, 'linreg-numpy');
  await db.insert(projectProgress).values({
    userId,
    projectId: 'linreg-numpy',
    status: 'in_progress',
  });
  await page.goto('/courses/fixture-course');
  const project = page.getByRole('region', { name: 'Project' }).first();
  await expect(project.getByRole('link', { name: /Linear regression in NumPy/ })).toContainText(
    'In progress',
  );
});

test('navigation cleanup pages render at desktop and mobile widths', async ({ page }) => {
  await markCourseStarted();
  const duplicateKeyWarnings: string[] = [];
  page.on('console', (message) => {
    if (/same key/i.test(message.text())) duplicateKeyWarnings.push(message.text());
  });
  await page.route('**/api/learn', async (route) => {
    const response = await route.fetch({
      headers: { ...route.request().headers(), 'x-now': '2026-01-01T12:00:00.000Z' },
    });
    const payload = await response.json();
    payload.tasks = [
      {
        id: 'next-up-vectors-practice-first',
        activityKind: 'practice',
        label: 'Practice',
        conceptId: 'vectors',
        title: 'Vectors practice',
        xp: 10,
        prerequisites: [],
      },
      {
        id: 'next-up-vectors-practice-second',
        activityKind: 'practice',
        label: 'Practice',
        conceptId: 'vectors',
        title: 'Vectors practice',
        xp: 10,
        prerequisites: [],
      },
    ];
    payload.doneToday = [
      {
        activityId: 'activity-first-session',
        label: 'Lesson',
        title: 'Vectors',
        xp: 20,
        completedAt: '2026-01-01T10:00:00.000Z',
      },
      {
        activityId: 'activity-second-session',
        label: 'Lesson',
        title: 'Vectors',
        xp: 20,
        completedAt: '2026-01-01T10:00:00.000Z',
      },
      {
        activityId: 'activity-practice',
        label: 'Practice',
        title: 'Dot product practice',
        xp: 10,
        completedAt: '2026-01-01T11:00:00.000Z',
      },
    ];
    await route.fulfill({ response, body: JSON.stringify(payload) });
  });

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  await hideTutorLauncher(page);
  const nextUpCard = page
    .locator('[data-slot="card"]')
    .filter({ has: page.getByRole('heading', { name: 'Next up' }) });
  await expect(nextUpCard.getByRole('heading', { name: 'Vectors practice' })).toHaveCount(2);
  await expect(page.getByRole('heading', { name: 'Done today' })).toBeVisible();
  const doneTodayCard = page
    .locator('[data-slot="card"]')
    .filter({ has: page.getByRole('heading', { name: 'Done today' }) });
  await expect(doneTodayCard.getByText('Vectors', { exact: true }).first()).toBeVisible();
  await expect(doneTodayCard.getByText('Dot product practice', { exact: true })).toBeVisible();
  expect(duplicateKeyWarnings).toEqual([]);
  await screenshot(page, {
    path: `${navCleanupScreenshotDir}/home-desktop.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('[data-slot="card-title"]')).toHaveText([
    'Next up',
    'Done today',
    'Your progress',
  ]);
  await screenshot(page, {
    path: `${navCleanupScreenshotDir}/home-mobile.png`,
    fullPage: true,
  });

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/courses/fixture-course');
  const weekOneCard = page
    .locator('[data-slot="card"]')
    .filter({ has: page.getByRole('heading', { name: 'Unit 1 · ML fundamentals' }) });
  const weekTwoCard = page
    .locator('[data-slot="card"]')
    .filter({ has: page.getByRole('heading', { name: 'Unit 2 · Optimization' }) });
  await expect(weekOneCard).toContainText('Linear regression in NumPy');
  await weekTwoCard.getByRole('button', { name: 'Expand unit 2' }).click();
  await expect(weekTwoCard).toContainText('Project coming soon');
  await screenshot(weekOneCard, {
    path: `${navCleanupScreenshotDir}/course-week-1-desktop.png`,
  });
  await screenshot(weekTwoCard, {
    path: `${navCleanupScreenshotDir}/course-week-2-desktop.png`,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await screenshot(weekOneCard, {
    path: `${navCleanupScreenshotDir}/course-week-1-mobile.png`,
  });
  await screenshot(weekTwoCard, {
    path: `${navCleanupScreenshotDir}/course-week-2-mobile.png`,
  });

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/progress');
  await expect(page.getByRole('heading', { name: 'By course' })).toBeVisible();
  await screenshot(page, {
    path: `${navCleanupScreenshotDir}/progress-desktop.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await screenshot(page, {
    path: `${navCleanupScreenshotDir}/progress-mobile.png`,
    fullPage: true,
  });

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/projects/linreg-numpy');
  await expect(page.getByRole('heading', { name: 'Linear regression in NumPy' })).toBeVisible();
  await screenshot(page, {
    path: `${navCleanupScreenshotDir}/project-desktop.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await screenshot(page, {
    path: `${navCleanupScreenshotDir}/project-mobile.png`,
    fullPage: true,
  });
});

test('@authored authored course-structure lessons render their diagrams', async ({ page }) => {
  // This batch visits many lessons and captures each diagram; CI needs time for those screenshots.
  test.setTimeout(120_000);
  test.skip(
    process.env.PLAYWRIGHT_CONTENT_DIR !== 'content',
    'requires the repository content directory',
  );
  await page.setViewportSize({ width: 800, height: 1000 });
  await mockLessonReview(
    page,
    'what-is-ml',
    'What machine learning is, and how this course fits together',
  );
  await page.goto('/lessons/what-is-ml');
  await hideTutorLauncher(page);
  await expect(page.locator('article > h2').nth(1)).toContainText('2.');
  const roadmap = page.getByRole('img', {
    name: /^The seven steps of the house-price model/,
  });
  await expect(roadmap).toBeVisible();
  await roadmap.evaluate((image) => {
    image.style.width = '800px';
    image.style.maxWidth = 'none';
  });
  await screenshot(roadmap, {
    path: `${courseStructureBatch1ScreenshotDir}/what-is-ml-kp2.png`,
  });

  await mockLessonReview(page, 'matrices', 'Matrices');
  await page.goto('/lessons/matrices');
  await hideTutorLauncher(page);
  await expect(page.locator('article > h2').first()).toContainText('1.');
  const matrixDiagram = page.getByRole('img', {
    name: 'House rows (12, 3, 20) and (8, 2, 5) are each dotted with weights (25, 10, minus 1) to give prices 310 and 215',
  });
  await expect(matrixDiagram).toBeVisible();
  await matrixDiagram.evaluate((image) => {
    image.style.width = '800px';
    image.style.maxWidth = 'none';
  });
  await screenshot(matrixDiagram, {
    path: `${courseStructureBatch1ScreenshotDir}/matrices-kp1.png`,
  });

  for (const [conceptId, title] of [
    ['supervised-learning', 'Supervised learning'],
    ['vectors', 'Vectors'],
    ['dot-product', 'Dot product'],
  ]) {
    const knowledgePointCount = await mockLessonReview(page, conceptId, title);
    await page.goto(`/lessons/${conceptId}`);
    await hideTutorLauncher(page);
    const knowledgePoints = page.locator('article');
    await expect(knowledgePoints).toHaveCount(knowledgePointCount);
    for (let index = 0; index < (await knowledgePoints.count()); index += 1) {
      const knowledgePoint = knowledgePoints.nth(index);
      await expect(knowledgePoint.locator(':scope > h2')).toContainText(`${index + 1}.`);
      await screenshot(knowledgePoint, {
        path: `${courseStructureBatch1ScreenshotDir}/${conceptId}-kp${index + 1}.png`,
      });
    }
  }

  for (const [conceptId, title] of [
    ['linear-regression', 'Linear regression'],
    ['derivatives', 'Derivatives'],
    ['loss-functions', 'Loss functions'],
    ['partial-derivatives', 'Partial derivatives'],
    ['gradients', 'Gradients'],
  ]) {
    const knowledgePointCount = await mockLessonReview(page, conceptId, title);
    await page.goto(`/lessons/${conceptId}`);
    await hideTutorLauncher(page);
    const knowledgePoints = page.locator('article');
    await expect(knowledgePoints).toHaveCount(knowledgePointCount);
    for (let index = 0; index < (await knowledgePoints.count()); index += 1) {
      const knowledgePoint = knowledgePoints.nth(index);
      await expect(knowledgePoint.locator(':scope > h2')).toContainText(`${index + 1}.`);
      await screenshot(knowledgePoint, {
        path: `${courseStructureBatch2ScreenshotDir}/${conceptId}-kp${index + 1}.png`,
      });
    }
  }

  await mockLessonReview(page, 'derivatives', 'Derivatives');
  await page.goto('/lessons/derivatives');
  await hideTutorLauncher(page);
  await expect(page.getByRole('heading', { name: 'Goal', exact: true })).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: "What you're learning", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: 'What is a derivative?', exact: true }),
  ).toBeVisible();
  const derivativeDiagram = page.getByRole('img', {
    name: /curve d equals t squared.*slope 7.*slope 6/i,
  });
  await expect(derivativeDiagram).toBeVisible();
  await derivativeDiagram.evaluate((image) => {
    image.style.width = '800px';
    image.style.maxWidth = 'none';
  });
  await screenshot(derivativeDiagram, {
    path: `${courseStructureBatch3ScreenshotDir}/derivatives-kp1.png`,
  });

  await page.setViewportSize({ width: 1440, height: 1000 });
  for (const [conceptId, title, knowledgePointTitle, screenshotName, expectedTexts] of [
    [
      'partial-derivatives',
      'Partial derivatives',
      'Change one input at a time',
      'pd-hold-fixed',
      ['A function with two inputs', 'The definition'],
    ],
    [
      'backpropagation',
      'Backpropagation',
      'Work backwards through a small network',
      'bp-by-hand',
      ['One backward step at a time', 'Worked example'],
    ],
    [
      'chain-rule',
      'Chain rule',
      'Multiply the rates along a chain',
      'cr-rates-multiply',
      [
        'A nudge passing through two steps',
        'The chain rule',
        'How the second rate changes the answer',
      ],
    ],
    [
      'gradient-descent',
      'Gradient descent',
      'Take one step downhill',
      'gd-downhill-update',
      ['One step on a bowl', 'The update rule', 'Worked example'],
    ],
  ] as const) {
    await mockLessonReview(page, conceptId, title);
    await page.goto(`/lessons/${conceptId}`);
    await hideTutorLauncher(page);
    await expect(page.getByRole('heading', { name: 'Goal', exact: true })).toHaveCount(0);
    await expect(
      page.getByRole('heading', { name: "What you're learning", exact: true }),
    ).toHaveCount(0);
    if (conceptId === 'gradient-descent') {
      await expect(
        page.getByRole('heading', { name: 'What is gradient descent?', exact: true }),
      ).toBeVisible();
    }
    const knowledgePoint = page
      .locator('article')
      .filter({ has: page.getByRole('heading', { name: new RegExp(knowledgePointTitle) }) });
    await expect(knowledgePoint).toHaveCount(1);
    const usesWriteLessonLabels = conceptId === 'chain-rule' || conceptId === 'gradient-descent';
    for (const expectedText of expectedTexts) {
      await expect(knowledgePoint).toContainText(expectedText);
    }
    if (usesWriteLessonLabels) {
      await expect(knowledgePoint.locator('figure img[alt]')).toHaveCount(1);
    }
    await expect(knowledgePoint.locator('.katex-error')).toHaveCount(0);
    await screenshot(knowledgePoint, {
      path: `${mathLinesScreenshotDir}/${screenshotName}.png`,
    });
  }
});

async function mockLessonReview(
  page: Page,
  conceptId: string,
  conceptTitle: string,
): Promise<number> {
  const source = await readFile(`content/lessons/${conceptId}.yaml`, 'utf8');
  const parsed = LessonSchema.parse(parse(source));
  if (!('knowledge_points' in parsed)) throw new Error('Expected a knowledge-point lesson');
  const lesson = normalizeLesson(parsed, () => false);
  const knowledgePoints = lesson.knowledge_points;
  if (!knowledgePoints) throw new Error('Expected normalized knowledge points');
  await page.route(`**/api/lessons/${conceptId}/review`, (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        lesson: {
          where_this_fits: lesson.where_this_fits,
          final: lesson.final,
          blocks: lesson.blocks,
          knowledge_points: lesson.knowledge_points,
        },
        checks: {},
        runStatus: null,
        checkAnswers: {},
        conceptTitle,
        canRestart: false,
      }),
    }),
  );
  await page.route('**/api/exercises/**', (route) => {
    const id = new URL(route.request().url()).pathname.split('/').at(-1);
    return route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ id, type: 'explain', prompt: 'Final check.' }),
    });
  });
  return knowledgePoints.length;
}

async function hideTutorLauncher(page: Page) {
  await page.addStyleTag({
    content: 'button[aria-label="Open tutor"] { display: none !important; }',
  });
}

test('a fresh learner sees course choice without XP', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  await expect(page).toHaveTitle('Open Academy');
  await expect(page.getByRole('heading', { name: 'Learn', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Choose a course' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Fixture course/ })).toBeVisible();
  await screenshot(page, {
    path: `${brandScreenshotDir}/home-desktop.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await screenshot(page, {
    path: `${brandScreenshotDir}/home-mobile.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await screenshot(page, {
    path: `${screenshotDir}/learn-fresh.png`,
    fullPage: true,
  });
});

test('a fresh started learner sees outline order and prerequisite needs', async ({ page }) => {
  await markCourseStarted();
  await page.goto('/');
  const firstLessonTask = page
    .locator('li')
    .filter({ has: page.getByText('Lesson', { exact: true }) })
    .first();
  await expect(firstLessonTask).toContainText('Vectors');
  await screenshot(page, {
    path: `${screenshotDir}/learn-fresh-outline.png`,
    fullPage: true,
  });

  await page.goto('/courses/fixture-course');
  const secondTopic = page.locator('li').filter({ hasText: '1.2' });
  await expect(secondTopic).toContainText('Needs Vectors');
  const weekTwoCard = page
    .locator('[data-slot="card"]')
    .filter({ has: page.getByRole('heading', { name: 'Unit 2 · Optimization' }) });
  await weekTwoCard.getByRole('button', { name: 'Expand unit 2' }).click();
  const noLessonRow = page.getByRole('listitem').filter({
    has: page.getByText('Matrix products'),
  });
  await expect(noLessonRow).toContainText('Needs Vectors · Lesson coming soon');
  await expect(noLessonRow.getByText('Supplemental', { exact: true })).toBeVisible();
  await expect(noLessonRow.getByRole('link')).toHaveCount(0);
  await expect(noLessonRow.locator('p.font-medium')).toHaveClass(/text-muted-foreground/);
  await expect(noLessonRow.locator(':scope > div')).not.toHaveClass(/opacity-60/);
  const lessonRow = page
    .getByRole('listitem')
    .filter({ has: page.getByText('Vectors', { exact: true }) });
  await expect(lessonRow.getByText('Supplemental', { exact: true })).toHaveCount(0);
  await expect(lessonRow.getByRole('link')).toHaveCount(1);
  await expect(lessonRow).not.toContainText('Lesson coming soon');
  const projectSections = page.getByRole('region', { name: 'Project' });
  const weekOneProject = projectSections.first();
  await expect(
    weekOneProject.getByRole('link', { name: 'Linear regression in NumPy' }),
  ).toHaveCount(0);
  await expect(weekOneProject).toContainText('Waiting on prerequisites');
  const weekTwoProject = projectSections.nth(1);
  const stubProjectTitle = weekTwoProject
    .locator('.text-muted-foreground')
    .filter({ hasText: 'Optimization playground' });
  await expect(stubProjectTitle).toHaveCount(1);
  await expect(weekTwoProject.getByText('Project coming soon', { exact: true })).toBeVisible();
  await expect(weekTwoProject.getByRole('link')).toHaveCount(0);
  await page.setViewportSize({ width: 1440, height: 900 });
  await screenshot(page, {
    path: `${courseComingSoonScreenshotDir}/desktop.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await screenshot(page, {
    path: `${courseComingSoonScreenshotDir}/mobile.png`,
    fullPage: true,
  });
  await screenshot(page, {
    path: `${screenshotDir}/course-fresh.png`,
    fullPage: true,
  });
});

test('Course marks completed lessons green and links the whole row', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await markCourseStarted();
  await db.insert(lessonRuns).values({
    userId,
    conceptId: 'vectors',
    status: 'completed',
    startedAt: new Date('2026-01-01T10:00:00.000Z'),
    updatedAt: new Date('2026-01-01T10:10:00.000Z'),
    completedAt: new Date('2026-01-01T10:10:00.000Z'),
  });
  const lastReviewAt = new Date();
  const reviewDates = new Map<string, Date>();
  for (const [conceptId, daysFromToday] of [
    ['vectors', 10],
    ['derivatives', -1],
    ['linear-algebra', 1],
  ] as const) {
    const dueAt = new Date(lastReviewAt);
    dueAt.setDate(dueAt.getDate() + daysFromToday);
    reviewDates.set(conceptId, dueAt);
  }
  const completedTopics = [
    ['vectors', ['conceptual', 'math', 'transfer']],
    ['derivatives', ['conceptual', 'math', 'transfer']],
    ['linear-algebra', ['conceptual', 'math', 'implementation']],
  ] as const;
  await db.insert(mastery).values(
    completedTopics.flatMap(([conceptId, dimensions]) =>
      dimensions.map((dimension) => ({
        userId,
        conceptId,
        dimension,
        state: 'assisted' as const,
      })),
    ),
  );
  await db.insert(mastery).values([
    {
      userId,
      conceptId: 'supervised-learning',
      dimension: 'conceptual',
      state: 'introduced',
    },
    {
      userId,
      conceptId: 'supervised-learning',
      dimension: 'math',
      state: 'introduced',
    },
  ]);
  await db.insert(reviewCards).values(
    [...reviewDates].map(([conceptId, dueAt]) => ({
      userId,
      conceptId,
      dimension: 'math',
      fsrs: newReviewCard(lastReviewAt),
      dueAt,
      lastReviewAt,
      reps: 1,
      lapses: 0,
      suspendedAt: null,
    })),
  );
  await page.goto('/courses/fixture-course');
  const completedRow = page.getByRole('link', { name: /1\.1.*Vectors/ });
  await expect(completedRow).toContainText('Complete');
  await expect(completedRow).toContainText('Baseline mastery · Next review in 10 days');
  await expect(completedRow).toHaveClass(/emerald/);
  const dueTodayRow = page.getByRole('link', { name: /1\.2.*Derivatives/ });
  const dueTomorrowRow = page.getByRole('link', { name: /1\.3.*Linear algebra for ML/ });
  await expect(dueTodayRow).toContainText('Baseline mastery · Review due today');
  await expect(dueTomorrowRow).toContainText('Baseline mastery · Next review tomorrow');
  const incompleteRow = page.getByRole('link', { name: /1\.4.*Supervised learning/ });
  await expect(incompleteRow).toContainText('Mastery: Attempted');
  await expect(
    page.locator('[data-slot="sidebar"][aria-label="Tutor"] [data-slot="sidebar-container"]'),
  ).toBeHidden();
  await screenshot(page, {
    path: `${screenshotDir}/course-closed-1280x720.png`,
  });
  await screenshot(page, {
    path: `${screenshotDir}/course-complete-row.png`,
    fullPage: true,
  });
  await screenshot(page, {
    path: `${masteryLevelsScreenshotDir}/desktop.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await screenshot(page, {
    path: `${masteryLevelsScreenshotDir}/mobile.png`,
    fullPage: true,
  });
  await completedRow.click();
  await expect(page).toHaveURL(/\/lessons\/vectors$/);
});

test('learner can restart a completed topic', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await markCourseStarted();
  await db.insert(courseEnrollments).values(
    ['fixture-switching-course', 'fixture-third-course'].map((courseId) => ({
      userId,
      courseId,
      status: 'active' as const,
      startMethod: 'beginning' as const,
    })),
  );
  await db.insert(lessonRuns).values({
    userId,
    conceptId: 'vectors',
    status: 'completed',
    startedAt: new Date('2026-01-01T10:00:00.000Z'),
    updatedAt: new Date('2026-01-01T10:10:00.000Z'),
    completedAt: new Date('2026-01-01T10:10:00.000Z'),
  });
  await db.insert(mastery).values([
    { userId, conceptId: 'vectors', dimension: 'conceptual', state: 'assisted' },
    { userId, conceptId: 'vectors', dimension: 'math', state: 'assisted' },
    { userId, conceptId: 'vectors', dimension: 'transfer', state: 'assisted' },
  ]);

  await page.goto('/');
  const learnPayload = await page.evaluate(async () => (await fetch('/api/learn')).json());
  expect(learnPayload.today.studyCourses).toHaveLength(3);
  expect(
    learnPayload.today.studyCourses.reduce(
      (total: number, course: { topicsDone: number }) => total + course.topicsDone,
      0,
    ),
  ).toBe(1);
  const progressCard = page
    .locator('[data-slot="card"]')
    .filter({ has: page.getByRole('heading', { name: 'Your progress' }) });
  await expect(progressCard).toBeVisible();
  await screenshot(progressCard, {
    path: `${restartTopicScreenshotDir}/home-course-card.png`,
  });

  await page.goto('/courses/fixture-course');
  const topicRow = page.getByRole('link', { name: /1\.1.*Vectors/ });
  await expect(topicRow).toContainText('Complete');
  await expect(page.getByRole('button', { name: 'Restart', exact: true })).toHaveCount(0);
  await topicRow.click();
  await expect(page).toHaveURL(/\/lessons\/vectors$/);
  await expect(page.getByRole('heading', { name: 'Vectors', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Restart topic', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Restart Vectors?' })).toBeVisible();
  await expect(dialog).toContainText(
    "Your progress and reviews for this topic are cleared and it goes back to not started. XP you've earned stays.",
  );
  await screenshot(dialog, {
    path: `${restartTopicScreenshotDir}/lesson-restart-dialog.png`,
  });
  await dialog.getByRole('button', { name: 'Restart topic' }).click();
  await expect(page).toHaveURL('/courses/fixture-course');
  const restartedTopicRow = page.getByRole('link', { name: /1\.1.*Vectors/ });
  await expect(restartedTopicRow).not.toContainText('Complete');
  await expect(page.getByRole('button', { name: 'Restart', exact: true })).toHaveCount(0);
  await screenshot(restartedTopicRow, {
    path: `${restartTopicScreenshotDir}/course-topic-restarted.png`,
  });
});

test('passing a knowledge point increases Learn XP after reload', async ({ page }) => {
  await markCourseStarted();
  const [session] = await db
    .insert(studySessions)
    .values({ userId, plannedMinutes: 20, status: 'active', kind: 'weekday' })
    .returning();
  if (!session) throw new Error('Could not create KP session');
  await db.insert(sessionActivities).values({
    sessionId: session.id,
    idx: 0,
    kind: 'learn',
    conceptId: 'supervised-learning',
    plannedMinutes: 20,
    status: 'in_progress',
  });
  await page.goto('/');
  const before = await page.evaluate(async () => (await fetch('/api/learn')).json());
  expect(before.xp.today).toBe(0);
  await page.goto(`/session/${session.id}`);
  await expect(page.getByTestId('lesson-problem')).toBeVisible();
  await answerCurrentProblem(page);
  await expect(page.getByRole('button', { name: 'Next problem' })).toBeVisible();
  await page.getByRole('button', { name: 'Next problem' }).click();
  await answerCurrentProblem(page);
  await page.goto('/');
  await expect
    .poll(async () => {
      const response = await page.evaluate(async () => (await fetch('/api/learn')).json());
      return response.xp.today;
    })
    .toBe(15);
});

async function answerCurrentProblem(page: Page) {
  await expect
    .poll(async () =>
      page.evaluate(async () => {
        const response = await fetch('/api/lessons/supervised-learning/run');
        const body = await response.json();
        return body.run?.pendingProblem?.id ?? null;
      }),
    )
    .toBeTruthy();
  const run = await page.evaluate(async () => {
    const response = await fetch('/api/lessons/supervised-learning/run');
    return (await response.json()).run;
  });
  const problem = run.pendingProblem;
  const answer = await page.evaluate(async (id) => {
    const response = await fetch(`/api/test/lesson-problems/${id}/answer`);
    return response.json();
  }, problem.id);
  if (problem.exercise.type === 'mc') {
    const ids = Array.isArray(answer.answer) ? answer.answer : [answer.answer];
    for (const id of ids) {
      await page.locator(`[id="${problem.exercise.id}-${id}"]`).click();
    }
  } else {
    await page.getByLabel('Your answer').fill(String(answer.answer));
  }
  await page.getByRole('button', { name: 'Submit answer' }).click();
  await expect(page.getByRole('status')).toContainText('Correct');
}

test.describe('learner timezone header', () => {
  test.use({ timezoneId: 'America/Los_Angeles' });

  test('sends the browser timezone with API requests', async ({ page }) => {
    const request = page.waitForRequest((candidate) => candidate.url().endsWith('/api/learn'));
    await page.goto('/');
    expect((await request).headers()['x-time-zone']).toBe('America/Los_Angeles');
  });
});
