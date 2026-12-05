import { expect } from '@playwright/test';
import { test } from './auth-config.js';

test.use({ demoAccounts: true, storageState: { cookies: [], origins: [] } });

test('the app opens sign-in until the browser explicitly starts a guest demo', async ({
  page,
  context,
}, testInfo) => {
  await page.goto('/');
  await expect(page).toHaveURL('/login');
  await expect(page.getByRole('heading', { name: 'Sign in to Open Academy' })).toBeVisible();
  expect((await context.cookies()).some((cookie) => cookie.name === 'academy_demo')).toBe(false);
  await page.screenshot({ path: testInfo.outputPath('demo-sign-in.png') });

  await page.getByRole('link', { name: 'Try the demo as a guest' }).click();
  await expect(page).toHaveURL('/demo');
  const nextUp = page.getByRole('heading', { name: 'Next up' });
  await expect(nextUp).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('demo-learn.png') });
  const guestId = (await context.cookies()).find((cookie) => cookie.name === 'academy_demo')?.value;
  expect(guestId).toBeTruthy();

  await page.reload();
  await expect(nextUp).toBeVisible();
  await page.goto('/');
  await expect(nextUp).toBeVisible();
  expect((await context.cookies()).find((cookie) => cookie.name === 'academy_demo')?.value).toBe(
    guestId,
  );
});
