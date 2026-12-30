import { afterEach, expect, test, vi } from 'vitest';
import { createApp } from '../../app.js';
import { loadContent } from '../../content/load.js';
import type { Database } from '../../db/client.js';
import { createMcpNoise } from '../mcp-noise.js';
import { trackMcpRequest } from './mcp-telemetry.js';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const demo = { ttlHours: 24 };
const auth = { clientId: 'test', verify: vi.fn() };
const content = loadContent('tests/fixtures/content');

function probe(method: string, agent = 'Cursor/1.0.0') {
  return {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      'user-agent': agent,
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: method.startsWith('notifications/') ? undefined : 1,
      method,
      params:
        method === 'initialize'
          ? {
              protocolVersion: '2025-06-18',
              capabilities: {},
              clientInfo: { name: 'Cursor', version: '1' },
            }
          : {},
    }),
  };
}

test('anonymous probes never access the database, including through middleware', async () => {
  const access = vi.fn();
  const db = new Proxy({} as Database, { get: access });
  const app = createApp({ db, content: await content, demo, auth });
  for (const method of [
    'initialize',
    'server/discover',
    'tools/list',
    'ping',
    'notifications/initialized',
  ]) {
    const study = await app.request('/api/mcp/study', probe(method));
    expect(study.status).toBe(401);
    expect(study.headers.get('www-authenticate')).toContain('Bearer');
    const guest = await app.request('/api/mcp', probe(method));
    expect(guest.status).toBe(method.startsWith('notifications/') ? 202 : 200);
  }
  const discovery = probe('server/discover');
  const returning = await app.request('/api/mcp', {
    ...discovery,
    headers: { ...discovery.headers, cookie: `academy_demo=${crypto.randomUUID()}` },
  });
  expect(returning.status).toBe(200);
  for (const agent of ['mCpBeAt/1', 'HOSTEDMCPBOT']) {
    const guest = await app.request('/api/mcp', probe('unknown', agent));
    expect(guest.status).toBe(200);
    expect((await app.request('/api/mcp/study', probe('initialize', agent))).status).toBe(401);
  }
  const malformed = probe('initialize');
  expect(
    (
      await app.request('/api/mcp/study', {
        ...malformed,
        headers: { ...malformed.headers, authorization: 'Bearer invalid' },
      })
    ).status,
  ).toBe(401);
  expect((await app.request('/api/mcp')).status).toBe(405);
  expect((await app.request('/api/mcp/oauth/authorize')).status).toBe(400);
  expect(
    (await app.request('/api/auth/me', { headers: { cookie: 'academy_session=invalid' } })).status,
  ).toBe(200);
  expect(access).not.toHaveBeenCalled();
});

test('both endpoints count unauthenticated 401s even if the public handler rejects a request', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const noise = createMcpNoise();
  const insert = vi.fn();
  const db = { insert } as unknown as Database;
  const start = new Date();
  for (const endpoint of ['public', 'study'] as const) {
    for (const method of ['initialize', 'server/discover']) {
      await trackMcpRequest(
        db,
        new Request('http://localhost/api/mcp', probe(method)),
        endpoint,
        async () => ({ response: new Response(null, { status: 401 }) }),
        { noise },
      );
    }
  }
  expect(insert).not.toHaveBeenCalled();
  expect(noise.snapshot(start, start).unauthorized401s).toBe(4);
  vi.setSystemTime(+start + 86400000);
  expect(noise.snapshot(start, new Date()).unauthorized401s).toBe(0);
});

test('health shares concurrent checks, expires success and retries after a 500', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const execute = vi.fn().mockResolvedValue([]);
  const app = createApp({ db: { execute } as unknown as Database, demo, auth });
  const health = () =>
    app.request('/api/health', { headers: { cookie: `academy_session=${'a'.repeat(43)}` } });
  const start = Date.now();
  for (const response of await Promise.all([health(), health()])) {
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, db: true });
  }
  vi.setSystemTime(start + 59_999);
  expect((await health()).status).toBe(200);
  expect(execute).toHaveBeenCalledTimes(1);
  vi.setSystemTime(start + 60_000);
  execute.mockRejectedValueOnce(new Error('offline'));
  expect((await health()).status).toBe(500);
  expect(execute).toHaveBeenCalledTimes(2);
  expect(await (await health()).json()).toEqual({ ok: true, db: true });
  expect(execute).toHaveBeenCalledTimes(3);
});

test('monitor traffic consumes the same public request budget', async () => {
  const access = vi.fn();
  const db = new Proxy({} as Database, { get: access });
  const app = createApp({ db, content: await content, demo, authClock: () => new Date(1) });
  const headers = { 'user-agent': 'mcpbeat' };
  for (let i = 0; i < 180; i++) {
    expect((await app.request('/api/mcp', { headers })).status).toBe(405);
  }
  expect((await app.request('/api/mcp', probe('ping', 'HostedMCPBot'))).status).toBe(429);
  expect((await app.request('/api/mcp', probe('ping'))).status).toBe(429);
  expect(access).not.toHaveBeenCalled();
});
