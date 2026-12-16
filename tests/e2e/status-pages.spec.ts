import { expect, test } from '@playwright/test';

test('shows the academy error page when the API fails and retries the same route', async ({
  page,
}, testInfo) => {
  let apiAvailable = false;
  await page.route('**/api/auth/me', (route) =>
    route.fulfill(
      apiAvailable
        ? { json: { authenticated: false, authRequired: true, demo: null } }
        : { status: 500, body: 'A server error has occurred' },
    ),
  );

  for (const [width, height] of [
    [1280, 800],
    [320, 640],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Something went wrong' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try again' })).toBeInViewport();
    await expect
      .poll(() =>
        page.locator('body').evaluate(({ scrollWidth, clientWidth }) => scrollWidth - clientWidth),
      )
      .toBe(0);
    await page.screenshot({ path: testInfo.outputPath(`academy-error-${width}.png`) });
  }

  apiAvailable = true;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(
    page.getByRole('heading', { name: 'The best way to learn anything with AI' }),
  ).toBeVisible();
});

test('shows the turtle 404 for an unknown public URL', async ({ page }, testInfo) => {
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ json: { authenticated: false, authRequired: true, demo: null } }),
  );
  for (const [width, height] of [
    [1280, 800],
    [320, 640],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/missing-page');
    await expect(page.getByRole('main')).toHaveCount(1);
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Back to Learn' })).toBeInViewport();
    await expect
      .poll(() =>
        page.locator('body').evaluate(({ scrollWidth, clientWidth }) => scrollWidth - clientWidth),
      )
      .toBe(0);
    await page.screenshot({ path: testInfo.outputPath(`academy-404-${width}.png`) });
  }
  await page.getByRole('link', { name: 'Back to Learn' }).click();
  await expect(page).toHaveURL('/');
});
