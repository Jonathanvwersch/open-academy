import { mkdirSync } from 'node:fs';
import { newReviewCard } from '@open-academy/engine/internal/memory/fsrs';
import { expect, test } from '@playwright/test';
import { and, eq } from 'drizzle-orm';
import { env } from '../../apps/api/src/config.js';
import { createDb } from '../../apps/api/src/db/client.js';
import {
  courseEnrollments,
  reviewCards,
  sessionActivities,
  studySessions,
  users,
} from '../../apps/api/src/db/schema.js';
import { enrollInDefaultCourse } from './course-start.js';
import { screenshot } from './diagnostic-screenshot.js';
import { openTutorWithShortcut } from './tutor-shortcut.js';

const db = createDb(env.TEST_DATABASE_URL);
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
      displayName: 'Sidebar E2E learner',
      timezone: 'UTC',
      startDate: '2026-01-01',
      prefs: { scheduleMinutes: 60 },
    })
    .returning();
  if (!user) throw new Error('Could not create sidebar E2E learner');
  userId = user.id;
  await enrollInDefaultCourse(db, userId);
  await db.insert(courseEnrollments).values({
    userId,
    courseId: 'fixture-switching-course',
    status: 'active',
    startMethod: 'beginning',
  });
});

test.afterAll(async () => {
  await db.$client.end();
});

test('desktop sidebar collapse persists across reload', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Next up', exact: true })).toBeVisible();
  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  const header = navigation.locator('[data-sidebar="header"]');
  const footer = navigation.locator('[data-sidebar="footer"]');
  await expect(header.getByRole('button', { name: 'Collapse navigation' })).toBeVisible();
  await expect(
    footer.getByRole('button', { name: /Collapse navigation|Expand navigation/ }),
  ).toHaveCount(0);
  await expect(
    navigation.locator('a[href^="/courses/"]:not([href="/courses/browse"])'),
  ).toHaveCount(0);
  const navRows = ['Learn', 'Reviews', 'Library', 'Browse courses'].map((name) =>
    navigation.getByRole('link', { name, exact: true }),
  );
  const navBoxes = await Promise.all(navRows.map((row) => row.boundingBox()));
  for (let index = 1; index < navBoxes.length; index += 1) {
    const previous = navBoxes[index - 1];
    const next = navBoxes[index];
    expect(previous).not.toBeNull();
    expect(next).not.toBeNull();
    expect((next?.y ?? 0) - ((previous?.y ?? 0) + (previous?.height ?? 0))).toBeGreaterThanOrEqual(
      4,
    );
  }
  await screenshot(page, {
    path: 'test-results/sidebar-home-expanded.png',
    animations: 'disabled',
  });
  await header.getByRole('button', { name: 'Collapse navigation' }).click();
  await expect(header.getByRole('button', { name: 'Expand navigation' })).toBeVisible();
  await expect(header.getByRole('link', { name: 'Open Academy home' })).toHaveCount(0);
  await screenshot(page, {
    path: 'test-results/sidebar-home-collapsed.png',
    animations: 'disabled',
  });
  await page.reload();
  await expect(header.getByRole('button', { name: 'Expand navigation' })).toBeVisible();
  await header.getByRole('button', { name: 'Expand navigation' }).click();
  await expect(header.getByRole('button', { name: 'Collapse navigation' })).toBeVisible();
  await page.reload();
  await expect(header.getByRole('button', { name: 'Collapse navigation' })).toBeVisible();
});

