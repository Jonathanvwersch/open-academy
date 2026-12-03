import type { CourseCatalogPayload } from '@open-academy/engine/api';
import { expect, test } from '@playwright/test';
import { env } from '../../apps/api/src/config.js';
import { createDb } from '../../apps/api/src/db/client.js';
import { users } from '../../apps/api/src/db/schema.js';
import { enrollInDefaultCourse } from './course-start.js';

const db = createDb(env.TEST_DATABASE_URL);

test.beforeEach(async () => {
  await db.delete(users);
  const [learner] = await db
    .insert(users)
    .values({ displayName: 'Design review learner', timezone: 'UTC', startDate: '2026-01-01' })
    .returning();
  if (!learner) throw new Error('Could not create the design review learner');
  await enrollInDefaultCourse(db, learner.id);
});

test.afterAll(async () => {
  await db.$client.end();
});

test('keyboard navigation can bypass the sidebar and focus the page content', async ({ page }) => {
  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'Weekly study goal' })).toBeVisible();
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to main content' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-page-frame]')).toBeFocused();
});

test('the mobile navigation has an explicit close action and restores focus', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/settings');
  const trigger = page.getByRole('button', { name: 'Open navigation' });
  await trigger.press('Enter');
  const menu = page.getByRole('navigation', { name: 'Main navigation' });
  const close = menu.getByRole('button', { name: 'Close navigation' });
  await expect(close).toBeVisible();
  await expect(close).toHaveCSS('height', '32px');
  await close.press('Enter');
  await expect(menu).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test('a catalogue with one subject keeps course headings directly below the page heading', async ({
  page,
}) => {
  await page.goto('/courses');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: 'Courses', level: 1 })).toHaveCSS(
    'position',
    'absolute',
  );
  await expect(main.getByRole('heading', { name: 'Fixture course', level: 2 })).toBeVisible();
});

test('My courses opens the selected course as a nested sidebar entry', async ({ page }) => {
  await page.route('**/api/courses', async (route) => {
    const response = await route.fetch();
    const catalog: CourseCatalogPayload = await response.json();
    const course = catalog.subjects
      .flatMap((subject) => subject.courses)
      .find((course) => course.id === 'fixture-course');
    if (!course) throw new Error('Missing fixture course');
    course.lastStudiedAt = Date.UTC(2026, 0, 1);
    await route.fulfill({ response, json: catalog });
  });
  await page.goto('/courses?view=mine');
  const main = page.getByRole('main');
  await expect(main.getByText('Recently studied', { exact: true })).toHaveCount(0);
  await main.getByRole('link', { name: /Fixture course/ }).click();
  await expect(page).toHaveURL('/courses/fixture-course');

  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  const coursesLink = page.getByRole('link', { name: 'Courses', exact: true });
  const courseEntry = navigation
    .getByRole('listitem')
    .filter({ has: coursesLink })
    .getByRole('list')
    .locator('[aria-current="page"]');
  await expect(courseEntry).toHaveText('Fixture course');
  await expect(courseEntry).toBeVisible();
  await page.reload();
  await expect(courseEntry).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL('/courses?view=mine');
  await expect(courseEntry).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await main.getByRole('link', { name: /Fixture course/ }).click();
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(courseEntry).toBeVisible();
});

test('the course card visibly responds to both pointer hover and keyboard focus', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/courses');
  const link = page
    .getByRole('main')
    .getByRole('link')
    .filter({ has: page.getByRole('heading', { name: 'Fixture course', exact: true }) });
  const card = link.locator('[data-slot="card"]');
  const paint = () => card.evaluate((node) => getComputedStyle(node).backgroundColor);
  const normal = await paint();
  await link.hover();
  expect(await paint()).not.toBe(normal);
  await page.keyboard.press('Tab');
  await link.focus();
  const ring = await link.evaluate((node) => getComputedStyle(node).boxShadow);
  expect(ring).not.toBe('none');
});

test('an unknown route explains the problem and offers a way back to Learn', async ({ page }) => {
  await page.goto('/missing-design-review-page');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await main.getByRole('link', { name: 'Back to Learn' }).click();
  await expect(page.getByRole('heading', { name: 'Learn', level: 1 })).toBeAttached();
});

test('browse, reading, and settings screens expose one main landmark and one page heading', async ({
  page,
}) => {
  for (const path of [
    '/',
    '/courses',
    '/courses/fixture-course',
    '/map',
    '/reviews',
    '/progress',
    '/settings',
    '/lessons/supervised-learning',
    '/papers/fixture-paper-one',
    '/projects/linreg-numpy',
  ]) {
    await page.goto(path);
    const main = page.getByRole('main');
    await expect(main).toHaveCount(1);
    await expect(main.getByRole('heading', { level: 1 })).toHaveCount(1);
  }
});

test('the loading state retains navigation and announces that the page is busy', async ({
  page,
}) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/progress/summary', async (route) => {
    await gate;
    await route.continue();
  });
  try {
    await page.goto('/progress');
    await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
    const pending = page.getByTestId('route-skeleton');
    await expect(pending).toHaveAttribute('aria-busy', 'true');
    await expect(pending).toHaveAttribute('aria-label', 'Loading page');
  } finally {
    release();
  }
  await expect(page.getByRole('heading', { name: 'Summary' })).toBeVisible();
});

test('a failed request provides a retry that restores the original screen', async ({ page }) => {
  let fail = true;
  await page.route('**/api/progress/summary', (route) =>
    fail ? route.fulfill({ status: 503, json: { error: 'Unavailable' } }) : route.continue(),
  );
  await page.goto('/progress');
  await expect(page.getByRole('alert')).toHaveText('Progress is unavailable.');
  fail = false;
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByRole('heading', { name: 'Summary' })).toBeVisible();
});

test('an empty review queue explains when it will contain work', async ({ page }) => {
  await page.goto('/reviews');
  await expect(page.getByText('Nothing due right now.')).toBeVisible();
  await expect(page.getByText('No reviews yet. Topics you finish come back here.')).toBeVisible();
});

test('at the smallest mobile width, sign-in exposes a full-width labelled form', async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({ baseURL, viewport: { width: 320, height: 800 } });
  try {
    await page.goto('/login');
    const password = page.getByLabel('Password');
    const login = page.getByRole('button', { name: 'Log in' });
    await expect(password).toBeVisible();
    await expect(login).toBeVisible();
    const field = await password.boundingBox();
    const button = await login.boundingBox();
    expect(field?.x).toBe(button?.x);
    expect(field?.width).toBe(button?.width);
    expect(field?.height).toBeGreaterThanOrEqual(40);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  } finally {
    await page.close();
  }
});
