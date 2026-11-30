import type { LessonRunPayload } from '@open-academy/engine/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiFetch } from '../../api/authenticated-fetch.js';
import { refreshQueries } from '../../api/refresh-queries.js';
import { invalidateLearningProgressQueries } from '../course/queries.js';
import { sessionQueryKeyRoot } from '../sessions/queries.js';
import { lessonQueryOptions, lessonReviewQueryOptions, lessonRunQueryKey } from './queries.js';

export function useRestartTopic() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ conceptId }: { conceptId: string; topicTitle: string }) => {
      const response = await apiFetch(`/api/concepts/${encodeURIComponent(conceptId)}/restart`, {
        method: 'POST',
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: unknown } | null;
        throw new Error(
          typeof body?.error === 'string' ? body.error : 'Could not restart this topic',
        );
      }
    },
    onSuccess: async (_data, { conceptId, topicTitle }) => {
      const queryKey = lessonRunQueryKey(conceptId);
      await queryClient.cancelQueries({
        queryKey,
        predicate: (query) => query.state.data !== undefined,
      });
      queryClient.setQueriesData({ queryKey }, (previous: LessonRunPayload | undefined) =>
        previous ? { ...previous, run: null } : previous,
      );
      await Promise.all([
        invalidateLearningProgressQueries(queryClient),
        refreshQueries(queryClient, { queryKey }),
        refreshQueries(queryClient, { queryKey: lessonQueryOptions(conceptId).queryKey }),
        refreshQueries(queryClient, { queryKey: lessonReviewQueryOptions(conceptId).queryKey }),
        refreshQueries(queryClient, { queryKey: sessionQueryKeyRoot }),
      ]);
      toast(`${topicTitle} restarted`);
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
}
