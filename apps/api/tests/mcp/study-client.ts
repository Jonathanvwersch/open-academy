import {
  auth,
  Client,
  type OAuthClientProvider,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client';
import { inArray } from 'drizzle-orm';
import { expect } from 'vitest';
import type { createApp } from '../../src/app.js';
import type { Database } from '../../src/db/client.js';
import { mcpClients, users } from '../../src/db/schema.js';

const ids: string[] = [];
const clients: string[] = [];
const origin = 'http://localhost';
export const endpoint = new URL('/api/mcp/study', origin);

export async function connect(
  app: ReturnType<typeof createApp>,
  decision = 'allow',
  sessionCookie = '',
) {
  let info: Awaited<ReturnType<OAuthClientProvider['clientInformation']>>;
  let tokens: Awaited<ReturnType<OAuthClientProvider['tokens']>>;
  let redirect: URL | undefined;
  let verifier = '';
  let discovery: Awaited<ReturnType<NonNullable<OAuthClientProvider['discoveryState']>>>;
  const provider: OAuthClientProvider = {
    redirectUrl: 'http://127.0.0.1:4747/callback',
    clientMetadata: {
      client_name: 'Academy test reader',
      redirect_uris: ['http://127.0.0.1:4747/callback'],
      token_endpoint_auth_method: 'none',
    },
    state: () => 'reviewer-state',
    clientInformation: () => info,
    saveClientInformation: (value) => {
      info = value;
      clients.push(value.client_id);
    },
    tokens: () => tokens,
    saveTokens: (value) => {
      tokens = value;
    },
    redirectToAuthorization: (value) => {
      redirect = value;
    },
    saveCodeVerifier: (value) => {
      verifier = value;
    },
    codeVerifier: () => verifier,
    discoveryState: () => discovery,
    saveDiscoveryState: (value) => {
      discovery = value;
    },
  };
  const sdk = {
    serverUrl: endpoint,
    fetchFn: async (url: string | URL, init?: RequestInit) => app.request(url, init),
  };
  expect(await auth(provider, sdk)).toBe('REDIRECT');
  if (!redirect) throw new Error('Missing consent URL');
  const consentUrl = redirect;
  const consent = await app.request(consentUrl, { headers: { cookie: sessionCookie } });
  expect(consent.status).toBe(200);
  const cookies = consent.headers.getSetCookie().map((value) => value.split(';')[0]);
  const browser = cookies.find((value) => value.startsWith('academy_demo=')) ?? '';
  const userId = browser.split('=')[1];
  if (userId) ids.push(userId);
  if (sessionCookie) cookies.push(sessionCookie);
  const csrf = (await consent.text()).match(/name="csrf" value="([^"]+)"/)?.[1] ?? '';
  const post = (choice: string, nonce: string) =>
    app.request(consentUrl, {
      method: 'POST',
      headers: { cookie: cookies.join('; '), Origin: origin },
      body: new URLSearchParams({ decision: choice, csrf: nonce }),
    });
  expect((await post(decision, 'stale')).status).toBe(403);
  const grant = await post(decision, csrf);
  expect(grant.status).toBe(303);
  const callback = new URL(grant.headers.get('location') ?? '');
  expect(callback.searchParams.get('state')).toBe('reviewer-state');
  if (decision === 'deny') {
    expect(callback.searchParams.get('error')).toBe('access_denied');
    throw new Error('Consent denied');
  }
  const code = callback.searchParams.get('code') ?? '';
  expect(callback.searchParams.get('iss')).toBe(origin);
  expect(await auth(provider, { ...sdk, authorizationCode: code, iss: origin })).toBe('AUTHORIZED');
  if (!info) throw new Error('Missing registered test client');
  const exchange = async (body: Record<string, string>) =>
    app.request('/api/mcp/oauth/token', { method: 'POST', body: new URLSearchParams(body) });
  expect(
    (
      await exchange({
        grant_type: 'authorization_code',
        code,
        client_id: info.client_id,
        redirect_uri: String(provider.redirectUrl),
        code_verifier: verifier,
        resource: endpoint.href,
      })
    ).status,
  ).toBe(400);
  const open = async (mode: 'legacy' | { pin: '2026-07-28' } = 'legacy') => {
    const client = new Client(
      { name: 'academy-study-test', version: '1.0' },
      { versionNegotiation: { mode } },
    );
    await client.connect(
      new StreamableHTTPClientTransport(endpoint, {
        fetch: sdk.fetchFn,
        requestInit: { headers: { Authorization: `Bearer ${tokens?.access_token}` } },
      }),
    );
    // Populate the SDK validator cache so calls check the advertised JSON Schema
    // after transport as well as the server's Zod schema before serialization.
    await client.listTools();
    return client;
  };
  return { open, browser, userId, provider, exchange };
}

export async function removeTestConnections(db: Database) {
  if (ids.length) await db.delete(users).where(inArray(users.id, ids));
  if (clients.length) await db.delete(mcpClients).where(inArray(mcpClients.id, clients));
}

export const call = (client: Client, name: string, args: Record<string, unknown> = {}) =>
  client.callTool({ name, arguments: args });
export async function data(client: Client, name: string, args: Record<string, unknown> = {}) {
  const result = await call(client, name, args);
  expect(result.isError, JSON.stringify(result.content)).not.toBe(true);
  return JSON.parse((result.content as { text: string }[])[0].text);
}
