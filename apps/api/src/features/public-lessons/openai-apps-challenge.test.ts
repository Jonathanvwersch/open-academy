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
