import { afterEach, expect, test, vi } from 'vitest';
import { createApp } from '../app.js';
import type { Database } from '../db/client.js';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function setup() {
  vi.useFakeTimers();
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const signal = vi.fn((_signal: AbortSignal) => Promise.resolve<unknown>([]));
  const db = { $client: () => ({ signal }) } as unknown as Database;
  const app = createApp({
    db,
    demo: { ttlHours: 24 },
    auth: { clientId: 'test', verify: vi.fn() },
  });
  const health = () =>
    app.request('/api/health', { headers: { cookie: `academy_session=${'a'.repeat(43)}` } });
  return { health, signal, warn };
}

test('concurrent requests share a cold start retry and cache success for 60 seconds', async () => {
  const { health, signal, warn } = setup();
  signal.mockRejectedValueOnce(new Error('cold'));
  const requests = Promise.all([health(), health()]);
  await vi.advanceTimersByTimeAsync(249);
  expect(signal).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  for (const response of await requests) {
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, db: true });
  }
  expect(warn).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(59_999);
  expect((await health()).status).toBe(200);
  expect(signal).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(1);
  expect((await health()).status).toBe(200);
  expect(signal).toHaveBeenCalledTimes(3);
});

test('persistent failure warns once and returns an uncached 503 without driver details', async () => {
  const { health, signal, warn } = setup();
  signal.mockRejectedValueOnce(new Error('offline')).mockRejectedValueOnce(new Error('private'));
  const requests = Promise.all([health(), health()]);
  await vi.advanceTimersByTimeAsync(250);
  for (const response of await requests) {
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ ok: false, db: false, reason: 'db_unavailable' });
  }
  expect(signal).toHaveBeenCalledTimes(2);
  expect(warn).toHaveBeenCalledExactlyOnceWith('Database health check failed after retry');
  expect((await health()).status).toBe(200);
  expect(signal).toHaveBeenCalledTimes(3);
});

test('each probe aborts after four seconds and late settlements cannot affect health', async () => {
  const { health, signal, warn } = setup();
  signal
    .mockImplementationOnce(
      () => new Promise((_, reject) => setTimeout(() => reject(new Error('late')), 9_000)),
    )
    .mockImplementationOnce(() => new Promise((resolve) => setTimeout(() => resolve([]), 5_000)));
  const request = health();
  await vi.advanceTimersByTimeAsync(3_999);
  expect(signal.mock.calls[0]?.[0].aborted).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  expect(signal.mock.calls[0]?.[0].aborted).toBe(true);
  await vi.advanceTimersByTimeAsync(4_249);
  expect(signal.mock.calls[1]?.[0].aborted).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  expect(signal.mock.calls[1]?.[0].aborted).toBe(true);
  expect((await request).status).toBe(503);
  await vi.advanceTimersByTimeAsync(1_000);
  expect(warn).toHaveBeenCalledTimes(1);
  expect((await health()).status).toBe(200);
  expect(signal).toHaveBeenCalledTimes(3);
});
