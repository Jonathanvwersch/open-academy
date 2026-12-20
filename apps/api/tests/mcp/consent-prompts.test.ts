import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { starterPrompts } from '@academy/shared/starter-prompts';
import { inArray } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { createDb } from '../../src/db/client.js';
import { mcpClients, users } from '../../src/db/schema.js';

const db = createDb(env.TEST_DATABASE_URL);
const origin = 'http://localhost';
const app = createApp({ db, demo: { ttlHours: 24 }, tutorProvider: null });
const userIds: string[] = [];
const clientIds: string[] = [];

afterAll(async () => {
  if (userIds.length) await db.delete(users).where(inArray(users.id, userIds));
  if (clientIds.length) await db.delete(mcpClients).where(inArray(mcpClients.id, clientIds));
  await db.$client.end();
});

test('the OAuth consent page shows starter prompts without inline scripts', async () => {
  const registration = await app.request('/api/mcp/oauth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      client_name: 'Cursor',
      redirect_uris: ['cursor://anysphere.cursor-mcp/oauth/callback'],
      token_endpoint_auth_method: 'none',
    }),
  });
  expect(registration.status).toBe(201);
  const client = (await registration.json()) as { client_id: string };
  clientIds.push(client.client_id);
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: client.client_id,
    redirect_uri: 'cursor://anysphere.cursor-mcp/oauth/callback',
    resource: `${origin}/api/mcp/study`,
    code_challenge_method: 'S256',
    code_challenge: challenge,
    state: 'cursor-state',
  });
  const consent = await app.request(`${origin}/api/mcp/oauth/authorize?${params}`);
  expect(consent.status).toBe(200);
  const policy = consent.headers.get('content-security-policy') ?? '';
  expect(policy).toContain("default-src 'none'");
  expect(policy).toContain("script-src 'self'");
  expect(policy).not.toContain('unsafe-inline');
  const userId = consent.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .find((value) => value.startsWith('academy_demo='))
    ?.split('=')[1];
  if (userId) userIds.push(userId);
  const page = await consent.text();
  expect(page).toContain('Try asking once connected');
  expect(page).toContain('Copy one and paste it in chat.');
  for (const prompt of starterPrompts) expect(page).toContain(prompt);
  expect(page.match(/class="copy-prompt"/g)).toHaveLength(starterPrompts.length);
  expect(page).toContain('id="connector-connected"');
  expect(page).toContain('You’re connected');
  expect(page).toContain(
    'Switch back to <strong>Cursor</strong> and paste this prompt in chat to start.',
  );
  expect(page).toContain(`id="connected-prompt">${starterPrompts[0]}</span>`);
  expect(page.match(/Copy prompt/g)).toHaveLength(starterPrompts.length + 1);
  expect(page).not.toContain('>Copy<');
  expect(page).toContain('Continue to Cursor');
  expect(page).not.toContain('Open Cursor again');
  const connectedSection =
    page.match(/<div id="connector-connected"[\s\S]*?<\/div>\s*<\/div>/)?.[0] ?? '';
  const connectedText = connectedSection
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  expect(connectedText).not.toMatch(/[:—]/);
  expect(page).not.toMatch(/onclick\s*=/i);
  expect(page).not.toMatch(/<script(?![^>]*\bsrc=)/i);
  expect(page).toContain('<script src="/connector/consent.js" defer></script>');
  const csrf = page.match(/name="csrf" value="([^"]+)"/)?.[1] ?? '';
  const cookies = consent.headers.getSetCookie().map((value) => value.split(';')[0]);
  const grant = await app.request(`${origin}/api/mcp/oauth/authorize?${params}`, {
    method: 'POST',
    headers: { cookie: cookies.join('; '), accept: 'application/json', origin },
    body: new URLSearchParams({ decision: 'allow', csrf }),
  });
  expect(grant.status).toBe(200);
  const result = (await grant.json()) as { redirect?: string };
  expect(result.redirect?.startsWith('cursor://')).toBe(true);
});

test('web callbacks stay on the connected screen and custom schemes still leave', async () => {
  const script = readFileSync(
    new URL('../../../web/public/connector/consent.js', import.meta.url),
    'utf8',
  );
  const source = script.match(/function keepsConnectedPage\(redirect\) \{[\s\S]*?\n\}/)?.[0] ?? '';
  const keepsConnectedPage = new Function(`${source}\nreturn keepsConnectedPage;`)() as (
    redirect: string,
  ) => boolean;
  expect(
    keepsConnectedPage('https://www.cursor.com/agents/mcp/oauth/callback?code=1&state=abc'),
  ).toBe(true);
  expect(keepsConnectedPage('http://127.0.0.1:9/cb')).toBe(true);
  expect(keepsConnectedPage('cursor://anysphere.cursor-mcp/oauth/callback')).toBe(false);
  expect(keepsConnectedPage('vscode://vscode.git/auth')).toBe(false);

  const registration = await app.request('/api/mcp/oauth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      client_name: 'Cursor web',
      redirect_uris: ['https://www.cursor.com/agents/mcp/oauth/callback'],
      token_endpoint_auth_method: 'none',
    }),
  });
  expect(registration.status).toBe(201);
  const client = (await registration.json()) as { client_id: string };
  clientIds.push(client.client_id);
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: client.client_id,
    redirect_uri: 'https://www.cursor.com/agents/mcp/oauth/callback',
    resource: `${origin}/api/mcp/study`,
    code_challenge_method: 'S256',
    code_challenge: challenge,
    state: 'https-state',
  });
  const consent = await app.request(`${origin}/api/mcp/oauth/authorize?${params}`);
  expect(consent.status).toBe(200);
  const userId = consent.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .find((value) => value.startsWith('academy_demo='))
    ?.split('=')[1];
  if (userId) userIds.push(userId);
  const page = await consent.text();
  expect(page).toContain('Continue to Cursor web');
  expect(page).toContain('Copy prompt');
  const connectedSection =
    page.match(/<div id="connector-connected"[\s\S]*?<\/div>\s*<\/div>/)?.[0] ?? '';
  expect(
    connectedSection
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  ).not.toMatch(/[:—]/);
  const csrf = page.match(/name="csrf" value="([^"]+)"/)?.[1] ?? '';
  const cookies = consent.headers.getSetCookie().map((value) => value.split(';')[0]);
  const grant = await app.request(`${origin}/api/mcp/oauth/authorize?${params}`, {
    method: 'POST',
    headers: { cookie: cookies.join('; '), accept: 'application/json', origin },
    body: new URLSearchParams({ decision: 'allow', csrf }),
  });
  expect(grant.status).toBe(200);
  const result = (await grant.json()) as { redirect?: string };
  expect(result.redirect?.startsWith('https://www.cursor.com/agents/mcp/oauth/callback')).toBe(
    true,
  );
  const redirect = new URL(result.redirect ?? '');
  expect(redirect.searchParams.get('code')).toBeTruthy();
  expect(redirect.searchParams.get('state')).toBe('https-state');
});
