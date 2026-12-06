import type { TutoringMemoryUpdate } from '@open-academy/engine/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { timeSensitiveRefetchInterval } from '../../api/query-client.js';
import { refreshQueries } from '../../api/refresh-queries.js';
import {
  memoryQueryKey,
  readLearnerMemory,
  writeLearnerMemory,
} from '../../api/tutoring-memory.js';
import { invalidateSessionPlanQueries } from '../course/queries.js';

export function useLearnerMemory() {
  return useQuery({
    queryKey: [...memoryQueryKey, 'settings'],
    queryFn: ({ signal }) => readLearnerMemory({}, signal),
    refetchOnWindowFocus: 'always',
    refetchInterval: (query) => {
      const memory = query.state.data;
      return timeSensitiveRefetchInterval(
        Boolean(
          memory?.preferences.reviewQuietHours ||
            memory?.reviewsPausedUntil ||
            memory?.overrides.length,
        ),
      );
    },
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
