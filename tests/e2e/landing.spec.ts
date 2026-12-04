import { mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { e2ePassword } from './auth-config.js';

test.use({ storageState: { cookies: [], origins: [] } });

const aiHeading = 'Learn AI from the ground up.';
const screenshotDir = 'test-results/screenshots/screenshots/landing';
mkdirSync(screenshotDir, { recursive: true });

test.beforeEach(async ({ page }) => {
  await page.route('https://api.github.com/repos/Jonathanvwersch/open-academy', async (route) => {
    await route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      json: { stargazers_count: 1234 },
    });
  });
});

test('signed-out visitors can find AI Academy from the Open Academy homepage', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');

  await expect(page).toHaveURL('/');
  await expect(page.getByRole('heading', { name: 'Open Academy', level: 1 })).toBeVisible();
  await expect(page.getByRole('main').getByRole('paragraph')).toHaveText(
    'A free, open-source engine for building interactive courses on any subject. Our first course is AI Academy, a free six-course curriculum in artificial intelligence.',
  );
  await expect(
    page.getByRole('banner').getByRole('link', { name: 'Star on GitHub, 1,234 stars' }),
  ).toHaveAttribute('href', 'https://github.com/Jonathanvwersch/open-academy');
  await expect(page.getByRole('link', { name: 'Build your own course' })).toHaveAttribute(
    'href',
    'https://github.com/Jonathanvwersch/open-academy/blob/main/docs/first-course.md',
  );
  await page.screenshot({ path: `${screenshotDir}/open-academy-desktop.png`, fullPage: true });
  await page.getByRole('link', { name: 'Explore AI Academy' }).click();
  await expect(page).toHaveURL('/ai');
  await expect(page).toHaveTitle('AI Academy · Open Academy');
  await expect(page.getByRole('heading', { name: aiHeading, level: 1 })).toBeVisible();
  await expect(page.locator('[data-slot="sidebar-wrapper"]')).toHaveCount(0);
  await expect(page.locator('[data-sidebar="sidebar"]')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Settings' })).toHaveCount(0);
  await expect(
    page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Courses' }),
  ).toHaveAttribute('href', '/catalog');
  await expect(
    page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'How learning works' }),
  ).toHaveAttribute('href', '/how-it-works');

  const signInLinks = page.getByRole('link', { name: 'Sign in', exact: true });
  await expect(signInLinks).toHaveCount(2);
  for (let index = 0; index < 2; index += 1) {
    await expect(signInLinks.nth(index)).toHaveAttribute('href', '/login');
  }
  await page.screenshot({
    path: `${screenshotDir}/landing-desktop.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 800, height: 1000 });
  await page.goto('/ai');
  await expect(page.getByRole('heading', { name: aiHeading, level: 1 })).toBeVisible();
  await page.screenshot({
    path: `${screenshotDir}/landing-tablet.png`,
    fullPage: true,
  });
});

test('signed-out visitors can navigate to the public courses and how it works pages', async ({
  page,
}) => {
  await page.route('https://api.github.com/repos/Jonathanvwersch/open-academy', async (route) => {
    await route.fulfill({ status: 403, headers: { 'access-control-allow-origin': '*' } });
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');

  const mainNav = page.getByRole('navigation', { name: 'Main' });
  await expect(
    page.getByRole('banner').getByRole('link', { name: 'Star on GitHub', exact: true }),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const coursesLink = mainNav.getByRole('link', { name: 'Courses', exact: true });
  const homePosition = await coursesLink.boundingBox();
  expect(homePosition).not.toBeNull();
  await coursesLink.click();
  await expect(page).toHaveURL('/catalog');
  await expect(page.getByRole('heading', { name: 'Courses', level: 1 })).toBeVisible();
  await expect(page.getByText('More courses coming soon.')).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'AI Academy', exact: true }),
  ).toHaveAccessibleDescription(aiHeading);
  expect(await coursesLink.boundingBox()).toEqual(homePosition);
  await expect(page).toHaveTitle('Courses · Open Academy');
  await expect(page.locator('[data-sidebar="sidebar"]')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Settings' })).toHaveCount(0);
  await expect(mainNav.getByRole('link', { name: 'Courses' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await page.screenshot({ path: `${screenshotDir}/catalog-desktop.png` });
  await page.getByRole('link', { name: 'AI Academy', exact: true }).click();
  await expect(page).toHaveURL('/ai');
  await expect(coursesLink).toHaveAttribute('aria-current', 'location');
  expect(await coursesLink.boundingBox()).toEqual(homePosition);

  await mainNav.getByRole('link', { name: 'How learning works' }).click();
  await expect(page).toHaveURL('/how-it-works');
  await expect(page.getByRole('heading', { name: 'How learning works' })).toBeVisible();
  await expect(page).toHaveTitle('How learning works · Open Academy');
  expect(await coursesLink.boundingBox()).toEqual(homePosition);
  await expect(page.locator('[data-sidebar="sidebar"]')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Settings' })).toHaveCount(0);
  await expect(mainNav.getByRole('link', { name: 'How learning works' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await page.getByRole('link', { name: 'Review earlier topics with spaced repetition.' }).click();
  await expect(page.getByRole('heading', { name: 'Spaced repetition' })).toBeInViewport();
  await page.getByRole('link', { name: 'Browse courses' }).click();
  await expect(page).toHaveURL('/catalog');

  await page.goto('/courses/');
  await expect(page.getByRole('heading', { name: 'Courses', level: 1 })).toBeVisible();
  await page.goto('/how-it-works/');
  await expect(page.getByRole('heading', { name: 'How learning works' })).toBeVisible();
});

test('signed-out visitors are redirected from course detail pages', async ({ page }) => {
  await page.goto('/courses/maths-for-ml');
  await expect(page).toHaveURL(/\/login\?redirect=%2Fcourses%2Fmaths-for-ml$/);
});

test('passwordless visitors can start learning from AI Academy', async ({ page }) => {
  await page.route('**/api/auth/me', async (route) => {
    await route.fulfill({
      json: { authenticated: false, authRequired: false, demo: null },
    });
  });
  await page.goto('/ai');
  await expect(page.getByRole('heading', { name: aiHeading })).toBeVisible();

  const startLearningLinks = page.getByRole('link', { name: 'Start learning', exact: true });
  await expect(startLearningLinks).toHaveCount(2);
  for (let index = 0; index < 2; index += 1) {
    await expect(startLearningLinks.nth(index)).toHaveAttribute('href', '/');
  }
});

test('the public demo link opens Learn without starting a session', async ({ page }) => {
  const login = await page.request.post('/api/auth/login', { data: { password: e2ePassword } });
  expect(login.ok()).toBe(true);
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ json: { authenticated: false, authRequired: false, demo: { ttlHours: 24 } } }),
  );
  let sessionsCreated = 0;
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/sessions' && request.method() === 'POST')
      sessionsCreated++;
  });
  await page.goto('/ai');
  const hero = page.getByRole('region', { name: aiHeading });
  const start = hero.getByRole('link', { name: 'Open demo' });
  await expect(start).toHaveAttribute('href', '/ai/demo');
  await expect(hero.getByText('No account needed.')).toHaveCount(0);
  await expect(hero.getByRole('link', { name: 'Sign in' })).toHaveCount(0);
  await start.click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('heading', { name: 'Learn', level: 1 })).toBeVisible();
  const sidebar = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(sidebar.getByRole('link', { name: 'Learn', exact: true })).toBeVisible();
  await expect(sidebar.getByText('My courses', { exact: true })).toHaveCount(0);
  await expect(sidebar.getByText('How it works', { exact: true })).toHaveCount(0);
  expect(sessionsCreated).toBe(0);
});

test('a direct demo link on a private install returns to the course overview', async ({ page }) => {
  await page.goto('/ai/demo');
  await expect(page).toHaveURL('/ai');
  await expect(page.getByRole('heading', { name: aiHeading })).toBeVisible();
});

test('signed-in visitors can open AI Academy and keep the app catalogue', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Password').fill(e2ePassword);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL('/');

  await page.goto('/courses');
  await expect(page.locator('[data-sidebar="sidebar"]').first()).toBeVisible();
  await expect(page.locator('[data-page-frame] a[href^="/courses/"]').first()).toBeVisible();

  await page.goto('/ai');
  await expect(page.getByRole('heading', { name: aiHeading, level: 1 })).toBeVisible();
  await expect(page.locator('[data-sidebar="sidebar"]')).toHaveCount(0);
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Courses' })
    .click();
  await expect(page).toHaveURL('/catalog');
  await expect(page.locator('[data-sidebar="sidebar"]')).toHaveCount(0);
  await page.getByRole('link', { name: 'AI Academy', exact: true }).click();
  await page.getByRole('link', { name: 'View the syllabus' }).click();
  await expect(page).toHaveURL('/ai/courses');
  await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText(
    'Machine Learning Foundations',
  );
  await expect(
    page.getByRole('heading', { name: 'Mathematics for Machine Learning' }),
  ).toBeVisible();
  await expect(page.locator('[data-sidebar="sidebar"]')).toHaveCount(0);
  await page.getByRole('link', { name: 'AI Academy overview' }).click();
  await expect(page).toHaveURL('/ai');
});

test('the mobile landing page fits and keeps its sign-in action in view', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/ai');

  await expect(page.getByRole('heading', { name: aiHeading, level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible();

  const heroSignIn = page
    .getByRole('main')
    .getByRole('link', { name: 'Sign in', exact: true })
    .first();
  await expect(heroSignIn).toBeInViewport();
  const bounds = await heroSignIn.boundingBox();
  expect(bounds).not.toBeNull();
  if (!bounds) throw new Error('Expected the hero sign-in link to have a bounding box');
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(844);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

  await page.screenshot({
    path: `${screenshotDir}/landing-mobile.png`,
    fullPage: true,
  });

  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/ai');
  await expect(page.getByRole('heading', { name: aiHeading, level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('public pages fit mobile viewports and expose their links through the menu', async ({
  page,
}) => {
  for (const width of [390, 320]) {
    const height = width === 320 ? 640 : 844;
    const pages = {
      '/': 'Open Academy',
      '/ai': aiHeading,
      '/catalog': 'Courses',
      '/ai/courses': 'AI Academy syllabus',
      '/how-it-works': 'How learning works',
    };
    for (const [path, heading] of Object.entries(pages)) {
      await page.setViewportSize({ width, height });
      await page.goto(path);
      await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
      if (path === '/' && width === 390) {
        await expect(page.getByRole('link', { name: 'Explore AI Academy' })).toBeInViewport();
        await page.screenshot({ path: `${screenshotDir}/open-academy-mobile.png`, fullPage: true });
      }
      if (path === '/catalog' && width === 390) {
        await expect(page.getByRole('link', { name: 'AI Academy', exact: true })).toBeInViewport();
        await page.screenshot({ path: `${screenshotDir}/catalog-mobile.png` });
      }
      const mainNav = page.getByRole('navigation', { name: 'Main' });
      const menuButton = page.getByRole('button', { name: 'Open menu' });
      await expect(mainNav).toBeHidden();
      await menuButton.click();
      const menu = page.getByRole('dialog', { name: 'Open Academy menu' });
      const closeButton = menu.getByRole('button', { name: 'Close menu' });
      await expect(closeButton).toBeFocused();
      expect(await menu.boundingBox()).toEqual({ x: 0, y: 0, width, height });
      await expect(mainNav.getByRole('link', { name: 'Courses' })).toBeVisible();
      await expect(mainNav.getByRole('link', { name: 'How learning works' })).toBeVisible();
      await expect(
        mainNav.getByRole('link', { name: 'Star on GitHub, 1,234 stars' }),
      ).toBeVisible();
      await expect(mainNav.getByRole('link', { name: 'Sign in' })).toHaveCount(0);
      if (path === '/ai' && width === 390) {
        await page.screenshot({ path: `${screenshotDir}/full-screen-menu.png` });
        await closeButton.click();
        await expect(menu).toBeHidden();
        await menuButton.click();
      }
      await mainNav.getByRole('link', { name: 'Courses' }).focus();
      await page.keyboard.press('Escape');
      await expect(menu).toBeHidden();
      await expect(mainNav).toBeHidden();
      await expect(menuButton).toBeFocused();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
  }
});

test('selecting a mobile menu link navigates and closes the menu', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/ai');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Courses' })
    .click();
  await expect(page).toHaveURL('/catalog');
  await expect(page.getByRole('button', { name: 'Open menu' })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
});

test('signing in from the landing page opens Learn', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/ai');
  await page.getByRole('main').getByRole('link', { name: 'Sign in', exact: true }).first().click();

  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel('Password').fill(e2ePassword);
  await page.getByRole('button', { name: 'Log in' }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: 'Learn', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Settings' }).first()).toBeVisible();
});
