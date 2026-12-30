import { expect, test, vi } from 'vitest';
import type { Database } from '../../db/client.js';
import {
  mcpCaptureByteCap,
  mcpRequestCancelledMessage,
  mcpRequestTimedOutMessage,
} from './mcp-deadline.js';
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

function request(body: unknown, signal?: AbortSignal) {
  return new Request('http://localhost/api/mcp/study', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'user-agent': 'Cursor/1.0' },
    body: JSON.stringify(body),
    signal,
  });
}

test('a stalled MCP handler hits the bounded timeout and records telemetry', async () => {
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const { db, inserted } = recordingDb();
    const started = Date.now();
    const response = await trackMcpRequest(
      db,
      request({
        jsonrpc: '2.0',
        id: 11,
        method: 'tools/call',
        params: { name: 'read_paper_page', arguments: { paperId: 'paper-1', page: 1 } },
      }),
      'study',
      () => new Promise(() => {}),
      { timeoutMs: 40 },
    );

    expect(Date.now() - started).toBeLessThan(1_000);
    expect(mcpRequestTimedOutMessage).not.toMatch(/[:—–]/);
    expect(await response.json()).toEqual({
      jsonrpc: '2.0',
      id: 11,
      error: { code: -32000, message: mcpRequestTimedOutMessage },
    });
    expect(inserted[0]?.[0]).toMatchObject({
      endpoint: 'study',
      rpcMethod: 'tools/call',
      toolName: 'read_paper_page',
      isError: true,
      errorMessage: mcpRequestTimedOutMessage,
    });
    expect(spy).toHaveBeenCalledWith(
      'mcp request timed out',
      expect.objectContaining({
        endpoint: 'study',
        rpcMethod: 'tools/call',
        toolName: 'read_paper_page',
      }),
    );
  } finally {
    spy.mockRestore();
  }
});

test('a text/event-stream response returns without blocking on captureBody', async () => {
  const { db, inserted } = recordingDb();
  const stream = new ReadableStream({
    start() {},
  });
  const started = Date.now();
  const response = await trackMcpRequest(
    db,
    request({ jsonrpc: '2.0', id: 1, method: 'resources/read' }),
    'study',
    async () => ({
      response: new Response(stream, { headers: { 'content-type': 'text/event-stream' } }),
    }),
  );

  expect(Date.now() - started).toBeLessThan(1_000);
  expect(response.headers.get('content-type')).toContain('text/event-stream');
  expect(inserted[0]?.[0]).toMatchObject({
    rpcMethod: 'resources/read',
    status: 200,
    responseBody: { omitted: 'timeout' },
  });
  void response.body?.cancel();
});

test('a stalled request body stream still hits the deadline and returns promptly', async () => {
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const { db, inserted } = recordingDb();
    const stream = new ReadableStream({
      start() {},
    });
    const started = Date.now();
    const response = await trackMcpRequest(
      db,
      new Request('http://localhost/api/mcp/study', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'user-agent': 'Cursor/1.0' },
        body: stream,
        duplex: 'half',
      } as RequestInit),
      'study',
      () => new Promise(() => {}),
      { timeoutMs: 40 },
    );

    expect(Date.now() - started).toBeLessThan(1_000);
    expect(await response.json()).toEqual({
      jsonrpc: '2.0',
      id: null,
      error: { code: -32000, message: mcpRequestTimedOutMessage },
    });
    expect(inserted[0]?.[0]).toMatchObject({
      rpcMethod: null,
      toolName: null,
      isError: true,
      errorMessage: mcpRequestTimedOutMessage,
    });
    expect(spy).toHaveBeenCalledWith(
      'mcp request timed out',
      expect.objectContaining({
        endpoint: 'study',
        rpcMethod: null,
        toolName: null,
      }),
    );
  } finally {
    spy.mockRestore();
  }
});

