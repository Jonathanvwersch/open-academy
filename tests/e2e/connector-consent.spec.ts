import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { starterPrompts } from '@academy/shared/starter-prompts';
import { expect } from '@playwright/test';
import { test } from './auth-config.js';

test.use({ demoAccounts: true, storageState: { cookies: [], origins: [] } });

test.beforeEach(async ({ context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
});

test('consent returns the learner to the registered MCP client on approval or cancellation', async ({
  page,
  baseURL,
}) => {
  if (!baseURL) throw new Error('Missing learner test origin');
  const issuer = new URL(baseURL).origin;
  const verifier = 'browser-verifier'.repeat(4);
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const callbackServer = createServer((_request, response) =>
    response.end('Returned to the client.'),
  );
  await new Promise<void>((resolve) => callbackServer.listen(0, '127.0.0.1', resolve));
  try {
    const address = callbackServer.address();
    if (!address || typeof address === 'string') throw new Error('Missing local callback address');
    const redirectUri = `http://127.0.0.1:${address.port}/academy-review-callback`;
    const registration = await page.request.post('/api/mcp/oauth/register', {
      data: {
        client_name: 'Test study client',
        redirect_uris: [redirectUri],
        token_endpoint_auth_method: 'none',
      },
    });
    expect(registration.status()).toBe(201);
    const { client_id } = await registration.json();
    for (const decision of ['Connect as guest', 'Cancel', 'Connect'] as const) {
      const query = new URLSearchParams({
        client_id,
        redirect_uri: redirectUri,
        response_type: 'code',
        resource: `${issuer}/api/mcp/study`,
        scope: 'study',
        state: 'browser-review',
        code_challenge_method: 'S256',
        code_challenge: challenge,
      });
      await page.goto(`/api/mcp/oauth/authorize?${query}`);
      const art = page.locator('#connector-art');
      await expect(art.locator('svg').first()).toBeVisible();
      await expect(
        page.getByRole('heading', { name: 'Connect your study progress?' }),
      ).toBeVisible();
      await expect(
        page.getByText(
          'Test study client can run lessons and quizzes, save your study progress, and edit your course drafts.',
        ),
      ).toBeVisible();
      await expect(page.locator('#connector-google')).toBeVisible();
      await expect(
        page.getByText('Syncs progress across devices and lets you publish courses.'),
      ).toBeVisible();
      await expect(page.locator('.or-divider')).toHaveText('or');
      await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
      await expect(
        page.getByText('Guests can study and save drafts on this browser.'),
      ).toBeVisible();
      await expect(page.getByText('Try asking once connected')).toHaveCount(0);
      await expect(page.locator('#connector-approval .starter-prompts')).toHaveCount(0);
      await expect(
        page.getByRole('heading', { name: 'Sign in or create an account with Google' }),
      ).toHaveCount(0);
      await expect(page.getByText('A first sign-in creates your account.')).toHaveCount(0);
      if (decision === 'Connect as guest') {
        await page.route(page.url(), (route) => route.fulfill({ status: 503, json: {} }), {
          times: 1,
        });
        await page.getByRole('button', { name: decision, exact: true }).click();
        await expect(art).toHaveAttribute('data-door', 'closed');
        await expect(page.getByRole('status')).toContainText('Could not finish the connection.');
      }
      if (decision === 'Connect') {
        const consentUrl = page.url();
        const formToken = await page.locator('input[name="csrf"]').inputValue();
        await page.reload();
        await expect(page.locator('input[name="csrf"]')).toHaveValue(formToken);
        const signIn = page.getByRole('button', { name: 'Sign in with Google' });
        await page.route(
          '**/api/auth/google',
          (route) =>
            route.fulfill({
              status: 401,
              json: { error: 'Google sign-in could not be verified.' },
            }),
          { times: 1 },
        );
        await signIn.click();
        await expect(art).toHaveAttribute('data-door', 'closed');
        await expect(page.getByRole('status')).toHaveText('Google sign-in could not be verified.');
        await signIn.click();
        await expect(page.getByText('Signed in as', { exact: false })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Connect', exact: true })).toBeVisible();
        await expect(page.locator('#connector-google')).toHaveCount(0);
        await expect(page.locator('.or-divider')).toHaveCount(0);
        await expect(
          page.getByText('Guests can study and save drafts on this browser.'),
        ).toHaveCount(0);
        await expect(
          page.getByRole('heading', { name: 'Sign in or create an account with Google' }),
        ).toHaveCount(0);
        await expect(page).toHaveURL(consentUrl);
        await expect(page.locator('input[name="csrf"]')).not.toHaveValue(formToken);
      }
      await page.getByRole('button', { name: decision, exact: true }).click();
      if (decision !== 'Cancel') {
        await expect(art).toHaveAttribute('data-door', 'entered');
        await expect(art.locator('.door-panel')).toHaveCSS('animation-name', 'close-after-entry');
        await expect(page.getByRole('heading', { name: 'You’re connected' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Copy prompt' })).toHaveCount(
          starterPrompts.length,
        );
        for (const [index, prompt] of starterPrompts.entries()) {
          await expect(page.locator(`#connected-prompt-${index}`)).toHaveText(prompt);
        }
        await expect(page.getByText('Turn this codebase into an interactive lesson')).toBeVisible();
        await page.getByRole('button', { name: 'Copy prompt' }).first().click();
        await expect(page.getByRole('status')).toContainText('Copied to clipboard.');
        await expect(page.getByRole('heading', { name: 'You’re connected' })).toBeVisible();
        await page.getByRole('link', { name: 'Continue to Test study client' }).click();
      }
      await page.waitForURL((url) => url.origin + url.pathname === redirectUri);
      const result = new URL(page.url()).searchParams;
      expect(result.get('state')).toBe('browser-review');
      expect(result.get('iss')).toBe(issuer);
      expect(result.has('code')).toBe(decision !== 'Cancel');
      expect(result.get('error')).toBe(decision === 'Cancel' ? 'access_denied' : null);
      if (decision === 'Connect') {
        const tokens = await page.request.post('/api/mcp/oauth/token', {
          form: {
            grant_type: 'authorization_code',
            client_id,
            redirect_uri: redirectUri,
            code: result.get('code') ?? '',
            code_verifier: verifier,
          },
        });
        expect(tokens.ok()).toBe(true);
        const { access_token } = await tokens.json();
        const discovery = await page.request.post('/api/mcp/study', {
          headers: {
            Authorization: `Bearer ${access_token}`,
            Accept: 'application/json, text/event-stream',
          },
          data: {
            jsonrpc: '2.0',
            id: 1,
            method: 'initialize',
            params: {
              protocolVersion: '2025-11-25',
              capabilities: {},
              clientInfo: { name: 'browser-review', version: '1.0.0' },
            },
          },
        });
        expect(discovery.ok()).toBe(true);
      }
    }
  } finally {
    await new Promise<void>((resolve) => callbackServer.close(() => resolve()));
  }
});
