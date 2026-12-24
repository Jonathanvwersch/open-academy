import { expect, test } from 'vitest';
import { createApp } from '../../app.js';
import { loadContent } from '../../content/load.js';
import type { Database } from '../../db/client.js';

const fixture = loadContent('tests/fixtures/content');
const db = {} as Database;
const url = 'http://localhost/.well-known/mcp-registry-auth';
const proof = 'v=MCPv1; k=ed25519; p=Sk8d0KgyqcqEYJM7o61RLiA8pTMu1aUCVk0hItubxiU=';

test('the MCP registry domain proof is served as exact plain text', async () => {
  const server = createApp({
    db,
    content: await fixture,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const response = await server.request(url);
  expect(response.status).toBe(200);
  expect(response.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
  expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
  expect(await response.text()).toBe(proof);

  const head = await server.request(url, { method: 'HEAD' });
  expect(head.status).toBe(200);
  expect(await head.text()).toBe('');

  for (const method of ['POST', 'OPTIONS']) {
    const disallowed = await server.request(url, { method });
    expect(disallowed.status, method).toBe(404);
  }

  const trailing = await server.request(`${url}/`);
  expect(trailing.status).toBe(404);
});
