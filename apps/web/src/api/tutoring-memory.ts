import type {
  TutoringMemoryPayload,
  TutoringMemoryRequest,
  TutoringMemoryUpdate,
} from '@open-academy/engine/api';
import { apiFetch } from './authenticated-fetch.js';
import { getJson } from './query-client.js';

export const memoryQueryKey = ['tutoring-memory'] as const;

export function readLearnerMemory(request: TutoringMemoryRequest, signal?: AbortSignal) {
  const parameters = new URLSearchParams();
  for (const [key, value] of Object.entries(request)) {
    if (value !== undefined) parameters.set(key, value);
  }
  return getJson<TutoringMemoryPayload>(
    `/api/settings/tutoring-memory?${parameters}`,
    'Could not load learner memory.',
    signal,
  );
}

export async function writeLearnerMemory(change: TutoringMemoryUpdate) {
  const response = await apiFetch('/api/settings/tutoring-memory', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(change),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error ?? 'Could not save the change. Please try again.');
  }
}
