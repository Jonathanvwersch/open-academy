import { expect, type Locator, type Page, test } from '@playwright/test';
import { env } from '../../apps/api/src/config.js';
import { createDb } from '../../apps/api/src/db/client.js';
import { users } from '../../apps/api/src/db/schema.js';
import { enrollInDefaultCourse } from './course-start.js';

const db = createDb(env.TEST_DATABASE_URL);

test.beforeEach(async () => {
  await db.delete(users);
  const [learner] = await db
    .insert(users)
    .values({ displayName: 'Responsive spacing learner', timezone: 'UTC', startDate: '2026-01-01' })
    .returning();
  if (!learner) throw new Error('Could not create the responsive spacing learner');
  await enrollInDefaultCourse(db, learner.id);
});

test.afterAll(async () => {
  await db.$client.end();
});

async function openWithTutor(page: Page, path: string, width = 1024, tutorWidth = 448) {
  await page.setViewportSize({ width, height: 900 });
  await page.addInitScript((width) => {
    localStorage.setItem('academy.tutor.open', 'true');
    localStorage.setItem('academy.tutor.width', String(width));
  }, tutorWidth);
  await page.goto(path);
  await expect(page.getByRole('complementary', { name: 'Tutor' })).toBeVisible();
}

async function bounds(locator: Locator) {
  const rectangle = await locator.boundingBox();
  if (!rectangle) throw new Error('Expected a visible element for the spacing check');
  return rectangle;
}

test('course actions stay within the content width', async ({ page }) => {
  await openWithTutor(page, '/courses/fixture-third-course', 1440, 648);
  const actions = page.locator('#course-start-actions');
  const first = await bounds(actions.getByRole('link', { name: 'Take the placement check' }));
  const second = await bounds(actions.getByRole('button', { name: 'Start from the beginning' }));
  const frame = await bounds(actions);
  const gap = Math.max(second.y - first.y - first.height, second.x - first.x - first.width);
  expect(gap).toBeGreaterThanOrEqual(12);
  for (const action of [first, second]) {
    expect(action.x - frame.x).toBeGreaterThanOrEqual(0);
    expect(frame.x + frame.width - action.x - action.width).toBeGreaterThanOrEqual(0);
  }
});

test('study-goal fields keep two usable columns inside a narrow card', async ({ page }) => {
  await openWithTutor(page, '/settings');
  const monday = await bounds(page.getByRole('spinbutton', { name: 'Monday study goal' }));
  const tuesday = await bounds(page.getByRole('spinbutton', { name: 'Tuesday study goal' }));
  const wednesday = await bounds(page.getByRole('spinbutton', { name: 'Wednesday study goal' }));
  const thursday = await bounds(page.getByRole('spinbutton', { name: 'Thursday study goal' }));
  const card = await bounds(
    page.locator('[data-slot="card"]').filter({ hasText: 'Weekly study goal' }),
  );
  expect(monday.width).toBeGreaterThanOrEqual(100);
  expect(tuesday.y).toBe(monday.y);
  expect(wednesday.y).toBeGreaterThan(monday.y);
  expect(wednesday.x).toBe(monday.x);
  expect(thursday.x).toBe(tuesday.x);
  expect(card.x + card.width - thursday.x - thursday.width).toBeGreaterThanOrEqual(0);
});

test('the streak and summary share gutters and the days fit beneath the streak text', async ({
  page,
}) => {
  await openWithTutor(page, '/progress');
  const streak = page.getByTestId('streak-card');
  const streakContent = streak.locator('[data-slot="card-content"]');
  const summaryHeader = page
    .locator('[data-slot="card-header"]')
    .filter({ has: page.getByRole('heading', { name: 'Summary' }) });
  const leftPadding = (locator: Locator) =>
    locator.evaluate((element) => Number.parseFloat(getComputedStyle(element).paddingLeft));
  expect(await leftPadding(streakContent)).toBe(await leftPadding(summaryHeader));

  const text = await bounds(streak.getByText('Earn your first XP today to start a streak.'));
  const days = await bounds(streak.getByRole('list', { name: /streak activity/i }));
  const frame = await bounds(streak);
  expect(days.y).toBeGreaterThanOrEqual(text.y + text.height + 12);
  expect(days.x).toBeCloseTo(frame.x + 24);
  expect(days.x + days.width).toBeLessThanOrEqual(frame.x + frame.width - 23);
});

test('the course catalogue stacks cards when the main pane narrows', async ({ page }) => {
  await openWithTutor(page, '/courses/browse');
  const cards = page.locator('[data-page-frame] [data-slot="card"]');
  await expect(cards).toHaveCount(3);
  const first = await bounds(cards.nth(0));
  const second = await bounds(cards.nth(1));
  expect(second.x).toBe(first.x);
  expect(second.width).toBe(first.width);
  expect(second.y).toBeGreaterThanOrEqual(first.y + first.height + 16);
});

test('the paper toolbar and guide stay usable in a narrow pane', async ({ page }) => {
  await openWithTutor(page, '/papers/fixture-paper-one');
  const frame = await bounds(page.locator('[data-page-frame]'));
  const title = await bounds(page.getByRole('heading', { name: 'Fixture Paper One' }));
  const guide = page.getByRole('button', { name: 'Guide', exact: true });
  const guideButton = await bounds(guide);
  expect(title.width).toBeGreaterThanOrEqual(100);
  expect(guideButton.x + guideButton.width).toBeLessThanOrEqual(frame.x + frame.width - 15);
  const pdf = page.getByRole('region', { name: 'PDF reader' });
  await expect(pdf).toBeVisible();
  expect((await bounds(pdf)).width).toBeGreaterThanOrEqual(250);
  await guide.click();
  await expect(page.getByRole('heading', { name: 'How to read any paper' })).toBeVisible();
  await expect(pdf).toBeHidden();
});

test('Up next uses the same page gutters as Settings on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const padding = () =>
    page.locator('[data-page-frame]').evaluate((element) => {
      const { paddingLeft, paddingTop } = getComputedStyle(element);
      return { paddingLeft, paddingTop };
    });
  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'Weekly study goal' })).toBeVisible();
  const settings = await padding();
  await page.goto('/map');
  await expect(
    page.getByText('Your next topics across active courses', { exact: false }),
  ).toBeVisible();
  expect(await padding()).toEqual(settings);
});
