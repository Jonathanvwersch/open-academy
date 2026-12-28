import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { inArray } from 'drizzle-orm';
import { afterAll, expect, test, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { createDb } from '../../src/db/client.js';
import { mcpClients, users } from '../../src/db/schema.js';

const db = createDb(env.TEST_DATABASE_URL);
const origin = 'http://localhost';
const resource = `${origin}/api/mcp/study`;
const cursorRedirect = 'cursor://anysphere.cursor-mcp/oauth/callback';
const cursorRedirects = [
  cursorRedirect,
  'https://www.cursor.com/agents/mcp/oauth/callback',
  'http://localhost:8787/callback',
];
const app = createApp({ db, demo: { ttlHours: 24 }, tutorProvider: null });
const userIds: string[] = [];
const clientIds: string[] = [];

afterAll(async () => {
  if (userIds.length) await db.delete(users).where(inArray(users.id, userIds));
  if (clientIds.length) await db.delete(mcpClients).where(inArray(mcpClients.id, clientIds));
  await db.$client.end();
});

test('registers Cursor redirect URIs and accepts them on authorize and token', async () => {
  const registration = await register(cursorRedirects);
  expect(registration.status).toBe(201);
  const client = (await registration.json()) as { client_id: string; redirect_uris: string[] };
  expect(client.client_id).toMatch(/^[\da-f-]{36}$/);
  expect(client.redirect_uris).toEqual(cursorRedirects);
  clientIds.push(client.client_id);

  const { verifier, challenge } = pkce();
  const consentUrl = authorizeUrl(client.client_id, cursorRedirect, challenge);
  const consent = await app.request(consentUrl);
  expect(consent.status).toBe(200);
  expect(consent.headers.get('content-security-policy')).toContain("form-action 'self' cursor:");
  const cookies = consent.headers.getSetCookie().map((value) => value.split(';')[0]);
  const userId = cookies.find((value) => value.startsWith('academy_demo='))?.split('=')[1];
  if (userId) userIds.push(userId);
  const csrf = (await consent.text()).match(/name="csrf" value="([^"]+)"/)?.[1] ?? '';
  const grant = await app.request(consentUrl, {
    method: 'POST',
    headers: { cookie: cookies.join('; '), origin },
    body: new URLSearchParams({ decision: 'allow', csrf }),
  });
  expect(grant.status).toBe(303);
  const redirected = new URL(grant.headers.get('location') ?? '');
  expect(redirected.protocol).toBe('cursor:');
  expect(redirected.hostname).toBe('anysphere.cursor-mcp');
  expect(redirected.pathname).toBe('/oauth/callback');
  expect(redirected.searchParams.get('state')).toBe('cursor-state');
  expect(redirected.searchParams.get('iss')).toBe(origin);
  const code = redirected.searchParams.get('code') ?? '';
  expect(code).not.toBe('');

  const token = await app.request('/api/mcp/oauth/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: client.client_id,
      code,
      code_verifier: verifier,
      redirect_uri: cursorRedirect,
      resource,
    }),
  });
  expect(token.status).toBe(200);
  expect(await token.json()).toMatchObject({
    token_type: 'Bearer',
    scope: 'study',
    expires_in: 3600,
  });

  const rejected = await app.request('/api/mcp/oauth/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: client.client_id,
      code: 'not-a-code',
      code_verifier: verifier,
      redirect_uri: 'javascript:alert(1)',
    }),
  });
  expect(rejected.status).toBe(400);
  expect(await rejected.json()).toEqual({ error: 'invalid_request' });
});

