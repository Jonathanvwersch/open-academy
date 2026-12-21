import { readFileSync } from 'node:fs';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { expect, test, vi } from 'vitest';
import { createApp } from '../../app.js';
import { envSchema, openaiAppsChallengeWarning } from '../../config.js';
import { loadContent } from '../../content/load.js';
import type { Database } from '../../db/client.js';

const fixture = loadContent('tests/fixtures/content');
const db = {} as Database;

async function app() {
  return createApp({
    db,
    content: await fixture,
    demo: { ttlHours: 24 },
    tutorProvider: null,
    openaiAppsChallenge: null,
  });
}

const challenge = 'synthetic-openai-apps-challenge-placeholder-token';

test('the OpenAI apps challenge is served as exact plain text when configured', async () => {
  const server = createApp({
    db,
    content: await fixture,
    demo: { ttlHours: 24 },
    tutorProvider: null,
    openaiAppsChallenge: `  ${challenge}  `,
  });
  const url = 'http://localhost/.well-known/openai-apps-challenge';
  const response = await server.request(url);
  expect(response.status).toBe(200);
  expect(response.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
  expect(response.headers.get('Cache-Control')).toBe('no-store');
  expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
  expect(await response.text()).toBe(challenge);

  const head = await server.request(url, { method: 'HEAD' });
  expect(head.status).toBe(200);
  expect(head.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
  expect(head.headers.get('Cache-Control')).toBe('no-store');
  expect(head.headers.get('X-Content-Type-Options')).toBe('nosniff');
  expect(await head.text()).toBe('');

  for (const method of ['POST', 'OPTIONS']) {
    const disallowed = await server.request(url, { method });
    expect(disallowed.status, method).toBe(404);
    expect(await disallowed.json()).toEqual({ error: 'Not found' });
  }

  for (const path of ['/.well-known/openai-apps-challenge/', '/.well-known/not-a-real-resource']) {
    const unknown = await server.request(`http://localhost${path}`);
    expect(unknown.status, path).toBe(404);
    expect(await unknown.json()).toEqual({ error: 'Not found' });
  }
});

test('the OpenAI apps challenge is a JSON 404 when not configured or invalid', async () => {
  const response = await (await app()).request(
    'http://localhost/.well-known/openai-apps-challenge',
  );
  expect(response.status).toBe(404);
  expect(await response.json()).toEqual({ error: 'Not found' });

  for (const invalid of ['', '   ', 'synthetic token', 'line1\nline2']) {
    const server = createApp({
      db,
      content: await fixture,
      demo: { ttlHours: 24 },
      tutorProvider: null,
      openaiAppsChallenge: invalid,
    });
    const res = await server.request('http://localhost/.well-known/openai-apps-challenge');
    expect(res.status, JSON.stringify(invalid)).toBe(404);
    expect(await res.json()).toEqual({ error: 'Not found' });
  }
});

const invalidChallenges = [
  'synthetic token',
  'line1\nline2',
  'line1\rline2',
  'bad\u0000token',
  'bad\u007ftoken',
  'caf\u00e9-token',
  'a'.repeat(513),
];

test('OPENAI_APPS_CHALLENGE env parsing normalizes blanks and keeps valid tokens without warning', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    expect(envSchema.parse({}).OPENAI_APPS_CHALLENGE).toBeUndefined();
    expect(envSchema.parse({ OPENAI_APPS_CHALLENGE: '' }).OPENAI_APPS_CHALLENGE).toBeUndefined();
    expect(
      envSchema.parse({ OPENAI_APPS_CHALLENGE: '   \t\n ' }).OPENAI_APPS_CHALLENGE,
    ).toBeUndefined();
    expect(envSchema.parse({ OPENAI_APPS_CHALLENGE: challenge }).OPENAI_APPS_CHALLENGE).toBe(
      challenge,
    );
    expect(
      envSchema.parse({ OPENAI_APPS_CHALLENGE: `  ${challenge}_123.+/=  ` }).OPENAI_APPS_CHALLENGE,
    ).toBe(`${challenge}_123.+/=`);
    expect(envSchema.parse({ OPENAI_APPS_CHALLENGE: 'a'.repeat(512) }).OPENAI_APPS_CHALLENGE).toBe(
      'a'.repeat(512),
    );
    expect(warn).not.toHaveBeenCalled();
  } finally {
    warn.mockRestore();
  }
});

test('invalid nonblank OPENAI_APPS_CHALLENGE disables the route with a warning instead of failing', () => {
  for (const bad of invalidChallenges) {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const parsed = envSchema.safeParse({ OPENAI_APPS_CHALLENGE: bad });
      expect(parsed.success, JSON.stringify(bad)).toBe(true);
      expect(parsed.data?.OPENAI_APPS_CHALLENGE, JSON.stringify(bad)).toBeUndefined();
      expect(warn, JSON.stringify(bad)).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(openaiAppsChallengeWarning);
      expect(String(warn.mock.calls[0]?.[0])).not.toContain(bad);
    } finally {
      warn.mockRestore();
    }
  }
});

