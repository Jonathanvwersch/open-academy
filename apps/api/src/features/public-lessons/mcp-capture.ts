import { mcpCaptureByteCap, mcpCaptureTimeoutMs, readCappedText } from './mcp-deadline.js';

export async function captureBody(request: Request, response: Response) {
  const contentType = response.headers.get('content-type') ?? '';
  const method = request.method.toUpperCase();
  const readable =
    response.body !== null &&
    (contentType.includes('application/json') ||
      (method === 'POST' && contentType.includes('text/event-stream')));
  if (!readable) return { response, body: null, contentType, status: response.status };
  const streaming = contentType.includes('text/event-stream');
  try {
    const cloned = response.clone();
    const body = await readCappedText(cloned, mcpCaptureTimeoutMs, mcpCaptureByteCap);
    if (typeof body !== 'string')
      return { response, body: null, omission: body, contentType, status: response.status };
    if (streaming) return { response, body, contentType, status: response.status };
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
    return {
      response,
      body: null,
      omission: { omitted: 'read_error' },
      contentType,
      status: response.status,
    };
  }
}
