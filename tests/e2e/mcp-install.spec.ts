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

test('the connect section offers one-click Cursor and VS Code installs', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  const studyUrl = new URL('/api/mcp/study', page.url()).href;
  const connect = page.getByRole('region', { name: 'To start, connect your AI' });
  const cursor = connect.getByRole('link', { name: 'Add to Cursor' });
  const vscode = connect.getByRole('link', { name: 'Install in VS Code' });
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
