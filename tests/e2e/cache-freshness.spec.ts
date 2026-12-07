import { expect, test } from '@playwright/test';

test.use({ timezoneId: 'UTC' });

test('settings refresh across tabs and preserve the day being edited', async ({ page }) => {
  const initial = await page.request.put('/api/settings', {
    data: {
      dailyMinutes: {
        monday: 20,
        tuesday: 20,
        wednesday: 20,
        thursday: 20,
        friday: 20,
        saturday: 20,
        sunday: 20,
      },
    },
  });
  expect(initial.ok()).toBe(true);
  const otherTab = await page.context().newPage();
  try {
    await page.goto('/settings');
    const wednesday = page.getByLabel('Wednesday study goal');
    const thursday = page.getByLabel('Thursday study goal');
    await expect(wednesday).toHaveValue('20');
    await thursday.fill('40');

    await otherTab.goto('/settings');
    await otherTab.getByLabel('Wednesday study goal').fill('55');
    await otherTab.getByRole('button', { name: 'Save goal' }).click();
    await expect(otherTab.getByRole('status')).toHaveText('Saved');

    await page.bringToFront();
    await expect(wednesday).toHaveValue('55');
    await expect(thursday).toHaveValue('40');
    await page.getByRole('button', { name: 'Save goal' }).click();
    await expect(page.getByRole('status')).toHaveText('Saved');

    await otherTab.bringToFront();
    await expect(otherTab.getByLabel('Wednesday study goal')).toHaveValue('55');
    await expect(otherTab.getByLabel('Thursday study goal')).toHaveValue('40');
  } finally {
    await otherTab.close();
  }
});

test('Reviews refreshes an open page after local midnight', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-01-02T23:59:30Z') });
  let nextDay = false;
  await page.route('**/api/reviews', (route) =>
    route.fulfill({
      json: {
        dueNow: nextDay ? 1 : 0,
        upcoming: [],
        topics: [
          {
            conceptId: 'vectors',
            title: 'Vectors',
            courseId: null,
            courseTitle: null,
            kinds: ['math'],
            due: nextDay,
            dueInDays: nextDay ? 0 : 1,
            dueAt: '2026-01-03T12:00:00Z',
          },
        ],
      },
    }),
  );

  await page.goto('/reviews');
  await expect(page.getByText('Due now · 0', { exact: true })).toBeVisible();
  nextDay = true;
  await page.clock.fastForward(31_000);
  await expect(page.getByText('Due now · 1', { exact: true })).toBeVisible();
});

test('paper notes refresh in an already-open reader in another tab', async ({ page }) => {
  const otherTab = await page.context().newPage();
  try {
    for (const tab of [page, otherTab]) {
      await tab.setViewportSize({ width: 1440, height: 900 });
      await tab.goto('/papers/fixture-paper-one');
    }
    await otherTab.getByRole('textbox', { name: 'claim note' }).fill('A note saved in another tab');
    await expect(otherTab.getByText('Saved', { exact: true })).toBeVisible();
    await page.bringToFront();
    await expect(page.getByRole('textbox', { name: 'claim note' })).toHaveValue(
      'A note saved in another tab',
    );
  } finally {
    await otherTab.close();
  }
});

test('Learn and Up next reuse the same fresh study plan', async ({ page }) => {
  const courseStart = await page.request.post('/api/courses/fixture-course/start', {
    data: { method: 'beginning' },
  });
  expect(courseStart.ok()).toBe(true);
  let reads = 0;
  await page.route('**/api/learn', (route) => {
    reads += 1;
    return route.continue();
  });
  await page.goto('/');
  const upNext = page.getByRole('link', { name: 'Upcoming topics', exact: true });
  await expect(upNext).toBeVisible();
  await upNext.click();
  await expect(page).toHaveURL('/map');
  await expect(page.getByRole('heading', { name: 'Upcoming topics', exact: true })).toBeVisible();
  expect(reads).toBe(1);
});

test('a page restored from browser history revalidates its cached data', async ({ page }) => {
  let afterRestore = false;
  await page.route('**/api/reviews', (route) =>
    route.fulfill({
      json: { dueNow: afterRestore ? 1 : 0, upcoming: [], topics: [] },
    }),
  );
  await page.goto('/reviews');
  await expect(page.getByText('Due now · 0', { exact: true })).toBeVisible();

  afterRestore = true;
  await page.evaluate(() => {
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  });

  await expect(page.getByText('Due now · 1', { exact: true })).toBeVisible();
});

test('a paper note survives immediate navigation away from the reader', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/papers/fixture-paper-one');
  const note = page.getByRole('textbox', { name: 'claim note' });
  await note.fill('Saved while leaving the reader');
  const saved = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/papers/fixture-paper-one/progress') &&
      response.request().method() === 'PUT' &&
      response.request().postDataJSON()?.notes?.claim === 'Saved while leaving the reader',
  );
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Library', exact: true })
    .click();
  expect((await saved).ok()).toBe(true);
  await page.goto('/papers/fixture-paper-one');
  await expect(note).toHaveValue('Saved while leaving the reader');
});