test('an aborted request signal settles promptly without hanging', async () => {
  const info = vi.spyOn(console, 'info').mockImplementation(() => {});
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const { db, inserted } = recordingDb();
    const controller = new AbortController();
    const pending = trackMcpRequest(
      db,
      request(
        {
          jsonrpc: '2.0',
          id: 5,
          method: 'tools/call',
          params: { name: 'get_next_activity' },
        },
        controller.signal,
      ),
      'study',
      () => new Promise(() => {}),
      { timeoutMs: 5_000 },
    );
    controller.abort();
    const started = Date.now();
    const response = await pending;

    expect(Date.now() - started).toBeLessThan(1_000);
    expect(mcpRequestCancelledMessage).not.toMatch(/[:—–]/);
    expect(await response.json()).toEqual({
      jsonrpc: '2.0',
      id: 5,
      error: { code: -32000, message: mcpRequestCancelledMessage },
    });
    expect(inserted[0]?.[0]).toMatchObject({
      toolName: 'get_next_activity',
      isError: false,
      errorMessage: null,
    });
    expect(error).not.toHaveBeenCalled();
    expect(info).toHaveBeenCalledWith(
      'mcp request aborted',
      expect.objectContaining({
        endpoint: 'study',
        rpcMethod: 'tools/call',
        toolName: 'get_next_activity',
      }),
    );
  } finally {
    info.mockRestore();
    error.mockRestore();
  }
});

test('disconnecting a study GET stream is informational', async () => {
  const info = vi.spyOn(console, 'info').mockImplementation(() => {});
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const { db, inserted } = recordingDb();
    const controller = new AbortController();
    const probe = new Request('http://localhost/api/mcp/study', {
      headers: { accept: 'text/event-stream', 'user-agent': 'Cursor/1.0.0' },
      signal: controller.signal,
    });
    const pending = trackMcpRequest(db, probe, 'study', () => new Promise(() => {}));
    controller.abort();
    await pending;
    expect(inserted[0]?.[0]).toMatchObject({
      method: 'GET',
      rpcMethod: null,
      isError: false,
      errorMessage: null,
    });
    expect(info).toHaveBeenCalledWith(
      'mcp request aborted',
      expect.objectContaining({ endpoint: 'study' }),
    );
    expect(error).not.toHaveBeenCalled();
  } finally {
    info.mockRestore();
    error.mockRestore();
  }
});

test.each(['application/json', 'text/event-stream'])(
  'oversized export reaches the client intact and logs only the capture limit for %s',
  async (contentType) => {
    const { db, inserted } = recordingDb();
    const data = {
      title: 'Course',
      files: { 'courses/example.yaml': 'x'.repeat(mcpCaptureByteCap / 2) },
    };
    const json = JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      result: {
        content: [{ type: 'text', text: JSON.stringify(data) }],
        structuredContent: { data },
      },
    });
    const body = contentType === 'application/json' ? json : `event: message\ndata: ${json}\n\n`;
    const response = await trackMcpRequest(
      db,
      request({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'export_course', arguments: { id: crypto.randomUUID(), revision: 1 } },
      }),
      'study',
      async () => ({ response: new Response(body, { headers: { 'content-type': contentType } }) }),
    );
    expect(await response.text()).toBe(body);
    expect(inserted[0]?.[0]).toMatchObject({
      toolName: 'export_course',
      status: 200,
      isError: false,
    });
    expect(inserted[0]?.[0]?.responseBody).toEqual({
      omitted: 'size_limit',
      maxBytes: mcpCaptureByteCap,
    });
  },
);

test('slow discovery uses the request deadline and preserves the telemetry method', async () => {
  const { db, inserted } = recordingDb();
  const stream = new ReadableStream({
    async start(controller) {
      await new Promise((resolve) => setTimeout(resolve, 350));
      controller.enqueue(
        new TextEncoder().encode(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize' })),
      );
      controller.close();
    },
  });
  const slow = new Request('http://localhost/api/mcp/study', {
    method: 'POST',
    body: stream,
    duplex: 'half',
  } as RequestInit);
  const response = await trackMcpRequest(db, slow, 'study', async (_, discovery) => ({
    response: Response.json({ discovery: await discovery() }),
  }));
  expect(await response.json()).toEqual({ discovery: 'initialize' });
  expect(inserted[0][0]).toMatchObject({ rpcMethod: 'initialize' });
});
