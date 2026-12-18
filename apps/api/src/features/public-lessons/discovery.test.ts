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
  });
}

test('the root protected-resource URL is JSON and unknown well-known paths are JSON 404s', async () => {
  const server = await app();
  const root = await server.request('http://localhost/.well-known/oauth-protected-resource');
  expect(root.status).toBe(200);
  expect(root.headers.get('content-type')).toContain('application/json');
  expect(await root.json()).toMatchObject({
    resource: 'http://localhost/api/mcp/study',
    authorization_servers: ['http://localhost'],
    scopes_supported: ['study'],
    bearer_methods_supported: ['header'],
  });
  const pathSpecific = await server.request(
    'http://localhost/.well-known/oauth-protected-resource/api/mcp/study',
  );
  expect(pathSpecific.status).toBe(200);
  expect(await pathSpecific.json()).toEqual(
    await (await server.request('http://localhost/.well-known/oauth-protected-resource')).json(),
  );
  const missing = await server.request('http://localhost/.well-known/not-a-real-resource');
  const missingBody = await missing.text();
  expect(missing.status).toBe(404);
  expect(missing.headers.get('content-type')).toContain('application/json');
  expect(JSON.parse(missingBody)).toEqual({ error: 'Not found' });
  expect(missingBody).not.toContain('<');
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
    const missing = await toolError(client, 'save_skill_diagnostic');
    expect(missing).toContain('Available tools include');
    expect(missing).toContain('sign_up');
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
    '/.well-known/:path*',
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
