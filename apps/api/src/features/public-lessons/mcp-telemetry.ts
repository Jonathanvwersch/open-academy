import type { Database } from '../../db/client.js';
import { mcpEvents } from '../../db/schema.js';

const maxBatch = 32;
const limits = { method: 120, tool: 160, client: 200, agent: 512 };

export type McpEndpoint = 'public' | 'study';

export type McpRequestActor = {
  id: string;
  grant: string;
  clientName: string | null;
};

type McpCall = {
  id: string | number | null;
  rpcMethod: string | null;
  toolName: string | null;
  clientName: string | null;
};

type McpEventInsert = {
  endpoint: McpEndpoint;
  rpcMethod: string | null;
  toolName: string | null;
  userId: string | null;
  grantId: string | null;
  clientName: string | null;
  userAgent: string | null;
  status: number;
  isError: boolean;
  durationMs: number;
};

export async function trackMcpRequest(
  db: Database,
  request: Request,
  endpoint: McpEndpoint,
  handle: () => Promise<{ response: Response; actor?: McpRequestActor }>,
): Promise<Response> {
  const started = performance.now();
  const body = readBody(request);
  const userAgent = clip(request.headers.get('user-agent'), limits.agent);
  try {
    const outcome = await handle();
    const captured = await captureBody(request, outcome.response);
    await insertEvents(
      db,
      rows(endpoint, await body, userAgent, outcome.actor, captured, elapsed(started)),
    );
    return captured.response;
  } catch (error) {
    await insertEvents(
      db,
      rows(
        endpoint,
        await body,
        userAgent,
        undefined,
        { status: 500, body: null, contentType: '' },
        elapsed(started),
      ),
    );
    throw error;
  }
}

function readBody(request: Request): Promise<string> {
  if (!request.body) return Promise.resolve('');
  try {
    return request
      .clone()
      .text()
      .catch(() => '');
  } catch {
    return Promise.resolve('');
  }
}

function elapsed(started: number) {
  return Math.max(0, Math.round(performance.now() - started));
}

function rows(
  endpoint: McpEndpoint,
  body: string,
  userAgent: string | null,
  actor: McpRequestActor | undefined,
  response: { status: number; body: string | null; contentType: string },
  durationMs: number,
): McpEventInsert[] {
  const calls = parseMcpCalls(body);
  const flags = response.body === null ? 'none' : errorFlags(response.body, response.contentType);
  const httpError = response.status >= 400;
  return calls.map((call) => {
    const flagged =
      flags !== 'none' &&
      flags !== 'all' &&
      call.id !== null &&
      flags.get(String(call.id)) === true;
    return {
      endpoint,
      rpcMethod: clip(call.rpcMethod, limits.method),
      toolName: clip(call.toolName, limits.tool),
      userId: actor?.id ?? null,
      grantId: actor?.grant ?? null,
      clientName: clip(call.clientName ?? actor?.clientName ?? null, limits.client),
      userAgent,
      status: response.status,
      isError: httpError || flags === 'all' || flagged,
      durationMs,
    };
  });
}

export function parseMcpCalls(body: string): McpCall[] {
  const empty: McpCall = { id: null, rpcMethod: null, toolName: null, clientName: null };
  if (!body.trim()) return [empty];
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return [empty];
  }
  const messages = Array.isArray(parsed) ? parsed.slice(0, maxBatch) : [parsed];
  if (messages.length === 0) return [empty];
  return messages.map(parseMessage);
}

function parseMessage(value: unknown): McpCall {
  const empty: McpCall = { id: null, rpcMethod: null, toolName: null, clientName: null };
  if (!value || typeof value !== 'object') return empty;
  const message = value as Record<string, unknown>;
  const rpcMethod = typeof message.method === 'string' ? message.method : null;
  const params =
    message.params && typeof message.params === 'object'
      ? (message.params as Record<string, unknown>)
      : undefined;
  const id = typeof message.id === 'string' || typeof message.id === 'number' ? message.id : null;
  return {
    id,
    rpcMethod,
    toolName: rpcMethod === 'tools/call' && typeof params?.name === 'string' ? params.name : null,
    clientName: clientInfoName(rpcMethod, params),
  };
}

function clientInfoName(rpcMethod: string | null, params: Record<string, unknown> | undefined) {
  if (rpcMethod !== 'initialize' || !params) return null;
  const info = params.clientInfo;
  if (!info || typeof info !== 'object') return null;
  const name = (info as { name?: unknown }).name;
  return typeof name === 'string' ? name : null;
}

function errorFlags(body: string, contentType: string): Map<string, boolean> | 'all' | 'none' {
  const messages = contentType.includes('event-stream') ? sseMessages(body) : jsonMessages(body);
  const flags = new Map<string, boolean>();
  let unlabeledError = false;
  for (const message of messages) {
    if (!message || typeof message !== 'object') continue;
    const record = message as Record<string, unknown>;
    const failed = messageFailed(record);
    const id = record.id;
    if (typeof id === 'string' || typeof id === 'number') flags.set(String(id), failed);
    else if (failed) unlabeledError = true;
  }
  if (unlabeledError && flags.size === 0) return 'all';
  if (flags.size === 0) return 'none';
  return flags;
}

function messageFailed(record: Record<string, unknown>) {
  if (record.error != null) return true;
  const result = record.result;
  return (
    result != null &&
    typeof result === 'object' &&
    (result as { isError?: unknown }).isError === true
  );
}

function jsonMessages(body: string): unknown[] {
  try {
    const parsed = JSON.parse(body) as unknown;
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return [];
  }
}

function sseMessages(body: string): unknown[] {
  const messages: unknown[] = [];
  for (const chunk of body.split('\n\n')) {
    const data = chunk
      .split('\n')
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trim())
      .join('\n');
    if (!data) continue;
    try {
      const parsed = JSON.parse(data) as unknown;
      if (Array.isArray(parsed)) messages.push(...parsed);
      else messages.push(parsed);
    } catch {
      // Keepalive and non-JSON events are not RPC results.
    }
  }
  return messages;
}

async function captureBody(request: Request, response: Response) {
  const contentType = response.headers.get('content-type') ?? '';
  const method = request.method.toUpperCase();
  const readable =
    response.body !== null &&
    (contentType.includes('application/json') ||
      (method === 'POST' && contentType.includes('text/event-stream')));
  if (!readable) return { response, body: null, contentType, status: response.status };
  try {
    const body = await response.text();
    const headers = new Headers(response.headers);
    headers.delete('content-length');
    headers.delete('transfer-encoding');
    return {
      body,
      contentType,
      status: response.status,
      response: new Response(body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      }),
    };
  } catch {
    return { response, body: null, contentType, status: response.status };
  }
}

async function insertEvents(db: Database, events: McpEventInsert[]) {
  if (events.length === 0 || typeof db.insert !== 'function') return;
  try {
    await db.insert(mcpEvents).values(events);
  } catch (error) {
    console.error(
      'mcp telemetry insert failed',
      error instanceof Error ? error.message : 'unknown error',
    );
  }
}

function clip(value: string | null, max: number) {
  if (value === null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed;
}
