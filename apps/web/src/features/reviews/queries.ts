import type { ReviewsPayload } from '@open-academy/engine/api';
import { queryOptions } from '@tanstack/react-query';
import { getJson } from '../../api/query-client.js';
export const reviewsQueryOptions = () =>
  queryOptions({
    queryKey: ['reviews'] as const,
    queryFn: ({ signal }) => getJson<ReviewsPayload>('/api/reviews', 'Reviews unavailable', signal),
  });

export const dueReviewCountQueryOptions = () =>
  queryOptions({
    queryKey: ['reviews', 'due-count'] as const,
    queryFn: ({ signal }) =>
      getJson<Pick<ReviewsPayload, 'dueNow'>>(
        '/api/reviews/due-count',
        'Reviews unavailable',
        signal,
      ),
  });