test('auth-pending shell shows the real sidebar without shifting navigation', async ({
  page,
}, testInfo) => {
  await page.addInitScript(() => localStorage.setItem('academy.shell-hint', '1'));
  await page.setViewportSize({ width: 1440, height: 900 });
  let releaseAuth: () => void = () => {};
  const authGate = new Promise<void>((resolve) => {
    releaseAuth = resolve;
  });
  let authRequestStarted = false;
  let coursesRequests = 0;
  let reviewsRequests = 0;
  page.on('request', (request) => {
    const pathname = new URL(request.url()).pathname;
    if (pathname === '/api/courses') coursesRequests += 1;
    if (pathname === '/api/reviews/due-count') reviewsRequests += 1;
  });
  await page.route('**/api/auth/me', async (route) => {
    authRequestStarted = true;
    await authGate;
    await route.continue({
      headers: { ...route.request().headers(), 'x-now': '2026-01-01T12:00:00.000Z' },
    });
  });

  await page.goto('/');
  const shell = page.getByTestId('app-shell-skeleton');
  try {
    await expect.poll(() => authRequestStarted).toBe(true);
    await expect(shell).toBeVisible();
    const navigation = page.getByRole('navigation', { name: 'Main navigation' });
    for (const label of ['Learn', 'Reviews', 'Library', 'Browse courses']) {
      await expect(navigation.getByRole('link', { name: label, exact: true })).toBeVisible();
      await expect(navigation.getByText(label, { exact: true })).toBeVisible();
    }
    await expect(
      navigation.getByRole('button', { name: 'Account menu', exact: true }),
    ).toBeDisabled();
    await expect(navigation.getByRole('button', { name: 'Collapse navigation' })).toBeVisible();
    await expect(navigation.getByTestId('reviews-due-skeleton')).toBeVisible();
    const navMenu = navigation.locator('[data-sidebar="menu"]').first();
    await expect(navMenu.locator('[data-sidebar="menu-skeleton"]')).toHaveCount(0);
    expect(coursesRequests).toBe(0);
    expect(reviewsRequests).toBe(0);

    const linkLabels = ['Learn', 'Reviews', 'Library', 'Browse courses'];
    const pendingBoxes = await Promise.all(
      linkLabels.map((label) =>
        navigation.getByRole('link', { name: label, exact: true }).boundingBox(),
      ),
    );
    mkdirSync(testInfo.outputDir, { recursive: true });
    await screenshot(page, {
      path: testInfo.outputPath('root-pending-expanded-1440x900.png'),
      animations: 'disabled',
    });

    await navigation.getByRole('button', { name: 'Collapse navigation' }).click();
    await expect(navigation.getByRole('button', { name: 'Expand navigation' })).toBeVisible();
    await screenshot(page, {
      path: testInfo.outputPath('root-pending-collapsed-1440x900.png'),
      animations: 'disabled',
    });
    await navigation.getByRole('button', { name: 'Expand navigation' }).click();
    await expect(navigation.getByRole('button', { name: 'Collapse navigation' })).toBeVisible();

    releaseAuth();
    await expect(page.getByRole('heading', { name: 'Next up', exact: true })).toBeVisible();
    await expect.poll(() => coursesRequests > 0 && reviewsRequests > 0).toBe(true);
    await expect(shell).toBeHidden();
    const loadedNavigation = page.getByRole('navigation', { name: 'Main navigation' });
    const loadedBoxes = await Promise.all(
      linkLabels.map((label) =>
        loadedNavigation.getByRole('link', { name: label, exact: true }).boundingBox(),
      ),
    );
    for (let index = 0; index < pendingBoxes.length; index += 1) {
      const pending = pendingBoxes[index];
      const loaded = loadedBoxes[index];
      expect(pending).not.toBeNull();
      expect(loaded).not.toBeNull();
      if (!pending || !loaded) throw new Error('Expected visible navigation link bounds');
      for (const key of ['x', 'y', 'width', 'height'] as const) {
        expect(Math.abs(pending[key] - loaded[key])).toBeLessThanOrEqual(1);
      }
    }
  } finally {
    releaseAuth();
  }
});

