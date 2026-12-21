import { createHash, randomBytes } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { createDb } from '../../src/db/client.js';
import { mcpClients, mcpCodes, users } from '../../src/db/schema.js';

const db = createDb(env.TEST_DATABASE_URL);
const origin = 'http://localhost';
const resource = `${origin}/api/mcp/study`;
const redirectUri = 'https://chatgpt.com/connector/oauth/callback';
const app = createApp({ db, demo: { ttlHours: 24 }, tutorProvider: null });
const userIds: string[] = [];
const clientIds: string[] = [];

afterAll(async () => {
  if (userIds.length) await db.delete(users).where(inArray(users.id, userIds));
  if (clientIds.length) await db.delete(mcpClients).where(inArray(mcpClients.id, clientIds));
  await db.$client.end();
});

test('authorize accepts an omitted resource and still rejects a mismatched one', async () => {
  const client = await register();
  const { verifier, challenge } = pkce();
  const omitted = authorizeUrl(client.client_id, challenge, { ui_locales: 'en-US' });
  const consent = await app.request(omitted);
  expect(consent.status).toBe(200);
  const page = await consent.text();
  expect(page).toContain('Connect your<br>study progress?');

  const mismatched = await app.request(
    authorizeUrl(client.client_id, challenge, { resource: `${origin}/elsewhere` }),
  );
  expect(mismatched.status).toBe(400);
  expect(await mismatched.text()).toBe(
    'Invalid authorization request. Reconnect from your AI app.',
  );

  const cookies = consent.headers.getSetCookie().map((value) => value.split(';')[0]);
  const userId = cookies.find((value) => value.startsWith('academy_demo='))?.split('=')[1];
  if (userId) userIds.push(userId);
  const csrf = page.match(/name="csrf" value="([^"]+)"/)?.[1] ?? '';
  const grant = await app.request(omitted, {
    method: 'POST',
    headers: { cookie: cookies.join('; '), origin },
    body: new URLSearchParams({ decision: 'allow', csrf }),
  });
  expect(grant.status).toBe(303);
  const redirected = new URL(grant.headers.get('location') ?? '');
  expect(redirected.origin + redirected.pathname).toBe(redirectUri);
  expect(redirected.searchParams.get('state')).toBe('openai-state');
  expect(redirected.searchParams.get('iss')).toBe(origin);
  const code = redirected.searchParams.get('code') ?? '';
  expect(code).not.toBe('');

  const [issued] = await db
    .select()
    .from(mcpCodes)
    .where(eq(mcpCodes.hash, createHash('sha256').update(code).digest('base64url')));
  expect(issued?.resource).toBe(resource);

  const rejected = await app.request('/api/mcp/oauth/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: client.client_id,
      code,
      code_verifier: verifier,
      redirect_uri: redirectUri,
      resource: `${origin}/elsewhere`,
    }),
  });
  expect(rejected.status).toBe(400);
  expect(await rejected.json()).toEqual({ error: 'invalid_grant' });

  const token = await app.request('/api/mcp/oauth/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: client.client_id,
      code,
      code_verifier: verifier,
      redirect_uri: redirectUri,
    }),
  });
  expect(token.status).toBe(200);
  const issuedTokens = (await token.json()) as {
    access_token: string;
    refresh_token: string;
    token_type: string;
    scope: string;
  };
  expect(issuedTokens).toMatchObject({ token_type: 'Bearer', scope: 'study' });

  const refreshMismatch = await app.request('/api/mcp/oauth/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: client.client_id,
      refresh_token: issuedTokens.refresh_token,
      resource: `${origin}/elsewhere`,
    }),
  });
  expect(refreshMismatch.status).toBe(400);
  expect(await refreshMismatch.json()).toEqual({ error: 'invalid_grant' });

  const refreshed = await app.request('/api/mcp/oauth/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: client.client_id,
      refresh_token: issuedTokens.refresh_token,
      resource,
    }),
  });
  expect(refreshed.status).toBe(200);
  expect(await refreshed.json()).toMatchObject({ token_type: 'Bearer', scope: 'study' });
});

test('token exchange still accepts the canonical resource after authorize omitted it', async () => {
  const client = await register();
  const { verifier, challenge } = pkce();
  const omitted = authorizeUrl(client.client_id, challenge);
  const consent = await app.request(omitted);
  expect(consent.status).toBe(200);
  const cookies = consent.headers.getSetCookie().map((value) => value.split(';')[0]);
  const userId = cookies.find((value) => value.startsWith('academy_demo='))?.split('=')[1];
  if (userId) userIds.push(userId);
  const csrf = (await consent.text()).match(/name="csrf" value="([^"]+)"/)?.[1] ?? '';
  const grant = await app.request(omitted, {
    method: 'POST',
    headers: { cookie: cookies.join('; '), origin },
    body: new URLSearchParams({ decision: 'allow', csrf }),
  });
  expect(grant.status).toBe(303);
  const code = new URL(grant.headers.get('location') ?? '').searchParams.get('code') ?? '';
  expect(code).not.toBe('');

  const token = await app.request('/api/mcp/oauth/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: client.client_id,
      code,
      code_verifier: verifier,
      redirect_uri: redirectUri,
      resource,
    }),
  });
  expect(token.status).toBe(200);
  expect(await token.json()).toMatchObject({ token_type: 'Bearer', scope: 'study' });
});

async function register() {
  const registration = await app.request('/api/mcp/oauth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      client_name: 'ChatGPT',
      redirect_uris: [redirectUri],
      token_endpoint_auth_method: 'none',
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
    }),
  });
  expect(registration.status).toBe(201);
  const client = (await registration.json()) as { client_id: string };
  clientIds.push(client.client_id);
  return client;
}

function authorizeUrl(clientId: string, challenge: string, extra: Record<string, string> = {}) {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: redirectUri,
    code_challenge_method: 'S256',
    code_challenge: challenge,
    state: 'openai-state',
    ...extra,
  });
  return `${origin}/api/mcp/oauth/authorize?${params}`;
}

function pkce() {
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { verifier, challenge };
}
