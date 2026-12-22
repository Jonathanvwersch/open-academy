import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, test, vi } from 'vitest';

const script = readFileSync(
  new URL('../../../public/connector/consent.js', import.meta.url),
  'utf8',
);

test.each([
  ['cursor://anysphere.cursor-mcp/oauth/callback', 'allow', null],
  ['cursor://anysphere.cursor-mcp/oauth/callback', 'deny', 0],
  ['vscode://vscode.git/auth', 'allow', 0],
  ['https://example.org/callback', 'allow', null],
  ['http://localhost/callback', 'allow', null],
] as const)('handles %s after %s with reduced motion', async (redirect, decision, delay) => {
  vi.useFakeTimers();
  try {
    const replace = vi.fn();
    const focus = vi.fn();
    const connected = { hidden: true, querySelector: () => ({ focus }) };
    const link = { href: '#' };
    let submit!: (event: { preventDefault: () => void }) => Promise<void>;
    const elements = new Map<string, unknown>([
      [
        '#connector-decision',
        {
          addEventListener(_type: string, handler: typeof submit) {
            submit = handler;
          },
          querySelectorAll: () => [],
        },
      ],
      ['#connector-status', {}],
      ['#connector-approval', {}],
      ['#connector-connected', connected],
      ['#connected-return', link],
    ]);
    runInNewContext(script, {
      document: {
        querySelector: (selector: string) => elements.get(selector),
        querySelectorAll: () => [],
      },
      window: { location: { replace }, matchMedia: () => ({ matches: true }), setTimeout },
      URL,
      URLSearchParams,
      FormData: class {
        decision = decision;
      },
      fetch: async () => ({ ok: true, json: async () => ({ redirect }) }),
    });
    const pending = submit({ preventDefault: vi.fn() });
    await vi.advanceTimersByTimeAsync(0);
    expect(connected.hidden).toBe(decision !== 'allow');
    if (decision === 'allow') {
      expect(link.href).toBe(redirect);
      expect(focus).toHaveBeenCalledOnce();
    }
    if (delay) {
      await vi.advanceTimersByTimeAsync(delay - 1);
      expect(replace).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
    }
    await pending;
    if (delay === null) expect(replace).not.toHaveBeenCalled();
    else expect(replace).toHaveBeenCalledWith(redirect);
  } finally {
    vi.useRealTimers();
  }
});
