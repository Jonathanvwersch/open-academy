import { useQuery } from '@tanstack/react-query';
import { getJson } from '../../api/query-client.js';
import type { Draft } from './saved-lesson-series.js';

export const libraryDraftsKey = ['private-drafts'] as const;
export const libraryDraftKey = (id: string) => ['private-draft', id] as const;

export function useLibraryDrafts() {
  return useQuery({
    queryKey: libraryDraftsKey,
    queryFn: ({ signal }) =>
      getJson<Draft[]>('/api/drafts', 'Could not load your lessons and drafts.', signal),
  });
}
