import { readFileSync } from 'node:fs';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { expect, test } from 'vitest';
import { createApp } from '../../app.js';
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
    redirects: Array<{ source: string; destination: string; permanent?: boolean }>;
    rewrites: Array<{ source: string; destination: string }>;
  };
  for (const source of ['/privacy-policy', '/privacy-policy/']) {
    expect(config.redirects.find((redirect) => redirect.source === source)).toEqual({
      source,
      destination: '/connector/privacy.html',
      permanent: true,
    });
  }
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
