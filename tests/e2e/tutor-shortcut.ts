import { expect, type Page } from '@playwright/test';

export async function openTutorWithShortcut(page: Page) {
  const close = page.getByRole('button', { name: 'Close tutor', exact: true });
  await expect(close).toHaveCount(0);
  await expect
    .poll(async () => {
      if (await close.isVisible()) return true;
      await page.keyboard.press('Control+b');
      return close.isVisible();
    })
    .toBe(true);
}