test('mobile auth-pending shell uses the real header and navigation', async ({
  page,
}, testInfo) => {
  await page.addInitScript(() => localStorage.setItem('academy.shell-hint', '1'));
  await page.setViewportSize({ width: 390, height: 844 });
  let releaseAuth: () => void = () => {};
  const authGate = new Promise<void>((resolve) => {
    releaseAuth = resolve;
  });
  await page.route('**/api/auth/me', async (route) => {
    await authGate;
    await route.continue({
      headers: { ...route.request().headers(), 'x-now': '2026-01-01T12:00:00.000Z' },
    });
  });

  await page.goto('/');
  const shell = page.getByTestId('app-shell-skeleton');
  try {
    await expect(shell).toBeVisible();
    await expect(shell.getByRole('button', { name: 'Open navigation' })).toBeVisible();
    await expect(shell.getByRole('link', { name: 'Open Academy home' })).toBeVisible();
    mkdirSync(testInfo.outputDir, { recursive: true });
    await screenshot(page, {
      path: testInfo.outputPath('root-pending-mobile-390x844.png'),
      animations: 'disabled',
    });

    await shell.getByRole('button', { name: 'Open navigation' }).click();
    const navigation = page.getByRole('navigation', { name: 'Main navigation' });
    await expect(navigation).toBeVisible();
    await expect(navigation.getByRole('link', { name: 'Learn', exact: true })).toBeVisible();
    await expect(navigation.getByTestId('reviews-due-skeleton')).toBeVisible();
    await screenshot(page, {
      path: testInfo.outputPath('root-pending-mobile-navigation-390x844.png'),
      animations: 'disabled',
    });
  } finally {
    releaseAuth();
  }
  await expect(page.getByRole('heading', { name: 'Next up', exact: true })).toBeVisible();
});

test('mobile sidebar closes after navigating to Reviews', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open navigation' }).click();
  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(navigation).toBeVisible();
  expect((await navigation.boundingBox())?.width).toBeCloseTo(288, 1);
  await expect(
    navigation
      .locator('[data-sidebar="header"]')
      .getByRole('button', { name: /Collapse navigation|Expand navigation/ }),
  ).toHaveCount(0);
  await expect(navigation.locator('[data-active="true"]')).toHaveCount(0);
  await expect(navigation.getByRole('link', { name: 'Open Academy home' })).not.toHaveAttribute(
    'data-sidebar',
    'menu-button',
  );
  const navigationWidth = await navigation.evaluate((element) => ({
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth,
  }));
  expect(navigationWidth.scrollWidth).toBeLessThanOrEqual(navigationWidth.clientWidth);
  await screenshot(page, {
    path: 'test-results/sidebar-mobile-open.png',
    animations: 'disabled',
  });
  await navigation.getByRole('link', { name: 'Reviews', exact: true }).click();
  await expect(page).toHaveURL(/\/reviews$/);
  await expect(page.getByRole('heading', { name: 'Reviews' })).toBeVisible();
  await expect(navigation).toBeHidden();
  await screenshot(page, {
    path: 'test-results/sidebar-mobile-closed.png',
    animations: 'disabled',
  });
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open navigation' }).click();
  const narrowNavigation = page.getByRole('navigation', { name: 'Main navigation' });
  const narrowWidth = await narrowNavigation.evaluate((element) => ({
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth,
  }));
  expect(narrowWidth.scrollWidth).toBeLessThanOrEqual(narrowWidth.clientWidth);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('mobile navigation opens and closes instantly by keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Open navigation' });
  await trigger.press('Enter');

  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(navigation).toBeVisible();
  await expect(navigation).toHaveCSS('transition-duration', '0s, 0s');
  await page.keyboard.press('Escape');
  await expect(navigation).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test('a closing mobile sheet reverses from its current position when reopened', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Open navigation' });
  const bounds = await trigger.boundingBox();
  if (!bounds) throw new Error('Navigation trigger is unavailable');
  await trigger.click();

  const sheet = page.locator('[data-slot="sidebar"][data-mobile="true"]');
  await expect(sheet).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
  const node = await sheet.elementHandle();
  const session = await page.context().newCDPSession(page);
  await session.send('Animation.enable');
  await session.send('Animation.setPlaybackRate', { playbackRate: 0.25 });
  await page.mouse.click(360, 120);
  await expect(sheet).toHaveAttribute('data-state', 'closed');
  await expect
    .poll(() => sheet.evaluate((element) => element.getBoundingClientRect().left))
    .toBeLessThan(-1);
  const x = bounds.x + bounds.width / 2;
  const y = bounds.y + bounds.height / 2;
  await expect
    .poll(() =>
      page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('button')?.ariaLabel, {
        x,
        y,
      }),
    )
    .toBe('Open navigation');
  await page.mouse.click(x, y);
  await expect(sheet).toHaveAttribute('data-state', 'open');
  expect(await node.evaluate((element) => element.isConnected)).toBe(true);
  await expect(sheet).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
  await session.detach();
});

