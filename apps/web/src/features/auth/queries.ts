import type { AuthPayload } from '@open-academy/engine/api';
import { queryOptions } from '@tanstack/react-query';
import { getJson } from '../../api/query-client.js';
export const authQueryOptions = () =>
  queryOptions({
    queryKey: ['auth', 'me'] as const,
    queryFn: ({ signal }) =>
      getJson<AuthPayload>('/api/auth/me', 'Could not check authentication', signal),
    staleTime: Infinity,
  });
