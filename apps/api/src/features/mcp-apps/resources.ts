import type { McpServer } from '@modelcontextprotocol/server';
import { readWidgetHtml } from './widget-html.js';

const mimeType = 'text/html;profile=mcp-app';
const csp = { connectDomains: [], resourceDomains: [], frameDomains: [], baseUriDomains: [] };

export function withAppUi<T extends Record<string, unknown> & { ui?: Record<string, unknown> }>(
  meta: T,
  resourceUri: `ui://open-academy/${string}`,
) {
  return { ...meta, ui: { ...meta.ui, resourceUri }, 'ui/resourceUri': resourceUri };
}

const widgets = ['quiz', 'review', 'progress'].map((name) => ({
  name,
  html: readWidgetHtml(name),
}));

export function registerAppResources(server: McpServer) {
  const _meta = { ui: { csp } };
  for (const { name, html } of widgets) {
    server.registerResource(
      `open-academy-${name}`,
      `ui://open-academy/${name}.html`,
      { mimeType, _meta },
      async (uri) => ({
        contents: [{ uri: uri.href, mimeType, text: html, _meta }],
      }),
    );
  }
}
