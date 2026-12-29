export function canonicalMcpPath(path: string) {
  if (path === '/api/mcp/' || path === '/api/mcp/study/') return path.slice(0, -1);
  return path;
}

export function mcpRequest(request: Request, path: string) {
  const url = new URL(request.url);
  if (url.pathname === path) return request;
  url.pathname = path;
  return new Request(url, request);
}

export const mcpCorsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers':
    'Content-Type, Accept, Authorization, MCP-Protocol-Version, Mcp-Session-Id, Last-Event-ID',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id, MCP-Protocol-Version, WWW-Authenticate',
} as const;

function corsMethods(allow: string) {
  const methods = allow
    .split(',')
    .map((method) => method.trim())
    .filter(Boolean);
  if (!methods.some((method) => method.toUpperCase() === 'OPTIONS')) methods.push('OPTIONS');
  return methods.join(', ');
}

export function withMcpCors(response: Response) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(mcpCorsHeaders)) {
    headers.set(key, value);
  }
  const allow = headers.get('Allow');
  if (allow) headers.set('Access-Control-Allow-Methods', corsMethods(allow));
  headers.delete('Access-Control-Allow-Credentials');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