test('collapsed navigation delays the first tooltip and opens the next one immediately', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  await navigation.getByRole('button', { name: 'Collapse navigation' }).click();
  const home = navigation.getByRole('link', { name: 'Learn', exact: true });
  await home.hover();
  await expect(home).toHaveAttribute('data-state', 'closed');
  await expect(home).toHaveAttribute('data-state', 'delayed-open');

  const courses = navigation.getByRole('link', { name: 'Library', exact: true });
  await courses.hover();
  await expect(courses).toHaveAttribute('data-state', 'instant-open');
});

test.describe('mobile touch navigation', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('a swipe that reverses stays open and a dismissal returns focus', async ({ page }) => {
    await page.goto('/');
    const trigger = page.getByRole('button', { name: 'Open navigation' });
    await trigger.tap();
    const navigation = page.getByRole('navigation', { name: 'Main navigation' });
    await expect(navigation).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');

    const session = await page.context().newCDPSession(page);
    const drag = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: x === undefined ? [] : [{ x, y: 140 }],
      });
    await drag('touchStart', 220);
    await drag('touchMove', 180);
    await expect(navigation).toHaveAttribute('data-dragging', '');
    await drag('touchMove', 215);
    await drag('touchEnd');
    await expect(navigation).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');

    await drag('touchStart', 220);
    await drag('touchMove', 100);
    await drag('touchEnd');
    await expect(navigation).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await session.detach();
  });
});

test('reduced motion keeps the mobile navigation fade without moving the sheet', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open navigation' }).click();

  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(navigation).toHaveCSS('transform', 'none');
  await expect(navigation).toHaveCSS('transition-property', 'opacity');
  await expect(navigation).toHaveCSS('transition-duration', '0.09s, 0.09s');
});

test('My courses filters enrollment and restores its URL on reload and Back', async ({ page }) => {
  await page.goto('/courses');
  const main = page.getByRole('main');
  await page.reload();
  await expect(main.getByRole('heading', { name: 'Library' })).toBeVisible();
  await expect(main.getByRole('link', { name: /Fixture third course/ })).toHaveCount(0);
  await main.getByRole('link', { name: /Fixture switching course/ }).click();
  await expect(page).toHaveURL('/courses/fixture-switching-course');
  await page.goBack();
  await expect(page).toHaveURL('/courses');
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Browse courses', exact: true })
    .click();
  await expect(page).toHaveURL('/courses/browse');
  await expect(main.getByRole('link', { name: /Fixture third course/ })).toBeVisible();
});

