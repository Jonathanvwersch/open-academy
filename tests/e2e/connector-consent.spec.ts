import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { expect } from '@playwright/test';
import { test } from './auth-config.js';

test.use({ demoAccounts: true, storageState: { cookies: [], origins: [] } });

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
      if (decision === 'Connect') {
        const consentUrl = page.url();
        const formToken = await page.locator('input[name="csrf"]').inputValue();
        await page.reload();
        await expect(page.locator('input[name="csrf"]')).toHaveValue(formToken);
        await page.getByRole('button', { name: 'Sign in with Google' }).click();
        await expect(page.getByText('Signed in as', { exact: false })).toBeVisible();
        await expect(page).toHaveURL(consentUrl);
        await expect(page.locator('input[name="csrf"]')).not.toHaveValue(formToken);
      }
      await page.getByRole('button', { name: decision, exact: true }).click();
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
