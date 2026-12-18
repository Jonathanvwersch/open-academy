import type { Database } from '../../db/client.js';
import { mcpEvents } from '../../db/schema.js';
import { sanitizeMcpPayload } from './mcp-payload.js';

const maxBatch = 32;
const limits = { method: 120, tool: 160, client: 200, agent: 512, error: 300, httpMethod: 16 };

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
  params: unknown;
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
  errorMessage: string | null;
  method: string | null;
  durationMs: number;
  requestParams: unknown;
  responseBody: unknown;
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
      rows(
        endpoint,
        await body,
        userAgent,
        outcome.actor,
        captured,
        elapsed(started),
        request.method,
      ),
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
        request.method,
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
  httpMethod: string,
): McpEventInsert[] {
  const calls = parseMcpCalls(body);
  const messages = responseMessages(response.body, response.contentType);
  const failures = response.body === null ? 'none' : responseFailures(messages);
  const httpError = response.status >= 400;
  const keepPayloads = actor !== undefined || (response.status !== 401 && response.status !== 405);
  return calls.map((call) => {
    const reason = failureFor(failures, call.id);
    const failed = httpError || reason !== undefined;
    return {
      endpoint,
      rpcMethod: clip(call.rpcMethod, limits.method),
      toolName: clip(call.toolName, limits.tool),
      userId: actor?.id ?? null,
      grantId: actor?.grant ?? null,
      clientName: clip(call.clientName ?? actor?.clientName ?? null, limits.client),
      userAgent,
      status: response.status,
      isError: failed,
      errorMessage: failed ? (reason ?? null) : null,
      method: clip(httpMethod.toUpperCase(), limits.httpMethod),
      durationMs,
      requestParams: keepPayloads ? sanitizeMcpPayload(call.params) : null,
      responseBody: keepPayloads ? sanitizeMcpPayload(responseFor(call, messages)) : null,
    };
  });
}

export function parseMcpCalls(body: string): McpCall[] {
  const empty: McpCall = {
    id: null,
    rpcMethod: null,
    toolName: null,
    clientName: null,
    params: undefined,
  };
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
  const empty: McpCall = {
    id: null,
    rpcMethod: null,
    toolName: null,
    clientName: null,
    params: undefined,
  };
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
    params: Object.hasOwn(message, 'params') ? message.params : undefined,
  };
}

function clientInfoName(rpcMethod: string | null, params: Record<string, unknown> | undefined) {
  if (rpcMethod !== 'initialize' || !params) return null;
  const info = params.clientInfo;
  if (!info || typeof info !== 'object') return null;
  const name = (info as { name?: unknown }).name;
  return typeof name === 'string' ? name : null;
}

type FailureMap = Map<string, string | null>;

function responseFor(call: McpCall, messages: unknown[]): unknown {
  if (call.id !== null) {
    let match: unknown;
    for (const message of messages) {
      if (message && typeof message === 'object' && (message as { id?: unknown }).id === call.id) {
        match = message;
      }
    }
    if (match !== undefined) return match;
  }
  return messages.length === 1 ? messages[0] : undefined;
}

function responseMessages(body: string | null, contentType: string) {
  if (body === null) return [];
  return contentType.includes('event-stream') ? sseMessages(body) : jsonMessages(body);
}

function responseFailures(messages: unknown[]): FailureMap | { all: string | null } | 'none' {
  const flags: FailureMap = new Map();
  let unlabeled: string | null | undefined;
  for (const message of messages) {
    if (!message || typeof message !== 'object') continue;
    const record = message as Record<string, unknown>;
    const reason = failureReason(record);
    if (reason === undefined) continue;
    const id = record.id;
    if (typeof id === 'string' || typeof id === 'number') flags.set(String(id), reason);
    else if (unlabeled === undefined) unlabeled = reason;
  }
  if (unlabeled !== undefined && flags.size === 0) return { all: unlabeled };
  if (flags.size === 0) return 'none';
  return flags;
}

function failureFor(
  failures: FailureMap | { all: string | null } | 'none',
  id: string | number | null,
): string | null | undefined {
  if (failures === 'none') return undefined;
  if ('all' in failures) return failures.all;
  if (id === null) return undefined;
  return failures.get(String(id));
}

function failureReason(record: Record<string, unknown>): string | null | undefined {
  if (record.error != null) return jsonRpcReason(record.error);
  const result = record.result;
  if (
    result != null &&
    typeof result === 'object' &&
    (result as { isError?: unknown }).isError === true
  ) {
    return toolReason(result);
  }
  return undefined;
}

function jsonRpcReason(error: unknown): string | null {
  if (typeof error === 'string') return sanitizeReason(error);
  if (!error || typeof error !== 'object') return null;
  const message = (error as { message?: unknown }).message;
  return typeof message === 'string' ? sanitizeReason(message) : null;
}

function toolReason(result: object): string | null {
  const content = (result as { content?: unknown }).content;
  if (!Array.isArray(content)) return null;
  const text = content
    .flatMap((part) => {
      if (!part || typeof part !== 'object') return [];
      const value = (part as { text?: unknown }).text;
      return typeof value === 'string' ? [value] : [];
    })
    .join('\n')
    .trim();
  if (!text) return null;
  const structured = structuredReason(text);
  if (structured !== undefined) return structured;
  return sanitizeReason(text);
}

function structuredReason(text: string): string | null | undefined {
  if (text[0] !== '{' && text[0] !== '[') return undefined;
  try {
    const parsed = JSON.parse(text) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const record = parsed as Record<string, unknown>;
    if (typeof record.error === 'string' && record.error.trim())
      return sanitizeReason(record.error);
    if (typeof record.message === 'string' && record.message.trim())
      return sanitizeReason(record.message);
    return null;
  } catch {
    return undefined;
  }
}

function sanitizeReason(value: string) {
  const redacted = value
    .replace(/bearer\s+\S+/gi, 'bearer [redacted]')
    .replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, '[redacted]');
  return clip(redacted.replace(/\s+/g, ' '), limits.error);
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