test('an invalid OPENAI_APPS_CHALLENGE env var loads the app, warns, and serves a JSON 404', async () => {
  for (const bad of ['synthetic token', 'line1\nline2', 'a'.repeat(513)]) {
    vi.stubEnv('OPENAI_APPS_CHALLENGE', bad);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      vi.resetModules();
      const { createApp: createEnvApp } = await import('../../app.js');
      expect(warn, JSON.stringify(bad)).toHaveBeenCalledWith(openaiAppsChallengeWarning);
      const server = createEnvApp({
        db,
        content: await fixture,
        demo: { ttlHours: 24 },
        tutorProvider: null,
      });
      const response = await server.request('http://localhost/.well-known/openai-apps-challenge');
      expect(response.status, JSON.stringify(bad)).toBe(404);
      expect(await response.json()).toEqual({ error: 'Not found' });
    } finally {
      warn.mockRestore();
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  }
});

test('createApp serves OPENAI_APPS_CHALLENGE from process.env when deps omits it', async () => {
  vi.stubEnv('OPENAI_APPS_CHALLENGE', `  ${challenge}  `);
  try {
    vi.resetModules();
    const { createApp: createEnvApp } = await import('../../app.js');
    const server = createEnvApp({
      db,
      content: await fixture,
      demo: { ttlHours: 24 },
      tutorProvider: null,
    });
    const response = await server.request('http://localhost/.well-known/openai-apps-challenge');
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(await response.text()).toBe(challenge);
  } finally {
    vi.unstubAllEnvs();
    vi.resetModules();
  }
});

async function withEnvApp<T>(
  value: string,
  run: (load: typeof import('../../app.js'), warn: ReturnType<typeof vi.spyOn>) => Promise<T>,
) {
  vi.stubEnv('OPENAI_APPS_CHALLENGE', value);
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    vi.resetModules();
    return await run(await import('../../app.js'), warn);
  } finally {
    warn.mockRestore();
    vi.unstubAllEnvs();
    vi.resetModules();
  }
}

const challengeUrl = 'http://localhost/.well-known/openai-apps-challenge';

test('omitted or undefined openaiAppsChallenge uses the ambient env; null disables it', async () => {
  await withEnvApp(challenge, async ({ createApp: createEnvApp }) => {
    const base = { db, content: await fixture, demo: { ttlHours: 24 }, tutorProvider: null };
    for (const [label, server] of [
      ['omitted', createEnvApp(base)],
      ['undefined', createEnvApp({ ...base, openaiAppsChallenge: undefined })],
    ] as const) {
      const response = await server.request(challengeUrl);
      expect(response.status, label).toBe(200);
      expect(await response.text(), label).toBe(challenge);
    }
    const disabled = await createEnvApp({ ...base, openaiAppsChallenge: null }).request(
      challengeUrl,
    );
    expect(disabled.status).toBe(404);
    expect(await disabled.json()).toEqual({ error: 'Not found' });
  });
});

