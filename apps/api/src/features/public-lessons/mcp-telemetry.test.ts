import { expect, test, vi } from 'vitest';
import type { Database } from '../../db/client.js';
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

function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request('http://localhost/api/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'user-agent': 'Cursor/1.0', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

test('records initialize, batch tool calls, and JSON-RPC or tool errors', async () => {
  const { db, inserted } = recordingDb();
  const response = await trackMcpRequest(
    db,
    request([
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: { clientInfo: { name: 'Cursor' } },
      },
      {
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: { name: 'list_courses', arguments: {} },
      },
      { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'read_lesson' } },
    ]),
    'public',
    async () => ({
      response: Response.json([
        { jsonrpc: '2.0', id: 1, result: { protocolVersion: '2025-06-18' } },
        { jsonrpc: '2.0', id: 2, result: { content: [{ type: 'text', text: '[]' }] } },
        {
          jsonrpc: '2.0',
          id: 3,
          result: { content: [{ type: 'text', text: 'missing' }], isError: true },
        },
      ]),
    }),
  );

  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject([{ id: 1 }, { id: 2 }, { id: 3 }]);
  expect(inserted).toHaveLength(1);
  expect(inserted[0]).toMatchObject([
    {
      endpoint: 'public',
      rpcMethod: 'initialize',
      toolName: null,
      clientName: 'Cursor',
      userAgent: 'Cursor/1.0',
      status: 200,
      isError: false,
      errorMessage: null,
      method: 'POST',
      userId: null,
      grantId: null,
    },
    {
      rpcMethod: 'tools/call',
      toolName: 'list_courses',
      clientName: null,
      isError: false,
      errorMessage: null,
    },
    { rpcMethod: 'tools/call', toolName: 'read_lesson', isError: true, errorMessage: 'missing' },
  ]);
  expect(inserted[0]?.[0]?.durationMs).toEqual(expect.any(Number));
  expect(inserted[0]?.[0]?.requestParams).toEqual({ clientInfo: { name: 'Cursor' } });
  expect(inserted[0]?.[0]?.responseBody).toEqual({
    jsonrpc: '2.0',
    id: 1,
    result: { protocolVersion: '2025-06-18' },
  });
  expect(inserted[0]?.[1]?.requestParams).toEqual({ name: 'list_courses', arguments: {} });
  expect(inserted[0]?.[2]?.responseBody).toMatchObject({
    id: 3,
    result: { isError: true },
  });
});

test('reads tool errors from a streamable HTTP event stream and keeps the body', async () => {
  const { db, inserted } = recordingDb();
  const payload = {
    jsonrpc: '2.0',
    id: 4,
    result: { content: [{ type: 'text', text: 'Unknown public lesson.' }], isError: true },
  };
  const response = await trackMcpRequest(
    db,
    request({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'read_lesson' } }),
    'study',
    async () => ({
      actor: { id: 'user-1', grant: 'grant-1', clientName: 'Claude' },
      response: new Response(`event: message\ndata: ${JSON.stringify(payload)}\n\n`, {
        headers: { 'content-type': 'text/event-stream' },
      }),
    }),
  );

  expect(await response.text()).toContain('"isError":true');
  expect(inserted[0]).toMatchObject([
    {
      endpoint: 'study',
      toolName: 'read_lesson',
      clientName: 'Claude',
      userId: 'user-1',
      grantId: 'grant-1',
      isError: true,
      errorMessage: 'Unknown public lesson.',
      status: 200,
      requestParams: { name: 'read_lesson' },
      responseBody: payload,
    },
  ]);
});

test('prefers the initialize client name and falls back to the OAuth client', async () => {
  const { db, inserted } = recordingDb();
  await trackMcpRequest(
    db,
    request({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { clientInfo: { name: 'Cursor' } },
    }),
    'study',
    async () => ({
      actor: { id: 'user-1', grant: 'grant-1', clientName: 'oauth-client' },
      response: Response.json({ jsonrpc: '2.0', id: 1, result: {} }),
    }),
  );
  await trackMcpRequest(
    db,
    request({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
    'study',
    async () => ({
      actor: { id: 'user-1', grant: 'grant-1', clientName: 'oauth-client' },
      response: Response.json({ jsonrpc: '2.0', id: 2, result: { tools: [] } }),
    }),
  );

  expect(inserted[0]?.[0]).toMatchObject({ clientName: 'Cursor' });
  expect(inserted[1]?.[0]).toMatchObject({ rpcMethod: 'tools/list', clientName: 'oauth-client' });
});

test('records unauthorized requests, unlabeled RPC errors, and caps large batches', async () => {
  const { db, inserted } = recordingDb();
  const denied = await trackMcpRequest(
    db,
    new Request('http://localhost/api/mcp/study', {
      headers: { 'user-agent': 'python-requests/2' },
    }),
    'study',
    async () => ({
      response: Response.json({ error: 'Connect your learner to study.' }, { status: 401 }),
    }),
  );
  expect(denied.status).toBe(401);
  expect(inserted[0]).toMatchObject([
    {
      endpoint: 'study',
      rpcMethod: null,
      userAgent: 'python-requests/2',
      status: 401,
      isError: true,
      errorMessage: 'Connect your learner to study.',
      method: 'GET',
      requestParams: null,
      responseBody: null,
    },
  ]);

  await trackMcpRequest(db, request('not-json'), 'public', async () => ({
    response: Response.json(
      { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } },
      { status: 400 },
    ),
  }));
  expect(inserted[1]?.[0]).toMatchObject({
    rpcMethod: null,
    status: 400,
    isError: true,
    errorMessage: 'Parse error',
  });

  const batch = Array.from({ length: 40 }, (_, index) => ({
    jsonrpc: '2.0',
    id: index + 1,
    method: 'tools/call',
    params: { name: `tool-${index}` },
  }));
  await trackMcpRequest(db, request(batch), 'public', async () => ({
    response: Response.json({
      jsonrpc: '2.0',
      id: null,
      error: { code: -32600, message: 'Invalid' },
    }),
  }));
  expect(inserted[2]).toHaveLength(32);
  expect(inserted[2]?.every((row) => row.isError === true && row.errorMessage === 'Invalid')).toBe(
    true,
  );
  expect(inserted[2]?.[0]).toMatchObject({ toolName: 'tool-0' });
  expect(inserted[2]?.[31]).toMatchObject({ toolName: 'tool-31' });
});

test('a telemetry insert failure is logged and does not change the MCP response', async () => {
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const throwing = {
      insert() {
        throw new Error('database unavailable');
      },
    } as unknown as Database;
    const failed = await trackMcpRequest(
      throwing,
      request({ method: 'tools/list' }),
      'public',
      async () => ({
        response: Response.json({ ok: true }),
      }),
    );
    expect(failed.status).toBe(200);
    expect(await failed.json()).toEqual({ ok: true });

    const rejecting = {
      insert: () => ({ values: () => Promise.reject(new Error('insert failed')) }),
    } as unknown as Database;
    const rejected = await trackMcpRequest(
      rejecting,
      request({ method: 'tools/list' }),
      'public',
      async () => ({
        response: new Response('still here', { status: 202 }),
      }),
    );
    expect(rejected.status).toBe(202);
    expect(await rejected.text()).toBe('still here');
    expect(spy.mock.calls.map((call) => call.slice(0, 2))).toEqual([
      ['mcp telemetry insert failed', 'database unavailable'],
      ['mcp telemetry insert failed', 'insert failed'],
    ]);
  } finally {
    spy.mockRestore();
  }
});

