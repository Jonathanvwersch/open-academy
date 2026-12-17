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
      userId: null,
      grantId: null,
    },
    {
      rpcMethod: 'tools/call',
      toolName: 'list_courses',
      clientName: null,
      isError: false,
    },
    { rpcMethod: 'tools/call', toolName: 'read_lesson', isError: true },
  ]);
  expect(inserted[0]?.[0]?.durationMs).toEqual(expect.any(Number));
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
      status: 200,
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
    },
  ]);

  await trackMcpRequest(db, request('not-json'), 'public', async () => ({
    response: Response.json(
      { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } },
      { status: 400 },
    ),
  }));
  expect(inserted[1]?.[0]).toMatchObject({ rpcMethod: null, status: 400, isError: true });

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
  expect(inserted[2]?.every((row) => row.isError === true)).toBe(true);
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