test('realistic synthetic challenge token formats are served exactly', async () => {
  const tokens = [
    'c3ludGhldGljLXRva2Vu_base64url-SAMPLE_0123',
    'c3ludGhldGljK3Rva2Vu/YmFzZTY0+c2FtcGxl==',
    '0123456789abcdef0123456789abcdef',
    '123e4567-e89b-12d3-a456-426614174000',
    'eyJhbGciOiJub25lIn0.eyJzdWIiOiJzeW50aGV0aWMifQ.c2lnbmF0dXJl',
    'Z'.repeat(512),
  ];
  for (const token of tokens) {
    const server = createApp({
      db,
      content: await fixture,
      demo: { ttlHours: 24 },
      tutorProvider: null,
      openaiAppsChallenge: token,
    });
    for (const method of ['GET', 'HEAD']) {
      const response = await server.request(challengeUrl, { method });
      expect(response.status, token).toBe(200);
      expect(response.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
      expect(response.headers.get('Cache-Control')).toBe('no-store');
      expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
      expect(await response.text()).toBe(method === 'GET' ? token : '');
    }
  }
});

test('a malformed OPENAI_APPS_CHALLENGE env boots the API without leaking the token', async () => {
  for (const bad of ['secret-bad token', 'secret-line1\nline2', 'secret-ctl\u0001x']) {
    await withEnvApp(bad, async ({ createApp: createEnvApp }, warn) => {
      const server = createEnvApp({
        db,
        content: await fixture,
        demo: { ttlHours: 24 },
        tutorProvider: null,
      });
      expect(warn, JSON.stringify(bad)).toHaveBeenCalledTimes(1);
      const message = String(warn.mock.calls[0]?.[0]);
      expect(message).not.toContain(bad);
      expect(message).not.toContain('secret-');

      const response = await server.request(challengeUrl);
      expect(response.status).toBe(404);
      const body = await response.text();
      expect(JSON.parse(body)).toEqual({ error: 'Not found' });
      expect(body).not.toContain('secret-');
      for (const [, header] of response.headers) expect(header).not.toContain('secret-');

      const other = await server.request('http://localhost/.well-known/oauth-protected-resource');
      expect(other.status).toBe(200);
    });
  }
});

test('the root protected-resource URL is JSON and unknown well-known paths are JSON 404s', async () => {
  const server = await app();
  const root = await server.request('http://localhost/.well-known/oauth-protected-resource');
  expect(root.status).toBe(200);
  expect(root.headers.get('content-type')).toContain('application/json');
  expect(root.headers.get('access-control-allow-origin')).toBe('*');
  const rootJson = await root.json();
  expect(rootJson).toMatchObject({
    resource: 'http://localhost/api/mcp/study',
    authorization_servers: ['http://localhost'],
    scopes_supported: ['study'],
    bearer_methods_supported: ['header'],
  });
  for (const path of [
    '/.well-known/oauth-protected-resource/',
    '/.well-known/oauth-protected-resource/api/mcp/study',
    '/.well-known/oauth-protected-resource/api/mcp/study/',
  ]) {
    const response = await server.request(`http://localhost${path}`);
    expect(response.status, path).toBe(200);
    expect(response.headers.get('content-type'), path).toContain('application/json');
    expect(await response.json()).toEqual(rootJson);
  }
  const authServer = await server.request(
    'http://localhost/.well-known/oauth-authorization-server',
  );
  expect(authServer.status).toBe(200);
  expect(authServer.headers.get('access-control-allow-origin')).toBe('*');
  const authServerSlash = await server.request(
    'http://localhost/.well-known/oauth-authorization-server/',
  );
  expect(authServerSlash.status).toBe(200);
  expect(authServerSlash.headers.get('content-type')).toContain('application/json');
  expect(await authServerSlash.json()).toEqual(await authServer.json());
  for (const path of [
    '/.well-known',
    '/.well-known/',
    '/.well-known/not-a-real-resource',
    '/.well-known/not-a-real-resource/',
  ]) {
    const missing = await server.request(`http://localhost${path}`);
    const missingBody = await missing.text();
    expect(missing.status, path).toBe(404);
    expect(missing.headers.get('content-type'), path).toContain('application/json');
    expect(JSON.parse(missingBody)).toEqual({ error: 'Not found' });
    expect(missingBody).not.toContain('<');
  }
});

test('well-known discovery answers CORS preflight and MCP methods match Allow', async () => {
  const server = await app();
  for (const path of [
    '/.well-known/oauth-protected-resource',
    '/.well-known/oauth-protected-resource/',
    '/.well-known/oauth-protected-resource/api/mcp/study',
    '/.well-known/oauth-protected-resource/api/mcp/study/',
    '/.well-known/oauth-authorization-server',
    '/.well-known/oauth-authorization-server/',
  ]) {
    const response = await server.request(`http://localhost${path}`, { method: 'OPTIONS' });
    expect(response.status, path).toBe(204);
    expect(response.headers.get('access-control-allow-origin'), path).toBe('*');
    expect(response.headers.get('access-control-allow-methods'), path).toBe('GET, HEAD, OPTIONS');
  }
  const unknown = await server.request('http://localhost/.well-known/not-a-real-resource', {
    method: 'OPTIONS',
  });
  expect(unknown.status).toBe(404);
  expect(unknown.headers.get('content-type')).toContain('application/json');
  for (const method of ['GET', 'DELETE']) {
    const response = await server.request('http://localhost/api/mcp', { method });
    expect(response.status, `${method} /api/mcp`).toBe(405);
    expect(response.headers.get('allow'), `${method} /api/mcp`).toBe('POST');
    expect(response.headers.get('access-control-allow-methods'), `${method} /api/mcp`).toBe(
      'POST, OPTIONS',
    );
    const study = await server.request('http://localhost/api/mcp/study', { method });
    expect(study.status, `${method} /api/mcp/study`).toBe(401);
    expect(study.headers.get('access-control-allow-methods'), `${method} /api/mcp/study`).toBe(
      'POST, OPTIONS',
    );
  }
});

test('MCP endpoints allow cross-origin browser clients while cookie routes stay protected', async () => {
  const server = await app();
  const browserOrigin = 'https://claude.ai';
  for (const path of ['/api/mcp', '/api/mcp/', '/api/mcp/study', '/api/mcp/study/']) {
    const preflight = await server.request(`http://localhost${path}`, {
      method: 'OPTIONS',
      headers: {
        Origin: browserOrigin,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'content-type, authorization, mcp-protocol-version',
      },
    });
    expect(preflight.status, path).toBe(204);
    expect(preflight.headers.get('access-control-allow-origin')).toBe('*');
    expect(preflight.headers.get('access-control-allow-methods')).toBe('POST, OPTIONS');
    expect(preflight.headers.get('access-control-allow-headers')).toContain('Authorization');
    expect(preflight.headers.get('access-control-expose-headers')).toContain('WWW-Authenticate');
    expect(preflight.headers.get('access-control-allow-credentials')).toBeNull();
  }
  const initBody = JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'browser-mcp-test', version: '1.0' },
    },
  });
  const guestPost = await server.request('http://localhost/api/mcp', {
    method: 'POST',
    headers: {
      Origin: browserOrigin,
      'Sec-Fetch-Site': 'cross-site',
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
    },
    body: initBody,
  });
  expect(guestPost.status).toBe(200);
  expect(guestPost.headers.get('access-control-allow-origin')).toBe('*');
  expect(guestPost.headers.get('set-cookie')).toBeNull();
  expect(await guestPost.text()).toContain('open-academy');

  const studyPost = await server.request('http://localhost/api/mcp/study', {
    method: 'POST',
    headers: {
      Origin: browserOrigin,
      'Sec-Fetch-Site': 'cross-site',
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
    },
    body: initBody,
  });
  expect(studyPost.status).toBe(401);
  expect(studyPost.headers.get('access-control-allow-origin')).toBe('*');
  expect(studyPost.headers.get('access-control-expose-headers')).toContain('WWW-Authenticate');
  expect(studyPost.headers.get('www-authenticate')).toContain('oauth-protected-resource');

  const cookieRoute = await server.request('http://localhost/api/auth/logout', {
    method: 'POST',
    headers: {
      Origin: browserOrigin,
      'Sec-Fetch-Site': 'cross-site',
      'content-type': 'application/json',
    },
    body: '{}',
  });
  expect(cookieRoute.status).toBe(403);
  expect(cookieRoute.headers.get('access-control-allow-origin')).toBeNull();
});

