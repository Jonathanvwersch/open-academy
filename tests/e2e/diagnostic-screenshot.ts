import type { Locator, Page } from '@playwright/test';

export async function screenshot(
  target: Page | Locator,
  options: Parameters<Page['screenshot']>[0],
) {
  if (!process.env.CI || process.env.PLAYWRIGHT_DIAGNOSTIC_SCREENSHOTS === '1') {
    await target.screenshot(options);
  }
}
