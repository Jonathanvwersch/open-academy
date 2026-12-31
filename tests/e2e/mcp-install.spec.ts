import { expect } from '@playwright/test';
import { test } from './auth-config.js';

test.use({ storageState: { cookies: [], origins: [] } });

const hostedCursorInstall =
  'https://cursor.com/install-mcp?name=open-academy&config=eyJ1cmwiOiJodHRwczovL2FwcC5vcGVuYWNhZGVteS5kZXYvYXBpL21jcC9zdHVkeSJ9';
const hostedStudyUrl = 'https://app.openacademy.dev/api/mcp/study';
const geminiCommand = `gemini mcp add --transport http open-academy ${hostedStudyUrl}`;
const instinctMessage = `Connect to Open Academy's MCP server at ${hostedStudyUrl} and send me the sign-in link`;
const pillOrder = [
  'Set up in ChatGPT',
  'Set up in Claude',
  'Set up in Grok Bot',
  'Set up in Instinct',
  'Set up in Gemini',
  'Set up in Cursor',
  'Set up in Claude Code',
  'Set up in Codex',
  'Another app',
];

test('the landing hero does not offer a separate Add to Cursor button', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  const hero = page.getByRole('region', { name: 'Remember what your AI teaches you' });
  await expect(hero.getByRole('link', { name: 'Add to Cursor' })).toHaveCount(0);
  await expect(hero.getByRole('link', { name: 'Connect your AI' })).toBeVisible();
  await expect(hero.getByRole('link', { name: 'Browse courses' })).toHaveCount(0);
});

test('the mobile menu opens connection setup and closes', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open menu' }).click();
  const menu = page.getByRole('dialog', { name: 'Open Academy menu' });
  await expect(menu.getByRole('link', { name: 'Sign in' })).toBeVisible();
  await expect(menu.getByRole('link', { name: /github/i })).toHaveCount(0);
  await menu.getByRole('link', { name: 'Connect your AI' }).click();
  await expect(menu).toBeHidden();
  await expect(page).toHaveURL('/#connect');
  await expect(page.getByRole('heading', { name: 'To start, connect your AI' })).toBeInViewport();
});

for (const path of ['/', '/docs#build'] as const) {
  test(`the connect section on ${path} offers the final app lineup`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(path);
    const connect = page.getByRole('region', { name: 'To start, connect your AI' });
    await expect(
      connect.getByRole('heading', { name: 'Try one of these once you are connected' }),
    ).toHaveCount(0);
    await expect(connect.getByRole('heading', { name: 'Drop in the tutor skill' })).toHaveCount(0);
    await expect(connect.getByRole('link', { name: 'Add to Cursor' })).toHaveCount(0);
    await expect(connect.getByRole('link', { name: 'Install in VS Code' })).toHaveCount(0);
    await expect(connect.getByRole('button', { name: 'Set up in VS Code' })).toHaveCount(0);
    await expect(connect.getByRole('button', { name: 'Set up in Codex CLI' })).toHaveCount(0);
    await expect(
      connect.getByRole('button', { name: 'Set up in ChatGPT', exact: true }),
    ).toBeVisible();
    const labels = await connect
      .getByRole('button')
      .evaluateAll((buttons) =>
        buttons
          .map((button) => button.getAttribute('aria-label'))
          .filter((label): label is string => Boolean(label)),
      );
    expect(labels).toEqual(pillOrder);
    for (const name of pillOrder.filter((label) => label !== 'Another app')) {
      await expect(connect.getByRole('button', { name, exact: true }).locator('img')).toHaveCount(
        1,
      );
    }

    await connect.getByRole('button', { name: 'Set up in Instinct', exact: true }).click();
    await expect(
      connect.getByText('Open Connected Apps at app.instinct.com and add the server URL.'),
    ).toBeVisible();
    await expect(connect.getByText(instinctMessage, { exact: false })).toBeVisible();
    await expect(connect.getByText('Sign in and approve access.')).toBeVisible();
    await expect(connect.getByRole('listitem').last()).toHaveText(
      'Ask your AI to teach you something with Open Academy.',
    );

    await connect.getByRole('button', { name: 'Set up in Gemini', exact: true }).click();
    await expect(connect.getByText(geminiCommand)).toBeVisible();
    await expect(connect.getByRole('button', { name: 'Copy command' })).toBeVisible();
    await expect(connect.getByText('Complete browser sign-in when prompted.')).toBeVisible();

    await connect.getByRole('button', { name: 'Set up in Cursor', exact: true }).click();
    const cursor = connect.getByRole('link', { name: 'Add to Cursor' });
    await expect(cursor).toHaveAttribute('href', hostedCursorInstall);
    await expect(cursor).toHaveAttribute('target', '_blank');
    await expect(cursor).toHaveAttribute('rel', 'noopener noreferrer');

    await connect.getByRole('button', { name: 'Set up in Codex', exact: true }).click();
    await expect(
      connect.getByText('codex mcp add open-academy --url', { exact: false }),
    ).toBeVisible();
  });
}