test('rejects dangerous and malformed client metadata with 400', async () => {
  for (const redirectUri of [
    'javascript:alert(1)',
    'data:text/html,hi',
    'file:///etc/passwd',
    'http://example.com/callback',
    'not a URI: ProngBot registration check',
  ]) {
    const response = await register([redirectUri]);
    expect(response.status, redirectUri).toBe(400);
    expect(await response.json()).toEqual({ error: 'invalid_client_metadata' });
  }

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: randomUUID(),
    redirect_uri: 'not a URI: ProngBot registration check',
    resource,
    code_challenge_method: 'S256',
    code_challenge: 'a'.repeat(43),
  });
  const authorize = await app.request(`/api/mcp/oauth/authorize?${params}`);
  expect(authorize.status).toBe(400);

  const token = await app.request('/api/mcp/oauth/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: randomUUID(),
      code: 'x',
      code_verifier: 'a'.repeat(43),
      redirect_uri: 'not a URI: ProngBot registration check',
    }),
  });
  expect(token.status).toBe(400);
  expect(await token.json()).toEqual({ error: 'invalid_request' });
});

function register(redirectUris: string[]) {
  return app.request('/api/mcp/oauth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      client_name: 'Cursor',
      redirect_uris: redirectUris,
      token_endpoint_auth_method: 'none',
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
    }),
  });
}

function authorizeUrl(clientId: string, redirectUri: string, challenge: string) {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: redirectUri,
    resource,
    code_challenge_method: 'S256',
    code_challenge: challenge,
    state: 'cursor-state',
  });
  return `${origin}/api/mcp/oauth/authorize?${params}`;
}

function pkce() {
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { verifier, challenge };
}

test.each([
  ['{"client_name":"private"', true, 'Invalid JSON request body.'],
  ['', true, 'invalid_client_metadata'],
  ['null', false, 'invalid_client_metadata'],
  [
    JSON.stringify({
      client_name: 'private',
      redirect_uris: 'private@example.org',
      token: 'secret',
    }),
    false,
    'invalid_client_metadata',
  ],
] as const)(
  'logs only safe registration rejection details for case %#',
  async (body, invalidJson, error) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const response = await app.request('/api/mcp/oauth/register', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body,
      });
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error });
      expect(warn.mock.calls).toEqual([
        [
          'mcp oauth registration rejected',
          { invalidJson, reason: invalidJson ? 'invalid_json' : 'invalid_type' },
        ],
      ]);
    } finally {
      warn.mockRestore();
    }
  },
);

test('limits malformed JSON warnings without changing responses or using the registration quota', async () => {
  let now = Date.now();
  const limited = createApp({ db, demo: { ttlHours: 24 }, authClock: () => new Date(now) });
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const post = (body: string) =>
    limited.request('/api/mcp/oauth/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
    });
  try {
    for (let i = 0; i < 31; i++) {
      const response = await post('{');
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: 'Invalid JSON request body.' });
    }
    expect(warn).toHaveBeenCalledTimes(10);
    const metadata = await post('{}');
    expect(metadata.status).toBe(400);
    expect(await metadata.json()).toEqual({ error: 'invalid_client_metadata' });
    expect(warn).toHaveBeenCalledTimes(11);
    now += 60_000;
    expect((await post('{')).status).toBe(400);
    expect(warn).toHaveBeenCalledTimes(12);
  } finally {
    warn.mockRestore();
  }
});

test('empty bodies share the malformed JSON warning limit and still count toward registration quota', async () => {
  const limited = createApp({ db, demo: { ttlHours: 24 } });
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const post = (body: string) =>
    limited.request('/api/mcp/oauth/register', { method: 'POST', body });
  try {
    await post('{');
    for (let i = 0; i < 30; i++) {
      const response = await post('');
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: 'invalid_client_metadata' });
    }
    expect(warn).toHaveBeenCalledTimes(10);
    expect((await post('')).status).toBe(429);
  } finally {
    warn.mockRestore();
  }
});

test('malformed JSON does not log a registration rejection when the connector is disabled', async () => {
  const disabled = createApp({ db, demo: null });
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    const response = await disabled.request('/api/mcp/oauth/register', {
      method: 'POST',
      body: '{',
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'Invalid JSON request body.' });
    expect(warn).not.toHaveBeenCalled();
  } finally {
    warn.mockRestore();
  }
});