test('stores a short tool or JSON-RPC reason without request arguments or payload fields', async () => {
  const { db, inserted } = recordingDb();
  const secret = 'do-not-store-learner-answer';
  await trackMcpRequest(
    db,
    request({
      jsonrpc: '2.0',
      id: 7,
      method: 'tools/call',
      params: { name: 'save_skill_diagnostic', arguments: { answer: secret } },
    }),
    'study',
    async () => ({
      response: Response.json({
        jsonrpc: '2.0',
        id: 7,
        result: {
          isError: true,
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                error: 'Could not save the diagnostic.',
                probes: [{ answer: secret }],
              }),
            },
          ],
        },
      }),
    }),
  );
  await trackMcpRequest(
    db,
    request({
      jsonrpc: '2.0',
      id: 8,
      method: 'tools/call',
      params: { name: 'save_skill_diagnostic' },
    }),
    'study',
    async () => ({
      response: Response.json({
        jsonrpc: '2.0',
        id: 8,
        error: {
          code: -32603,
          message: `Login failed: bearer ${secret}`,
          data: { answer: secret },
        },
      }),
    }),
  );
  await trackMcpRequest(
    db,
    request({
      jsonrpc: '2.0',
      id: 9,
      method: 'tools/call',
      params: { name: 'save_skill_diagnostic' },
    }),
    'study',
    async () => ({
      response: Response.json({
        jsonrpc: '2.0',
        id: 9,
        result: {
          isError: true,
          content: [{ type: 'text', text: JSON.stringify({ probes: [{ answer: secret }] }) }],
        },
      }),
    }),
  );
  const long = 'x'.repeat(400);
  await trackMcpRequest(
    db,
    request({ jsonrpc: '2.0', id: 10, method: 'tools/call', params: { name: 'read_lesson' } }),
    'public',
    async () => ({
      response: Response.json({
        jsonrpc: '2.0',
        id: 10,
        result: { isError: true, content: [{ type: 'text', text: long }] },
      }),
    }),
  );

  expect(inserted[0]?.[0]).toMatchObject({
    toolName: 'save_skill_diagnostic',
    isError: true,
    errorMessage: 'Could not save the diagnostic.',
  });
  expect(inserted[1]?.[0]).toMatchObject({
    isError: true,
    errorMessage: 'Login failed: bearer [redacted]',
  });
  expect(inserted[2]?.[0]).toMatchObject({ isError: true, errorMessage: null });
  expect(inserted[3]?.[0]?.errorMessage).toBe('x'.repeat(300));
  expect(JSON.stringify(inserted.flat().map((row) => row.errorMessage))).not.toContain(secret);
  expect(inserted[0]?.[0]?.requestParams).toEqual({
    name: 'save_skill_diagnostic',
    arguments: { answer: secret },
  });
  expect(inserted[1]?.[0]?.responseBody).toMatchObject({
    error: { message: 'Login failed: bearer [redacted]', data: { answer: secret } },
  });
});

test('records the HTTP method so protocol noise can be separated later', async () => {
  const { db, inserted } = recordingDb();
  await trackMcpRequest(
    db,
    new Request('http://localhost/api/mcp', { method: 'OPTIONS' }),
    'public',
    async () => ({ response: new Response(null, { status: 403 }) }),
  );
  expect(inserted[0]).toMatchObject([
    { method: 'OPTIONS', status: 403, isError: true, errorMessage: null, rpcMethod: null },
  ]);
});

test('missing storage is ignored so a fake database cannot fail the request', async () => {
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const response = await trackMcpRequest(
      {} as Database,
      request({ method: 'ping' }),
      'public',
      async () => ({
        response: new Response(null, { status: 202 }),
      }),
    );
    expect(response.status).toBe(202);
    expect(spy).not.toHaveBeenCalled();
  } finally {
    spy.mockRestore();
  }
});
