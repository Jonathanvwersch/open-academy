import type { ActiveSessionPayload, SessionPayload, TodayPayload } from '@open-academy/engine/api';
import { queryOptions } from '@tanstack/react-query';
import { getJson, timeSensitiveRefetchInterval } from '../../api/query-client.js';

export function chosenActivity(
  session: Pick<SessionPayload, 'activities' | 'current'>,
  requestedId?: string,
) {
  const requested = session.activities.find((activity) => activity.id === requestedId);
  return requested && session.current.openableIds.includes(requested.id)
    ? requested
    : session.activities.find((activity) => activity.id === session.current.activityId);
}

export const sessionQueryKeyRoot = ['session'] as const;

export const activeSessionQueryOptions = () =>
  queryOptions({
    queryKey: [...sessionQueryKeyRoot, 'active'] as const,
    queryFn: ({ signal }) =>
      getJson<ActiveSessionPayload | null>(
        '/api/sessions/active',
        'Could not load active session',
        signal,
      ),
  });

export const todayQueryOptions = () =>
  queryOptions({
    queryKey: ['today'] as const,
    queryFn: ({ signal }) => getJson<TodayPayload>('/api/today', 'Could not load Today', signal),
    refetchInterval: (query) =>
      timeSensitiveRefetchInterval(query.state.data?.reviewsPaused !== undefined),
  });

export const sessionQueryOptions = (id: string) =>
  queryOptions({
    queryKey: [...sessionQueryKeyRoot, id] as const,
    queryFn: ({ signal }) =>
      getJson<SessionPayload>(
        `/api/sessions/${encodeURIComponent(id)}`,
        'Session not found',
        signal,
      ),
    refetchInterval: (query) =>
      timeSensitiveRefetchInterval(query.state.data?.reviewsPaused !== undefined),
  });
