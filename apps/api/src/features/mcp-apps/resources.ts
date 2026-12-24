import type { McpServer } from '@modelcontextprotocol/server';
import smokeHtml from './widget-html.js';

const mimeType = 'text/html;profile=mcp-app';
const csp = { connectDomains: [], resourceDomains: [], frameDomains: [], baseUriDomains: [] };

export function withAppUi<T extends Record<string, unknown> & { ui?: Record<string, unknown> }>(
  meta: T,
  resourceUri: `ui://open-academy/${string}`,
) {
  return { ...meta, ui: { ...meta.ui, resourceUri }, 'ui/resourceUri': resourceUri };
}

export function registerAppResources(server: McpServer) {
  const _meta = { ui: { csp } };
  server.registerResource(
    'open-academy-smoke',
    'ui://open-academy/smoke.html',
    { mimeType, _meta },
    async (uri) => ({
      contents: [{ uri: uri.href, mimeType, text: smokeHtml, _meta }],
    }),
  );
}
