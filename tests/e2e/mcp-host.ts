import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';

type Reply = { hold?: boolean } & (
  | { result: unknown }
  | { error: { code: number; message: string } }
);

type Host = {
  theme?: 'light' | 'dark';
  transparent?: boolean;
  tools?: boolean | 'disabled';
  storage?: boolean;
  checks?: Reply[];
  replies?: Reply[];
  messages?: Reply[];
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
  if (host.storage && page.url() !== 'https://widget.test/') {
    await page.route('https://widget.test/', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<body></body>' }),
    );
    await page.goto('https://widget.test/');
  }
  const html = readFileSync(`apps/api/src/features/mcp-apps/generated/${widget}.html`, 'utf8');
  const index = await page.locator('iframe').count();
  const bridge = await page.evaluateHandle(
    ({ html, host, initial, index }) => {
      const frame = document.createElement('iframe');
      frame.id = `widget-${index}`;
      frame.sandbox.add('allow-scripts');
      if (host.storage) frame.sandbox.add('allow-same-origin');
      frame.width = '600';
      frame.height = '800';
      const checks: unknown[] = [];
      let latest: unknown;
      const calls: unknown[] = [];
      const held: object[] = [];
      async function release() {
        const reply = held.shift();
        if (!reply) throw new Error('No held tool reply');
        // postMessage preserves order. Wait for the widget to process the reply before asserting.
        const id = 'after-reply';
        await new Promise<void>((resolve) => {
          function onPong(event: MessageEvent) {
            if (event.source !== frame.contentWindow || event.data?.id !== id) return;
            window.removeEventListener('message', onPong);
            resolve();
          }
          window.addEventListener('message', onPong);
          send(reply);
          send({ method: 'ping', id });
        });
      }
      // The sandbox gives srcdoc an opaque origin. Only talk to this frame's window.
      function send(body: object) {
        frame.contentWindow?.postMessage({ jsonrpc: '2.0', ...body }, '*');
      }
      function notify(params: typeof initial & { isError?: boolean }) {
        latest = params.structuredContent.data;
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
                ...(host.tools === false
                  ? {}
                  : { serverTools: host.tools === 'disabled' ? false : {} }),
              },
              hostContext: {
                theme: host.theme,
                styles: host.transparent
                  ? { variables: { '--color-background-info': 'transparent' } }
                  : undefined,
              },
            },
          });
        } else if (method === 'ui/notifications/initialized') {
          notify(initial);
        } else if (method === 'tools/call' || method === 'ui/message') {
          const { _meta, ...payload } = params;
          const checking = method === 'tools/call' && params.name === 'get_review_status';
          if (checking) checks.push(payload);
          else calls.push({ method, params: payload });
          const reply = checking
            ? (host.checks?.shift() ?? {
                result: { content: [], structuredContent: { data: { reviewStatus: latest } } },
              })
            : method === 'ui/message'
              ? (host.messages?.shift() ?? { result: {} })
              : host.replies?.shift();
          if (!reply) throw new Error('Unexpected tool call');
          const { hold, ...body } = reply;
          if (hold) held.push({ id, ...body });
          else send({ id, ...body });
        }
      });
      frame.srcdoc = html;
      document.body.append(frame);
      function setTheme(theme: 'dark' | 'light') {
        send({ method: 'ui/notifications/host-context-changed', params: { theme } });
      }
      function remount(tools = host.tools) {
        host.tools = tools;
        frame.remove();
        document.body.append(frame);
      }
      return { calls, checks, notify, release, setTheme, remount };
    },
    { html, host, initial: result(data), index },
  );
  const frame = page.frameLocator(`#widget-${index}`);
  return {
    frame,
    button: (name: string) => frame.getByRole('button', { name, exact: true }),
    status: frame.getByRole('status'),
    notify: (data: unknown) => bridge.evaluate((host, params) => host.notify(params), result(data)),
    notifyError: (error: string) =>
      bridge.evaluate(
        (host, message) =>
          host.notify({
            isError: true,
            content: [],
            structuredContent: { data: { error: message } },
          }),
        error,
      ),
    setTheme: (theme: 'light' | 'dark') =>
      bridge.evaluate((host, value) => host.setTheme(value), theme),
    remount: (tools?: Host['tools']) =>
      bridge.evaluate((host, enabled) => host.remount(enabled), tools),
    checks: () => bridge.evaluate((host) => host.checks),
    release: () => bridge.evaluate((host) => host.release()),
    calls: () => bridge.evaluate((host) => host.calls),
  };
}

export function chat(text: string) {
  return { method: 'ui/message', params: { role: 'user', content: [{ type: 'text', text }] } };
}

export function submission(target: object, answer: object) {
  return {
    method: 'tools/call',
    params: { name: 'submit_answer', arguments: { target, ...answer } },
  };
}
