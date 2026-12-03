import type { TutorStatus, TutorThreadDetail, TutorThreadSummary } from '@open-academy/engine/api';
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import { apiFetch } from '../../api/authenticated-fetch.js';
import { getJson } from '../../api/query-client.js';
export const tutorStatusQueryOptions = () =>
  queryOptions({
    queryKey: ['tutor', 'status'] as const,
    // Keep the application-wide availability read in flight across shell remounts.
    queryFn: () => getJson<TutorStatus>('/api/tutor/status', 'Tutor availability unavailable'),
    staleTime: Infinity,
  });

export class TutorHistoryError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function historyPage<T>(url: string, message: string, signal?: AbortSignal, before?: string) {
  const response = await apiFetch(before ? `${url}?before=${encodeURIComponent(before)}` : url, {
    signal,
    headers: { 'X-History-Limit': '40' },
  });
  if (!response.ok) throw new TutorHistoryError(message, response.status);
  return { value: (await response.json()) as T, next: response.headers.get('X-Next-Cursor') };
}

export const tutorThreadsQueryOptions = () =>
  infiniteQueryOptions({
    queryKey: ['tutor', 'threads'] as const,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ signal, pageParam }) =>
      historyPage<TutorThreadSummary[]>(
        '/api/tutor/threads',
        'Tutor conversations unavailable',
        signal,
        pageParam,
      ),
    getNextPageParam: (page) => page.next,
    select: (data) => [
      ...new Map(
        data.pages.flatMap((page) => page.value).map((thread) => [thread.id, thread]),
      ).values(),
    ],
  });

export async function fetchTutorThread(id: string, signal?: AbortSignal, before?: string) {
  const page = await historyPage<TutorThreadDetail>(
    `/api/tutor/threads/${encodeURIComponent(id)}`,
    'Tutor conversation unavailable',
    signal,
    before,
  );
  return { ...page.value, olderCursor: page.next };
}

export const tutorThreadQueryOptions = (id: string) =>
  queryOptions({
    queryKey: ['tutor', 'thread', id] as const,
    queryFn: ({ signal }): Promise<TutorThreadDetail> => fetchTutorThread(id, signal),
  });
