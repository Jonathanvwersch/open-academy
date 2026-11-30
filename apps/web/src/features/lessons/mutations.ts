import type { LessonRunPayload } from '@open-academy/engine/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiFetch } from '../../api/authenticated-fetch.js';
import { invalidateCourseStudyQueries } from '../course/queries.js';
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
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueriesData({ queryKey }, (previous: LessonRunPayload | undefined) =>
        previous ? { ...previous, run: null } : previous,
      );
      await Promise.all([
        invalidateCourseStudyQueries(queryClient),
        queryClient.invalidateQueries({ queryKey }),
        queryClient.invalidateQueries({ queryKey: lessonQueryOptions(conceptId).queryKey }),
        queryClient.invalidateQueries({ queryKey: lessonReviewQueryOptions(conceptId).queryKey }),
        queryClient.invalidateQueries({ queryKey: sessionQueryKeyRoot }),
      ]);
      toast(`${topicTitle} restarted`);
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
}