test('trailing slashes on the MCP endpoints reach the handler', async () => {
  const server = await app();
  const body = JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'slash-test', version: '1.0' },
    },
  });
  const headers = {
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
  };
  const guest = await server.request('http://localhost/api/mcp/', {
    method: 'POST',
    headers,
    body,
  });
  expect(guest.status).not.toBe(405);
  expect(await guest.text()).toContain('open-academy');
  const study = await server.request('http://localhost/api/mcp/study/', {
    method: 'POST',
    headers,
    body,
  });
  expect(study.status).toBe(401);
  expect(study.headers.get('content-type')).toContain('application/json');
});

test('an unknown tool name includes a close match or the available tools', async () => {
  const server = await app();
  const client = new Client({ name: 'unknown-tool-test', version: '1.0' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL('http://localhost/api/mcp'), {
      fetch: async (input, init) => server.fetch(new Request(input, init)),
    }),
  );
  try {
    const message = await toolError(client, 'list_course');
    expect(message).toContain('list_courses');
    expect(message).toContain('Closest matches');
    const listedTools = (await client.listTools()).tools.map((tool) => tool.name);
    const missing = await toolError(client, 'save_skill_diagnostic');
    expect(missing).toContain('Available tools include');
    expect(missing).toContain('sign_up');
    expect(missing).toContain('send_feedback');
    for (const name of listedTools) {
      expect(missing).toContain(name);
    }
  } finally {
    await client.close();
  }
});

test('hosting sends well-known paths and MCP trailing slashes to the API', () => {
  const config = JSON.parse(
    readFileSync(new URL('../../../../../vercel.json', import.meta.url), 'utf8'),
  ) as {
    rewrites: Array<{ source: string; destination: string }>;
  };
  const sources = config.rewrites.map((rewrite) => rewrite.source);
  for (const source of [
    '/.well-known/oauth-protected-resource',
    '/.well-known/oauth-protected-resource/',
    '/.well-known/oauth-authorization-server/',
    '/.well-known/',
    '/.well-known/:path*',
    '/.well-known/(.*)',
    '/api/mcp/',
    '/api/mcp/study/',
  ]) {
    expect(sources).toContain(source);
    expect(config.rewrites.find((rewrite) => rewrite.source === source)?.destination).toBe('/api');
  }
  const wildcard = sources.indexOf('/.well-known/:path*');
  const spa = sources.findIndex((source) => source.includes('index.html') || source === '/(.*)');
  expect(wildcard).toBeGreaterThan(-1);
  expect(spa).toBeGreaterThan(wildcard);
});

async function toolError(client: Client, name: string) {
  try {
    const result = await client.callTool({ name, arguments: {} });
    return JSON.stringify(result);
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}
