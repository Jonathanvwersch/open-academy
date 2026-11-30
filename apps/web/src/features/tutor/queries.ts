import type { TutorStatus, TutorThreadDetail, TutorThreadSummary } from '@open-academy/engine/api';
import { queryOptions } from '@tanstack/react-query';
import { getJson } from '../../api/query-client.js';
export const tutorStatusQueryOptions = () =>
  queryOptions({
    queryKey: ['tutor', 'status'] as const,
    queryFn: ({ signal }) =>
      getJson<TutorStatus>('/api/tutor/status', 'Tutor availability unavailable', signal),
    staleTime: Infinity,
  });

export const tutorThreadsQueryOptions = () =>
  queryOptions({
    queryKey: ['tutor', 'threads'] as const,
    queryFn: ({ signal }) =>
      getJson<TutorThreadSummary[]>(
        '/api/tutor/threads',
        'Tutor conversations unavailable',
        signal,
      ),
  });

export const tutorThreadQueryOptions = (id: string) =>
  queryOptions({
    queryKey: ['tutor', 'thread', id] as const,
    queryFn: ({ signal }) =>
      getJson<TutorThreadDetail>(
        `/api/tutor/threads/${encodeURIComponent(id)}`,
        'Tutor conversation unavailable',
        signal,
      ),
  });
