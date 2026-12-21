import { expect, test } from 'vitest';
import {
  authorizationCodeMs,
  authorizationRequest,
  callback,
  callbackSource,
} from './authorization.js';

const cursorRedirects = [
  'cursor://anysphere.cursor-mcp/oauth/callback',
  'https://www.cursor.com/agents/mcp/oauth/callback',
  'http://localhost:8787/callback',
];

test('authorization codes last long enough to copy a prompt before continuing', () => {
  expect(authorizationCodeMs).toBeGreaterThanOrEqual(5 * 60 * 1000);
});

test('authorization requests may omit resource and still reject a malformed one', () => {
  const request = {
    response_type: 'code',
    client_id: '3f1c0a6e-8b24-4d91-9c5a-2e7f0b1d4a68',
    redirect_uri: 'https://chatgpt.com/connector/oauth/callback',
    code_challenge_method: 'S256',
    code_challenge: 'a'.repeat(43),
    state: 'openai-state',
  };
  expect(authorizationRequest.safeParse(request).success).toBe(true);
  expect(
    authorizationRequest.safeParse({
      ...request,
      resource: 'https://app.openacademy.dev/api/mcp/study',
    }).success,
  ).toBe(true);
  expect(authorizationRequest.safeParse({ ...request, resource: 'not a URI' }).success).toBe(false);
});

test('accepts Cursor registration callbacks and other private-use app schemes', () => {
  expect(callback.array().safeParse(cursorRedirects).success).toBe(true);
  for (const uri of [
    'vscode://vscode.git/auth',
    'vscode-insiders://file/path',
    'windsurf://auth/callback',
    'claude://anthropic/callback',
    'myapp:/oauth2redirect/example-provider',
    'https://example.com/callback',
    'http://127.0.0.1/callback',
    'http://[::1]/callback',
  ]) {
    expect(callback.safeParse(uri).success, uri).toBe(true);
  }
  expect(callbackSource(cursorRedirects[0])).toBe('cursor:');
  expect(callbackSource('http://localhost:8787/callback')).toBe('http://localhost:8787');
  expect(callbackSource('https://www.cursor.com/agents/mcp/oauth/callback')).toBe(
    'https://www.cursor.com',
  );
});

test('rejects dangerous, non-loopback, and malformed callbacks without throwing', () => {
  for (const uri of [
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    'javascript://example.com/cb',
    'data:text/html,hi',
    'vbscript:msgbox(1)',
    'file:///etc/passwd',
    'blob:https://example.com/uuid',
    'about:blank',
    'http://example.com/callback',
    'http://localhost.evil.com/callback',
    'https://user:pass@example.com/cb',
    'https://example.com/cb#fragment',
    'cursor:',
    'not a URI: ProngBot registration check',
  ]) {
    expect(() => callback.safeParse(uri)).not.toThrow();
    expect(callback.safeParse(uri).success, uri).toBe(false);
  }
});
