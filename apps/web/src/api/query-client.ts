import { apiFetch } from './authenticated-fetch.js';

export async function getJson<T>(url: string, message: string, signal?: AbortSignal): Promise<T> {
  const response = await apiFetch(url, { signal });
  if (!response.ok) throw new Error(message);
  return (await response.json()) as T;
}

// Quiet hours use minute precision. TanStack only polls while the query is
// observed in a visible tab, and disables the timer once the rule expires.
export const timeSensitiveRefetchInterval = (active: boolean) => (active ? 60_000 : false);
