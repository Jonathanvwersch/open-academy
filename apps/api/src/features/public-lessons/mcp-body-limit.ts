export const publicMcpRequestBodyLimit = 64 * 1024;
export const studyMcpRequestBodyLimit = 1024 * 1024;
export const apiRequestBodyLimit = 1024 * 1024;

export function mcpRequestTooLargeMessage(study: boolean) {
  return study
    ? 'The request body is too large. Send a smaller request. For a course draft, save fewer files at a time and continue with the ID and revision from the last save.'
    : 'The request body is too large. Send a smaller request.';
}

export function mcpRequestTooLargeResponse(study: boolean) {
  return Response.json(
    {
      jsonrpc: '2.0',
      error: { code: -32000, message: mcpRequestTooLargeMessage(study) },
      id: null,
    },
    { status: 413 },
  );
}

export async function rewriteMcpBodyTooLarge(response: Response, study: boolean) {
  if (response.status !== 413) return response;
  const payload = (await response
    .clone()
    .json()
    .catch(() => null)) as {
    error?: { message?: string };
  } | null;
  if (!payload?.error?.message?.includes('Request body must not exceed')) return response;
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  return Response.json(
    {
      ...payload,
      error: { ...payload.error, message: mcpRequestTooLargeMessage(study) },
    },
    { status: 413, statusText: response.statusText, headers },
  );
}