test('course catalogue links every course and legacy course URLs redirect', async ({ page }) => {
  await page.goto('/courses/browse');
  const catalogue = page.getByRole('main');
  await expect(catalogue.getByRole('link', { name: /Fixture course/ })).toBeVisible();
  await expect(catalogue.getByRole('link', { name: /Fixture switching course/ })).toBeVisible();
  await expect(catalogue.getByRole('link', { name: /Fixture third course/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Fixture subject' })).toHaveCount(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.goto('/course');
  await expect(page).toHaveURL('/courses');
  await page.goto('/course?course=fixture-switching-course');
  await expect(page).toHaveURL('/courses/fixture-switching-course');
});

test('modified course-row clicks open the course in a new tab without changing enrollment', async ({
  page,
  context,
}) => {
  let switchRequests = 0;
  await page.route('**/api/course/active', async (route) => {
    switchRequests += 1;
    await route.continue();
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/courses?view=mine');
  const currentUrl = page.url();
  const newPagePromise = context.waitForEvent('page');
  await page.getByRole('link', { name: /Fixture switching course/ }).click({
    modifiers: ['ControlOrMeta'],
  });
  const newPage = await newPagePromise;
  await expect(newPage).toHaveURL('/courses/fixture-switching-course');
  expect(page.url()).toBe(currentUrl);
  expect(switchRequests).toBe(0);
  await newPage.close();
});

test('Learn schedules the earlier course before another course in the same subject', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByText('Vectors', { exact: true }).first()).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Switching topic', exact: true }),
  ).not.toBeVisible();
  const main = page.getByRole('main');
  await expect(main.getByRole('link', { name: 'Fixture course', exact: true })).toHaveAttribute(
    'href',
    '/courses/fixture-course',
  );
  await expect(
    main.getByRole('link', { name: 'Fixture switching course', exact: true }),
  ).toHaveAttribute('href', '/courses/fixture-switching-course');
});

test('adding a course from the beginning adds it to My courses', async ({ page }) => {
  await db
    .delete(courseEnrollments)
    .where(
      and(
        eq(courseEnrollments.userId, userId),
        eq(courseEnrollments.courseId, 'fixture-switching-course'),
      ),
    );
  await page.goto('/courses/fixture-switching-course');
  await expect(page.getByRole('button', { name: 'Enroll again' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Take the placement check' })).toBeVisible();
  await page.getByRole('button', { name: 'Start from the beginning' }).click();
  await expect(page.getByRole('button', { name: 'Unenroll' })).toBeVisible();
  await page.goto('/courses?view=mine');
  await expect(
    page.getByRole('main').getByRole('link', { name: /Fixture switching course/ }),
  ).toBeVisible();
});

test('unenrolling confirms the change, keeps due reviews and supports Undo', async ({ page }) => {
  await db.insert(reviewCards).values({
    userId,
    conceptId: 'switching-topic',
    dimension: 'conceptual',
    fsrs: newReviewCard(new Date('2026-01-01T12:00:00.000Z')),
    dueAt: new Date('2026-01-01T00:00:00.000Z'),
    reps: 0,
    lapses: 0,
  });
  await page.goto('/courses/fixture-switching-course');
  const unenroll = page.getByRole('main').getByRole('button', { name: 'Unenroll' });
  const dialog = page.getByRole('dialog', { name: 'Unenroll from this course?' });
  await unenroll.click();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(unenroll).toBeEnabled();
  await unenroll.click();
  await dialog.getByRole('button', { name: 'Unenroll' }).click();
  await expect(page.getByRole('button', { name: 'Enroll again' })).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: 'Unenroll' })).toBeVisible();
  await unenroll.click();
  await dialog.getByRole('button', { name: 'Unenroll' }).click();
  await expect(page.getByRole('button', { name: 'Enroll again' })).toBeVisible();
  await page.goto('/courses?view=mine');
  await expect(page.getByRole('heading', { name: 'Fixture course', exact: true })).toBeVisible();
  await expect(
    page.getByRole('main').getByRole('link', { name: /Fixture switching course/ }),
  ).toHaveCount(0);
  await page.goto('/reviews');
  await expect(page.getByText('Switching topic', { exact: true })).toBeVisible();
});

test('captures multi-course desktop and mobile screenshots', async ({ page }) => {
  const screenshots = 'test-results/screenshots/study-set';
  mkdirSync(screenshots, { recursive: true });
  await page.route('**/api/courses', async (route) => {
    const response = await route.fetch();
    const catalog = (await response.json()) as {
      subjects: Array<{ courses: Array<{ id: string; title: string }> }>;
    };
    const longTitleCourse = catalog.subjects
      .flatMap((subject) => subject.courses)
      .find((course) => course.id === 'fixture-switching-course');
    if (!longTitleCourse) throw new Error('Missing fixture switching course in catalogue');
    longTitleCourse.title = 'Mathematics for Machine Learning';
    await route.fulfill({ response, json: catalog });
  });
  for (const viewport of [
    { width: 1440, height: 900, suffix: 'desktop' },
    { width: 390, height: 844, suffix: 'mobile' },
  ]) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Next up', exact: true })).toBeVisible();
    await screenshot(page, {
      path: `${screenshots}/home-two-courses-${viewport.suffix}.png`,
      animations: 'disabled',
    });

    await page.goto('/courses/browse');
    await expect(page.getByRole('heading', { name: 'Fixture course', exact: true })).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Mathematics for Machine Learning', exact: true }),
    ).toBeVisible();
    await screenshot(page, {
      path: `${screenshots}/catalogue-${viewport.suffix}.png`,
      animations: 'disabled',
    });
    await page.goto('/courses/fixture-course');
    await expect(page.getByRole('heading', { name: 'Fixture course', exact: true })).toBeVisible();
    await screenshot(page, {
      path: `${screenshots}/active-detail-${viewport.suffix}.png`,
      animations: 'disabled',
    });
    await page.goto('/courses/fixture-third-course');
    await expect(
      page.getByRole('heading', { name: 'Fixture third course', exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Enroll again' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Take the placement check' })).toBeVisible();
    await screenshot(page, {
      path: `${screenshots}/not-started-detail-${viewport.suffix}.png`,
      animations: 'disabled',
    });
    await db.insert(courseEnrollments).values({
      userId,
      courseId: 'fixture-third-course',
      status: 'active',
      startMethod: 'beginning',
    });
    await page.goto('/courses?view=mine');
    await expect(
      page.getByRole('main').getByRole('link', { name: /Fixture third course/ }),
    ).toBeVisible();
    await screenshot(page, {
      path: `${screenshots}/my-three-courses-${viewport.suffix}.png`,
      animations: 'disabled',
    });
    await db
      .delete(courseEnrollments)
      .where(
        and(
          eq(courseEnrollments.userId, userId),
          eq(courseEnrollments.courseId, 'fixture-third-course'),
        ),
      );
  }
});

