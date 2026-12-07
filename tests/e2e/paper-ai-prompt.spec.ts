import { expect } from '@playwright/test';
import { test } from './auth-config.js';

test.use({ demoAccounts: true, storageState: { cookies: [], origins: [] } });

test('the demo paper reader copies context for a connected AI chat', async ({
  page,
  context,
}, testInfo) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.request.post('/api/auth/demo');
  await page.goto('/papers/fixture-paper-one');
  const copy = page.getByRole('button', { name: 'Copy AI prompt' });
  const clipboard = () => page.evaluate(() => navigator.clipboard.readText());
  await copy.click();
  await expect.poll(clipboard).toContain('read_paper_page tool to read PDF page 1');
  await expect.poll(clipboard).toContain('Paper ID: fixture-paper-one');
  await expect(page.getByRole('complementary', { name: 'Tutor' })).toHaveCount(0);

  const guide = page.getByRole('button', { name: 'Guide' });
  if ((await guide.getAttribute('aria-expanded')) === 'true') await guide.click();
  const firstPage = page.locator('[data-page="1"] .react-pdf__Page__textContent').first();
  await expect(firstPage).toContainText('Fixture page one');
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('paper-ai-prompt.png') });
  await firstPage.selectText();
  await firstPage.dispatchEvent('mouseup');
  await copy.click();
  await expect.poll(clipboard).toContain('Help me understand this passage.');
  await expect.poll(clipboard).toContain('Fixture page one');
});
