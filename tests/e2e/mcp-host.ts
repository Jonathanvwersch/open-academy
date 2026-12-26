import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';

type Host = {
  transparent?: boolean;
  tools?: boolean;
  replies?: ({ result: unknown } | { error: { code: number; message: string } })[];
};

export function result(data: unknown) {
  return { content: [], structuredContent: { data } };
}

export async function mount(
  page: Page,
  widget: 'review' | 'quiz' | 'progress',
  data: unknown,
  host: Host = {},
) {
  const html = readFileSync(`apps/api/src/features/mcp-apps/generated/${widget}.html`, 'utf8');
  const bridge = await page.evaluateHandle(
    ({ html, host, initial }) => {
      const frame = document.createElement('iframe');
      frame.sandbox.add('allow-scripts');
      frame.width = '600';
      frame.height = '800';
      const calls: unknown[] = [];
      // The sandbox gives srcdoc an opaque origin. Only talk to this frame's window.
      function send(body: object) {
        frame.contentWindow?.postMessage({ jsonrpc: '2.0', ...body }, '*');
      }
      function notify(params: unknown) {
        send({ method: 'ui/notifications/tool-result', params });
      }
      window.addEventListener('message', (event) => {
        if (event.source !== frame.contentWindow || event.data?.jsonrpc !== '2.0') return;
        const { id, method, params } = event.data;
        if (method === 'ui/initialize') {
          send({
            id,
            result: {
              protocolVersion: params.protocolVersion,
              hostInfo: { name: 'Playwright', version: '1.0.0' },
              hostCapabilities: {
                message: { text: {} },
                ...(host.tools === false ? {} : { serverTools: {} }),
              },
              hostContext: host.transparent
                ? { styles: { variables: { '--color-background-info': 'transparent' } } }
                : {},
            },
          });
        } else if (method === 'ui/notifications/initialized') {
          notify(initial);
        } else if (method === 'tools/call' || method === 'ui/message') {
          const { _meta, ...payload } = params;
          calls.push({ method, params: payload });
          if (method === 'ui/message') send({ id, result: {} });
          else {
            const reply = host.replies?.shift();
            if (!reply) throw new Error('Unexpected tool call');
            send({ id, ...reply });
          }
        }
      });
      frame.srcdoc = html;
      document.body.append(frame);
      return { calls, notify };
    },
    { html, host, initial: result(data) },
  );
  const frame = page.frameLocator('iframe');
  return {
    frame,
    button: (name: string) => frame.getByRole('button', { name, exact: true }),
    status: frame.getByRole('status'),
    notify: (data: unknown) => bridge.evaluate((host, params) => host.notify(params), result(data)),
    calls: () => bridge.evaluate((host) => host.calls),
  };
}