test('placement starts for the course selected in the course URL', async ({ page }) => {
  await db
    .delete(courseEnrollments)
    .where(
      and(
        eq(courseEnrollments.userId, userId),
        eq(courseEnrollments.courseId, 'fixture-switching-course'),
      ),
    );
  await page.goto('/courses/fixture-switching-course');
  await expect(page.getByRole('heading', { name: 'Start Fixture switching course' })).toBeVisible();

  const placementStart = page.waitForRequest(
    (request) => request.url().endsWith('/api/placement') && request.method() === 'POST',
  );
  await page.getByRole('link', { name: 'Take the placement check' }).click();
  const request = await placementStart;
  expect(JSON.parse(request.postData() ?? '{}')).toEqual({
    courseId: 'fixture-switching-course',
  });
  await expect(page.getByRole('heading', { name: /Placement check ·/ })).toBeVisible();
});

test('Reviews badge and Start reviews work from the sidebar', async ({ page }) => {
  await db.insert(reviewCards).values({
    userId,
    conceptId: 'supervised-learning',
    dimension: 'conceptual',
    fsrs: newReviewCard(new Date('2026-01-01T12:00:00.000Z')),
    dueAt: new Date('2026-01-01T00:00:00.000Z'),
    reps: 0,
    lapses: 0,
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.getByTestId('reviews-due-count')).toHaveText('1');
  await page.getByRole('link', { name: 'Reviews', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Start reviews' })).toBeVisible();
  await screenshot(page, {
    path: 'test-results/sidebar-reviews-badge.png',
    animations: 'disabled',
  });
  await page.getByRole('button', { name: 'Start reviews' }).click();
  await expect(page).toHaveURL(/\/session\//);
});

test('Reviews badge clears when a review is completed in an active session', async ({ page }) => {
  await db.insert(reviewCards).values({
    userId,
    conceptId: 'supervised-learning',
    dimension: 'math',
    fsrs: newReviewCard(new Date('2026-01-01T12:00:00.000Z')),
    dueAt: new Date('2026-01-01T00:00:00.000Z'),
    reps: 0,
    lapses: 0,
  });
  const [session] = await db
    .insert(studySessions)
    .values({
      userId,
      kind: 'weekday',
      plannedMinutes: 10,
      startedAt: new Date('2026-01-01T12:00:00.000Z'),
      status: 'active',
    })
    .returning();
  if (!session) throw new Error('Could not create active review session');
  await db.insert(sessionActivities).values({
    sessionId: session.id,
    idx: 0,
    kind: 'review',
    conceptId: 'supervised-learning',
    exerciseIds: ['supervised-learning-fixture-review'],
    plannedMinutes: 5,
    status: 'in_progress',
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.getByTestId('reviews-due-count')).toHaveText('1');
  await page.getByRole('link', { name: 'Reviews', exact: true }).click();
  const continueReviews = page.getByRole('link', { name: 'Continue reviews' });
  await expect(continueReviews).toHaveAttribute('href', `/session/${session.id}`);
  await continueReviews.click();
  await expect(page.getByTestId('session-exercise')).toBeVisible();
  await page.getByLabel('Your answer').fill('4');
  await page.getByRole('button', { name: 'Submit answer' }).click();
  await expect(page.getByTestId('reviews-due-count')).toHaveCount(0);
});

test('tutor opens without moving the app navigation', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/lessons/supervised-learning');
  await expect(page.getByRole('heading', { name: 'Supervised learning' })).toBeVisible();
  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  const before = await navigation.boundingBox();
  await openTutorWithShortcut(page);
  await expect(page.getByRole('complementary', { name: 'Tutor' })).toBeVisible();
  await screenshot(page, {
    path: 'test-results/sidebar-tutor-open.png',
    animations: 'disabled',
  });
  const after = await navigation.boundingBox();
  expect(after?.x).toBe(before?.x);
  expect(after?.width).toBe(before?.width);
});

test('All groups by subject and My courses sorts by latest study', async ({ page }) => {
  await page.route('**/api/courses', (route) =>
    route.fulfill({
      json: {
        subjects: [
          {
            id: 'mathematics',
            title: 'Mathematics',
            courses: [
              {
                id: 'maths-for-ml',
                title: 'Mathematics for Machine Learning',
                description: 'Mathematics course',
                topicsDone: 2,
                topicsTotal: 12,
                lastStudiedAt: 100,
                status: 'active',
                startNeeded: false,
              },
            ],
          },
          {
            id: 'ai',
            title: 'AI',
            courses: [
              {
                id: 'ml-foundations',
                title: 'ML Foundations',
                description: 'AI course',
                topicsDone: 3,
                topicsTotal: 18,
                lastStudiedAt: 200,
                status: 'active',
                startNeeded: false,
              },
            ],
          },
        ],
      },
    }),
  );

  await page.goto('/courses/browse');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { level: 2 })).toHaveText(['Mathematics', 'AI']);
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Library', exact: true })
    .click();
  await expect(main.getByRole('heading', { level: 3 })).toHaveText([
    'ML Foundations',
    'Mathematics for Machine Learning',
  ]);
});
