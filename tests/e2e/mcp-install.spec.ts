import { expect } from '@playwright/test';
import { test } from './auth-config.js';

test.use({ storageState: { cookies: [], origins: [] } });

test('the connect section offers one-click Cursor and VS Code installs', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  const studyUrl = new URL('/api/mcp/study', page.url()).href;
  const cursor = page.getByRole('link', { name: 'Add to Cursor' });
  const vscode = page.getByRole('link', { name: 'Install in VS Code' });
  await expect(cursor).toHaveAttribute(
    'href',
    expect.stringContaining('https://cursor.com/install-mcp?name=open-academy'),
  );
  await expect(vscode).toHaveAttribute(
    'href',
    expect.stringContaining('https://vscode.dev/redirect/mcp/install?name=open-academy'),
  );
  expect(decodeURIComponent((await vscode.getAttribute('href')) ?? '')).toContain(studyUrl);
});
