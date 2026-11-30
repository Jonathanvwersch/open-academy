import { apiFetch } from './authenticated-fetch.js';

export async function getJson<T>(url: string, message: string, signal?: AbortSignal): Promise<T> {
  const response = await apiFetch(url, { signal });
  if (!response.ok) throw new Error(message);
  return (await response.json()) as T;
}
