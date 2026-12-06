import type { TutoringMemoryUpdate } from '@open-academy/engine/api';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { timeSensitiveRefetchInterval } from '../../api/query-client.js';
import { refreshQueries } from '../../api/refresh-queries.js';
import {
  memoryQueryKey,
  readLearnerMemory,
  writeLearnerMemory,
} from '../../api/tutoring-memory.js';
import { invalidateSessionPlanQueries } from '../course/queries.js';

export function useLearnerMemory(search: string) {
  return useInfiniteQuery({
    queryKey: [...memoryQueryKey, 'notes', search],
    initialPageParam: null as string | null,
    queryFn: ({ signal, pageParam }) =>
      readLearnerMemory({ query: search || undefined, cursor: pageParam ?? undefined }, signal),
    refetchOnWindowFocus: 'always',
    refetchInterval: (query) => {
      const memory = query.state.data?.pages[0];
      return timeSensitiveRefetchInterval(
        Boolean(
          memory?.preferences.reviewQuietHours ||
            memory?.reviewsPausedUntil ||
            memory?.overrides.length,
        ),
      );
    },
    getNextPageParam: (page) => page.nextCursor,
  });
}

export type SaveMemoryChange = (change: TutoringMemoryUpdate, onSaved?: () => void) => void;

export function useSaveMemoryChange() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: writeLearnerMemory,
    onError: () => void refreshQueries(client, { queryKey: memoryQueryKey }),
    onSuccess: async (_result, change) => {
      const refreshPlan =
        change.action === 'pause_reviews' ||
        change.action === 'resume_reviews' ||
        change.action === 'clear_memory' ||
        (change.action === 'set_preferences' && 'reviewQuietHours' in change.preferences);
      await Promise.all([
        refreshQueries(client, { queryKey: memoryQueryKey }),
        refreshPlan && invalidateSessionPlanQueries(client),
      ]);
    },
  });
}
