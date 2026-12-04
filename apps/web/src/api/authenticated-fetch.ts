import { type LearnerChange, notifyLearnerChanged } from './learner-changes.js';

let redirectingToLogin = false;

export async function apiFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
  change: LearnerChange = 'changed',
): Promise<Response> {
  const headers = new Headers(input instanceof Request ? input.headers : undefined);
  new Headers(init?.headers).forEach((value, name) => {
    headers.set(name, value);
  });
  headers.set('X-Time-Zone', Intl.DateTimeFormat().resolvedOptions().timeZone);
  const response = await fetch(input, { ...init, headers });
  const method = init?.method ?? (input instanceof Request ? input.method : 'GET');
  if (
    response.ok &&
    !['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase()) &&
    !response.headers.get('Content-Type')?.includes('text/event-stream')
  ) {
    notifyLearnerChanged(change);
  }
  if (
    !init?.signal?.aborted &&
    response.status === 401 &&
    typeof window !== 'undefined' &&
    window.location.pathname.replace(/\/$/, '') !== '/login' &&
    !redirectingToLogin
  ) {
    redirectingToLogin = true;
    const redirect = `${window.location.pathname}${window.location.search}`;
    window.location.replace(`/login?redirect=${encodeURIComponent(redirect)}`);
  }
  return response;
}
