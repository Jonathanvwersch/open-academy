import { Hono } from 'hono';
import { afterEach, expect, test, vi } from 'vitest';
import { env } from '../../config.js';
import { requestIp } from './routes.js';

const app = new Hono().get('/', (context) => context.text(requestIp(context)));
const spoofed = {
  'x-forwarded-for': '192.0.2.1, 192.0.2.2',
  'x-real-ip': '192.0.2.3',
  'x-vercel-forwarded-for': '192.0.2.4',
};

async function ip(headers: Record<string, string>, remoteAddress?: string) {
  const response = await app.request('/', { headers }, { incoming: { socket: { remoteAddress } } });
  return response.text();
}

afterEach(() => vi.unstubAllEnvs());

test('Vercel uses only a single platform IP and never selects a list entry', async () => {
  vi.stubEnv('VERCEL', '1');
  expect(await ip(spoofed)).toBe('192.0.2.4');
  expect(await ip({ ...spoofed, 'x-vercel-forwarded-for': '2001:db8::1' })).toBe('2001:db8::1');
  for (const invalid of ['', 'invalid', '192.0.2.5, 192.0.2.4']) {
    expect(await ip({ ...spoofed, 'x-vercel-forwarded-for': invalid })).toBe('unknown');
  }
  expect(await ip({ 'x-forwarded-for': '192.0.2.6' }, '::ffff:127.0.0.1')).toBe('127.0.0.1');
});

test('direct peers cannot supply an IP and a configured proxy must replace the entire list', async () => {
  vi.stubEnv('VERCEL', undefined);
  const previous = env.ACADEMY_TRUSTED_PROXY;
  env.ACADEMY_TRUSTED_PROXY = '127.0.0.1';
  try {
    const single = { ...spoofed, 'x-forwarded-for': '192.0.2.1' };
    expect(await ip(single)).toBe('unknown');
    expect(await ip(single, '192.0.2.10')).toBe('192.0.2.10');
    expect(await ip(single, '127.0.0.1')).toBe('192.0.2.1');
    expect(await ip(spoofed, '127.0.0.1')).toBe('127.0.0.1');
  } finally {
    env.ACADEMY_TRUSTED_PROXY = previous;
  }
});
