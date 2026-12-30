import { expect, test } from 'vitest';
import type { Database } from '../../db/client.js';
import { sanitizeMcpPayload } from './mcp-payload.js';
import type { McpEndpoint } from './mcp-telemetry.js';
import { trackMcpRequest } from './mcp-telemetry.js';

function recordingDb() {
  const inserted: Array<Record<string, unknown>[]> = [];
  const db = {
    insert: () => ({
      values: async (rows: Record<string, unknown>[]) => {
        inserted.push(rows);
      },
    }),
  } as unknown as Database;
  return { db, inserted };
}

function request(body: unknown) {
  return new Request('http://localhost/api/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

test('keeps ordinary tool arguments and redacts nested secrets', () => {
  const jwt =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcdefghij1234567890';
  const lesson = 'Vectors compare measurements.';
  expect(
    sanitizeMcpPayload({
      name: 'read_lesson',
      arguments: { lessonId: 'vectors', note: lesson },
    }),
  ).toEqual({
    name: 'read_lesson',
    arguments: { lessonId: 'vectors', note: lesson },
  });
  expect(
    sanitizeMcpPayload({
      arguments: {
        note: `login bearer ${jwt} then stop`,
        nested: {
          access_token: 'raw-token',
          apiKey: 'sk-proj-abcdefghijklmnopqrstuvwxyz',
          refreshToken: { value: 'again' },
          ok: true,
        },
        password: 'hunter2',
        cookie: 'session=abc',
        secret: 'hidden',
        authorization: 'Bearer night-token',
        github: 'ghp_abcdefghijklmnopqrstuvwxyz',
        pat: 'github_pat_abcdefghijklmnopqrstuvwxyz',
        slack: 'xoxb-1234567890-abcdefghij',
      },
    }),
  ).toEqual({
    arguments: {
      note: 'login bearer [redacted] then stop',
      nested: {
        access_token: '[redacted]',
        apiKey: '[redacted]',
        refreshToken: '[redacted]',
        ok: true,
      },
      password: '[redacted]',
      cookie: '[redacted]',
      secret: '[redacted]',
      authorization: '[redacted]',
      github: '[redacted]',
      pat: '[redacted]',
      slack: '[redacted]',
    },
  });
});

test('truncates huge strings and keeps the serialized payload under 32 KB', () => {
  const huge = 'm'.repeat(9_000);
  expect(sanitizeMcpPayload(huge)).toBe(`${'m'.repeat(8_000)}[truncated]`);
  const wide = Object.fromEntries(
    Array.from({ length: 20 }, (_, index) => [`field${index}`, 'n'.repeat(3_000)]),
  );
  const capped = sanitizeMcpPayload(wide);
  const encoded = JSON.stringify(capped);
  expect(encoded.length).toBeLessThanOrEqual(32 * 1024);
  expect(encoded).toContain('[truncated]');
  expect(encoded).not.toContain('n'.repeat(3_000));
});

test('stores full params and responses for retained calls on both endpoints', async () => {
  const { db, inserted } = recordingDb();
  const methods = [
    {
      method: 'initialize',
      params: { protocolVersion: '2025-06-18', clientInfo: { name: 'Cursor' }, capabilities: {} },
    },
    { method: 'tools/call', params: { name: 'read_lesson', arguments: { lessonId: 'vectors' } } },
    { method: 'tools/list', params: {} },
    { method: 'prompts/get', params: { name: 'lesson' } },
    { method: 'resources/read', params: { uri: 'academy://lessons/vectors' } },
  ];
  for (const endpoint of ['public', 'study'] as const satisfies readonly McpEndpoint[]) {
    for (const call of methods) {
      const id = `${endpoint}-${call.method}`;
      await trackMcpRequest(
        db,
        request({ jsonrpc: '2.0', id, method: call.method, params: call.params }),
        endpoint,
        async () => ({
          actor:
            endpoint === 'study'
              ? { id: 'user-1', grant: 'grant-1', clientName: 'Cursor' }
              : undefined,
          response: Response.json({ jsonrpc: '2.0', id, result: { ok: call.method } }),
        }),
      );
    }
  }
  const retainedPublic = methods.filter(
    ({ method }) => !['initialize', 'tools/list'].includes(method),
  );
  const retained = [...retainedPublic, ...methods.filter((call) => call.method !== 'tools/list')];
  expect(inserted).toHaveLength(retained.length);
  for (const [index, row] of inserted.entries()) {
    const call = retained[index];
    expect(row[0]).toMatchObject({
      endpoint: index < retainedPublic.length ? 'public' : 'study',
      rpcMethod: call?.method,
      requestParams: call?.params,
      responseBody: { jsonrpc: '2.0', result: { ok: call?.method } },
    });
  }
});

test('skips payload storage for unauthenticated 401 and 405 scanner noise', async () => {
  const { db, inserted } = recordingDb();
  const secret = 'ghp_abcdefghijklmnopqrstuvwxyz';
  const body = {
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: { name: 'read_lesson', arguments: { lessonId: 'vectors', token: secret } },
  };
  for (const status of [401, 405]) {
    await trackMcpRequest(db, request(body), 'study', async () => ({
      response: Response.json({ error: 'nope', token: secret }, { status }),
    }));
  }
  await trackMcpRequest(db, request(body), 'study', async () => ({
    actor: { id: 'user-1', grant: 'grant-1', clientName: 'Cursor' },
    response: Response.json({ error: 'expired', token: secret }, { status: 401 }),
  }));
  expect(inserted).toHaveLength(2);
  expect(inserted[0]?.[0]).toMatchObject({ status: 405, requestParams: null, responseBody: null });
  expect(JSON.stringify(inserted)).not.toContain(secret);
  expect(inserted[1]?.[0]).toMatchObject({
    status: 401,
    requestParams: {
      name: 'read_lesson',
      arguments: { lessonId: 'vectors', token: '[redacted]' },
    },
    responseBody: { error: 'expired', token: '[redacted]' },
  });
});

test('reads a JSON-RPC frame out of a server-sent event response', async () => {
  const { db, inserted } = recordingDb();
  const payload = { jsonrpc: '2.0', id: 4, result: { content: [{ type: 'text', text: 'ok' }] } };
  await trackMcpRequest(
    db,
    request({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'list_courses' } }),
    'public',
    async () => ({
      response: new Response(`event: message\ndata: ${JSON.stringify(payload)}\n\n`, {
        headers: { 'content-type': 'text/event-stream' },
      }),
    }),
  );
  expect(inserted[0]?.[0]?.responseBody).toEqual(payload);
});

test('cleans nested JSON keys and values before redaction and preserves ordinary Unicode', () => {
  const unsafe = '\0\u0001\u000b\u001f\u007f\u0085\u009f\u202a\u202e\u2066\u2069\ud800';
  expect(
    sanitizeMcpPayload({
      [`arg${unsafe}`]: [
        { [`pass${unsafe}word`]: 'hidden', note: 'Be\0arer token' },
        `${unsafe}你好 🌱\t\r\n\udfff`,
        null,
        42,
      ],
    }),
  ).toEqual({
    arg: [{ password: '[redacted]', note: 'bearer [redacted]' }, '你好 🌱\t\r\n', null, 42],
  });
});

test('truncation cannot introduce a lone surrogate in a value or the fallback preview', () => {
  const prefix = 'x'.repeat(7999);
  expect(sanitizeMcpPayload(`${prefix}🌱`)).toBe(`${prefix}[truncated]`);
  const key = 'x'.repeat(32768 - '[truncated]'.length - 3) + '🌱'.repeat(100);
  const preview = sanitizeMcpPayload({ [key]: true });
  expect(typeof preview).toBe('string');
  expect(preview).not.toMatch(/\p{Cs}/u);
});

test('cleans telemetry columns and both JSON payloads without changing the RPC response', async () => {
  const { db, inserted } = recordingDb();
  const dirty = 'fuzz \0\u202e\ud800 unicode 843557';
  const clean = 'fuzz  unicode 843557';
  const error = { id: 1, error: { message: dirty, data: [{ [dirty]: dirty }] } };
  const response = await trackMcpRequest(
    db,
    request([
      {
        id: 1,
        method: 'tools/call',
        params: { name: 'send_feedback', arguments: { summary: dirty } },
      },
      { id: 2, method: 'initialize', params: { clientInfo: { name: dirty } } },
      { id: 3, method: dirty },
      { id: 4, method: 'tools/call', params: { name: dirty } },
    ]),
    'public',
    async () => ({ response: Response.json(error) }),
  );
  expect(await response.json()).toEqual(error);
  expect(inserted[0]).toMatchObject([
    {
      errorMessage: 'fuzz unicode 843557',
      requestParams: { arguments: { summary: clean } },
      responseBody: { error: { message: clean, data: [{ [clean]: clean }] } },
    },
    { clientName: clean },
    { rpcMethod: clean },
    { toolName: clean },
  ]);
});

test('redacts bearer separators and marks cleaned key collisions in requests and responses', async () => {
  const { db, inserted } = recordingDb();
  const message = 'Bearer\vopaque-example-credential Bearer\fother Be\0arer token';
  const data = [{ a: 1, 'a\u202e': 2, 'a\0': 3, ok: message }];
  await trackMcpRequest(
    db,
    request({ id: 1, method: 'tools/call', params: { arguments: { data } } }),
    'public',
    async () => ({ response: Response.json({ id: 1, error: { message, data } }) }),
  );
  const masked = 'bearer [redacted] bearer [redacted] bearer [redacted]';
  const cleaned = [{ a: '[key collision]', ok: masked }];
  expect(inserted[0]?.[0]).toMatchObject({
    requestParams: { arguments: { data: cleaned } },
    responseBody: { error: { message: masked, data: cleaned } },
    errorMessage: masked,
  });
});
