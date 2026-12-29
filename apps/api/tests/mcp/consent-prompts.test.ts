import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { starterPrompts } from '@academy/shared/starter-prompts';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { mcpClients, users } from '../../src/db/schema.js';
import { createTestGoogle, signInWithTestGoogle } from '../auth/google-fixture.js';

const db = createDb(env.TEST_DATABASE_URL);
const origin = 'http://localhost';
const app = createApp({
  db,
  content: await loadContent('tests/fixtures/content'),
  demo: { ttlHours: 24 },
  tutorProvider: null,
});
const userIds: string[] = [];
const clientIds: string[] = [];

afterAll(async () => {
  if (userIds.length) await db.delete(users).where(inArray(users.id, userIds));
  if (clientIds.length) await db.delete(mcpClients).where(inArray(mcpClients.id, clientIds));
  await db.$client.end();
});

function visibleText(markup: string) {
  return markup
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function approvalSection(page: string) {
  return page.split('<div id="connector-connected"')[0] ?? '';
}

function connectedSection(page: string) {
  return page.split('<div id="connector-connected"')[1] ?? '';
}

test('the OAuth consent page shows a clean approval screen without inline scripts', async () => {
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
  for (const referer of [`${origin}/courses/math`, 'https://other.example/lessons/vectors']) {
    const hover = await app.request(`${origin}/api/lessons/vectors/review`, {
      headers: { cookie: `academy_demo=${userId}`, referer },
    });
    expect(hover.status).toBe(200);
    expect(hover.headers.getSetCookie().join(' ')).not.toContain('academy_starter_topic');
  }
  const lesson = await app.request(`${origin}/api/lessons/vectors/run`, {
    headers: { cookie: `academy_demo=${userId}`, referer: `${origin}/lessons/vectors` },
  });
  const topicCookie = lesson.headers
    .getSetCookie()
    .find((value) => value.startsWith('academy_starter_topic='));
  expect(topicCookie).toContain('Path=/api/mcp/oauth/authorize');
  const contextual = await app.request(`${origin}/api/mcp/oauth/authorize?${params}`, {
    headers: { cookie: `academy_demo=${userId}; ${topicCookie?.split(';')[0]}` },
  });
  expect(connectedSection(await contextual.text())).toContain('Teach me vectors with Open Academy');
  const page = await consent.text();
  const approval = approvalSection(page);
  expect(approval).toContain('Connect your<br>study progress?');
  expect(approval).toContain(
    '<strong>Cursor</strong> can run lessons and quizzes, save your study progress, and edit your course drafts.',
  );
  expect(approval).toContain('Connect as guest');
  expect(approval).toContain('Guests can study and save drafts on this browser.');
  expect(approval).not.toContain('Try asking once connected');
  expect(approval).not.toContain('class="starter-prompts"');
  expect(approval).not.toContain('class="copy-prompt"');
  expect(approval).not.toContain('id="connector-google"');
  expect(approval).not.toContain('class="or-divider"');
  for (const prompt of starterPrompts) expect(approval).not.toContain(prompt);
  expect(visibleText(approval)).not.toMatch(/[:—]/);
  expect(page).toContain('id="connector-connected"');
  expect(page).toContain('You’re connected');
  expect(page).toContain(
    'Switch back to <strong>Cursor</strong> and paste one of these prompts in chat to start.',
  );
  for (const [index, prompt] of starterPrompts.entries()) {
    expect(page).toContain(`id="connected-prompt-${index}">${prompt}</span>`);
    expect(page).toContain(`data-copy-target="connected-prompt-${index}"`);
  }
  expect(page.match(/Copy prompt/g)).toHaveLength(starterPrompts.length);
  expect(page).toContain('Turn this codebase into an interactive lesson');
  expect(page).not.toContain('>Copy<');
  expect(page).toContain('Continue to Cursor');
  expect(page).not.toContain('Open Cursor again');
  expect(visibleText(connectedSection(page))).not.toMatch(/[:—]/);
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
  expect(keepsConnectedPage('cursor://anysphere.cursor-mcp/oauth/callback')).toBe(true);
  expect(keepsConnectedPage('vscode://vscode.git/auth')).toBe(false);
  expect(script).not.toContain('6000');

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
  expect(page.match(/Copy prompt/g)).toHaveLength(starterPrompts.length);
  for (const prompt of starterPrompts) expect(page).toContain(prompt);
  expect(approvalSection(page)).not.toContain('Try asking once connected');
  expect(visibleText(connectedSection(page))).not.toMatch(/[:—]/);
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

test('Google sign-in and a signed-in account keep the approval screen concise', async () => {
  const google = await createTestGoogle();
  const googleApp = createApp({
    db,
    auth: google.auth,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const registration = await googleApp.request('/api/mcp/oauth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      client_name: 'Cursor',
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
    state: 'google-state',
  });
  const guestConsent = await googleApp.request(`${origin}/api/mcp/oauth/authorize?${params}`);
  expect(guestConsent.status).toBe(200);
  const guestUserId = guestConsent.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .find((value) => value.startsWith('academy_demo='))
    ?.split('=')[1];
  if (guestUserId) userIds.push(guestUserId);
  const guestPage = await guestConsent.text();
  const guestApproval = approvalSection(guestPage);
  expect(guestApproval).toContain('id="connector-google"');
  expect(guestApproval).toContain('Syncs progress across devices and lets you publish courses.');
  expect(guestApproval).toContain('class="or-divider"');
  expect(guestApproval).toContain('Connect as guest');
  expect(guestApproval).toContain('Guests can study and save drafts on this browser.');
  expect(guestApproval).not.toContain('Sign in or create an account with Google');
  expect(guestApproval).not.toContain('A first sign-in creates your account.');
  expect(guestApproval).not.toContain('Try asking once connected');
  expect(visibleText(guestApproval)).not.toMatch(/[:—]/);

  const session = await signInWithTestGoogle(googleApp, google, 'consent-learner');
  const [signedInUser] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.googleSubject, 'consent-learner'));
  if (signedInUser) userIds.push(signedInUser.id);
  const signedInConsent = await googleApp.request(`${origin}/api/mcp/oauth/authorize?${params}`, {
    headers: { cookie: session },
  });
  expect(signedInConsent.status).toBe(200);
  const signedInPage = await signedInConsent.text();
  const signedInApproval = approvalSection(signedInPage);
  expect(signedInApproval).toContain('Signed in as <strong>');
  expect(signedInApproval).toContain('>Connect</button>');
  expect(signedInApproval).not.toContain('Connect as guest');
  expect(signedInApproval).not.toContain('id="connector-google"');
  expect(signedInApproval).not.toContain('class="or-divider"');
  expect(signedInApproval).not.toContain('Guests can study and save drafts on this browser.');
  expect(signedInApproval).not.toContain('Try asking once connected');
  expect(visibleText(signedInApproval)).not.toMatch(/[:—]/);
  for (const [index, prompt] of starterPrompts.entries()) {
    expect(signedInPage).toContain(`id="connected-prompt-${index}">${prompt}</span>`);
  }
  expect(signedInPage.match(/Copy prompt/g)).toHaveLength(starterPrompts.length);
});
