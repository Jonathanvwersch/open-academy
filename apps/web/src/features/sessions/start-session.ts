import type { TodayPayload } from '@open-academy/engine/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { apiFetch } from '../../api/authenticated-fetch.js';
import { invalidateSessionPlanQueries } from '../course/queries.js';

export function useStartSession(
  sessionKind: TodayPayload['sessionKind'],
  requestedReviews = false,
) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: async () => {
      const response = await apiFetch('/api/sessions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          kind: sessionKind,
          ...(requestedReviews ? { requestedReviews: true } : {}),
        }),
      });
      if (!response.ok) throw new Error('Could not start session');
      return response.json() as Promise<{ id: string; reviewActivityId?: string }>;
    },
    onSuccess: async ({ id, reviewActivityId }) => {
      void invalidateSessionPlanQueries(queryClient);
      await navigate({
        to: '/session/$id',
        params: { id },
        search: { activity: reviewActivityId },
      });
    },
  });
}
