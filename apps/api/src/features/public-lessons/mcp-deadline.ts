export const mcpRequestTimeoutMs = 25_000;
export const mcpCaptureTimeoutMs = 250;
export const mcpBodyReadTimeoutMs = 250;
export const mcpCaptureByteCap = 256 * 1024;
export const mcpTelemetryInsertTimeoutMs = 2_000;
export const mcpRequestTimedOutMessage =
  'The MCP request timed out. Check whether any recent save completed before trying again.';
export const mcpRequestCancelledMessage = 'The MCP request was cancelled.';

export type McpDeadlineKind = 'timeout' | 'abort';

export class McpDeadlineError extends Error {
  readonly kind: McpDeadlineKind;

  constructor(kind: McpDeadlineKind) {
    super(kind === 'timeout' ? mcpRequestTimedOutMessage : mcpRequestCancelledMessage);
    this.name = 'McpDeadlineError';
    this.kind = kind;
  }
}

export function bindMcpDeadline(request: Request, timeoutMs: number) {
  const timeout = AbortSignal.timeout(timeoutMs);
  const signal = AbortSignal.any([request.signal, timeout]);
  return {
    timeout,
    signal,
    request: bindSignal(request, signal),
  };
}

export async function raceMcpDeadline<T>(
  work: Promise<T>,
  signal: AbortSignal,
  timeout: AbortSignal,
) {
  if (signal.aborted) throw deadlineError(timeout);
  let onAbort: (() => void) | undefined;
  const aborted = new Promise<never>((_, reject) => {
    onAbort = () => reject(deadlineError(timeout));
    signal.addEventListener('abort', onAbort, { once: true });
  });
  try {
    return await Promise.race([work, aborted]);
  } finally {
    if (onAbort) signal.removeEventListener('abort', onAbort);
  }
}

export function mcpDeadlineResponse(id: string | number | null, kind: McpDeadlineKind) {
  return Response.json({
    jsonrpc: '2.0',
    id,
    error: {
      code: -32000,
      message: kind === 'timeout' ? mcpRequestTimedOutMessage : mcpRequestCancelledMessage,
    },
  });
}

export function logMcpDeadline(
  kind: McpDeadlineKind,
  endpoint: string,
  call: { rpcMethod: string | null; toolName: string | null },
  durationMs: number,
) {
  const details = {
    endpoint,
    rpcMethod: call.rpcMethod,
    toolName: call.toolName,
    durationMs,
  };
  if (kind === 'timeout') console.error('mcp request timed out', details);
  else console.info('mcp request aborted', details);
}

export async function readCappedText(
  response: Response,
  timeoutMs: number,
  maxBytes: number,
): Promise<
  string | { omitted: 'timeout' | 'read_error' } | { omitted: 'size_limit'; maxBytes: number }
> {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  const deadline = Date.now() + timeoutMs;
  try {
    while (true) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        void reader.cancel().catch(() => {});
        return { omitted: 'timeout' };
      }
      let timer: ReturnType<typeof setTimeout> | undefined;
      let chunk: ReadableStreamReadResult<Uint8Array> | 'timeout';
      try {
        chunk = await Promise.race([
          reader.read(),
          new Promise<'timeout'>((resolve) => {
            timer = setTimeout(() => resolve('timeout'), remaining);
          }),
        ]);
      } finally {
        if (timer) clearTimeout(timer);
      }
      if (chunk === 'timeout') {
        void reader.cancel().catch(() => {});
        return { omitted: 'timeout' };
      }
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > maxBytes) {
        void reader.cancel().catch(() => {});
        return { omitted: 'size_limit', maxBytes };
      }
      chunks.push(chunk.value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return new TextDecoder().decode(bytes);
  } catch {
    void reader.cancel().catch(() => {});
    return { omitted: 'read_error' };
  }
}

export async function closePostedMcpStream(request: Request, response: Response) {
  if (request.method.toUpperCase() !== 'POST') return response;
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('text/event-stream') || response.body === null) return response;
  try {
    const body = await response.text();
    const headers = new Headers(response.headers);
    headers.delete('content-length');
    headers.delete('transfer-encoding');
    return new Response(body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  } catch {
    return response;
  }
}

function bindSignal(request: Request, signal: AbortSignal) {
  try {
    return new Request(request, { signal });
  } catch {
    return request;
  }
}

function deadlineError(timeout: AbortSignal) {
  return new McpDeadlineError(timeout.aborted ? 'timeout' : 'abort');
}
