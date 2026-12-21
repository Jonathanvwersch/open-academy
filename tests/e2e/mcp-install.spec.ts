import { expect } from '@playwright/test';
import { test } from './auth-config.js';

test.use({ storageState: { cookies: [], origins: [] } });

const hostedCursorInstall =
  'https://cursor.com/install-mcp?name=open-academy&config=eyJ1cmwiOiJodHRwczovL2FwcC5vcGVuYWNhZGVteS5kZXYvYXBpL21jcC9zdHVkeSJ9';

test('the landing hero offers a one-click Add to Cursor install', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  const hero = page.getByRole('region', { name: 'The best way to learn anything with AI' });
  const cursor = hero.getByRole('link', { name: 'Add to Cursor' });
  await expect(cursor).toHaveAttribute('href', hostedCursorInstall);
  await expect(cursor).toHaveAttribute('target', '_blank');
  await expect(cursor).toHaveAttribute('rel', 'noopener noreferrer');
});

for (const path of ['/', '/docs#build'] as const) {
  test(`the connect section on ${path} offers one-click Cursor and VS Code installs`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(path);
    const studyUrl = new URL('/api/mcp/study', page.url()).href;
    const connect = page.getByRole('region', { name: 'To start, connect your AI' });
    await expect(
      connect.getByRole('heading', { name: 'Try one of these once you are connected' }),
    ).toHaveCount(0);
    await expect(connect.getByRole('heading', { name: 'Drop in the tutor skill' })).toHaveCount(0);
    await expect(connect.getByRole('link', { name: 'Add to Cursor' })).toHaveCount(0);
    await expect(connect.getByRole('link', { name: 'Install in VS Code' })).toHaveCount(0);
    await expect(connect.getByRole('button', { name: 'Set up in Cursor' })).toBeVisible();
    await expect(
      connect.getByRole('button', { name: 'Set up in Cursor' }).locator('img'),
    ).toHaveCount(1);
    await connect.getByRole('button', { name: 'Set up in Cursor' }).click();
    const cursor = connect.getByRole('link', { name: 'Add to Cursor' });
    await expect(cursor).toHaveAttribute('href', hostedCursorInstall);
    await expect(cursor).toHaveAttribute('target', '_blank');
    await expect(cursor).toHaveAttribute('rel', 'noopener noreferrer');
    await connect.getByRole('button', { name: 'Set up in VS Code' }).click();
    const vscode = connect.getByRole('link', { name: 'Install in VS Code' });
    await expect(vscode).toHaveAttribute(
      'href',
      expect.stringContaining('https://vscode.dev/redirect/mcp/install?name=open-academy'),
    );
    await expect(vscode).toHaveAttribute('target', '_blank');
    expect(decodeURIComponent((await vscode.getAttribute('href')) ?? '')).toContain(studyUrl);
  });
}
