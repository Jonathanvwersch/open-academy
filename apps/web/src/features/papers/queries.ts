import type { PapersPayload } from '@open-academy/engine/api';
import { queryOptions } from '@tanstack/react-query';
import { getJson } from '../../api/query-client.js';
export const papersQueryOptions = () =>
  queryOptions({
    queryKey: ['papers'] as const,
    queryFn: ({ signal }) => getJson<PapersPayload>('/api/papers', 'Could not load papers', signal),
  });

export const paperQueryOptions = (paperId: string) =>
  queryOptions({
    queryKey: ['paper', paperId] as const,
    queryFn: ({ signal }) =>
      getJson<{
        paper: {
          id: string;
          title: string;
          authors: string;
          year: number;
          est_minutes: number;
          source: { arxiv: string } | { url: string };
          questions: Array<{ id: string; kind: string; prompt: string }>;
          why_this_week: string;
          how_to_read: string;
          summary: {
            prompt: string;
            rubric?: Array<{ id: string; criterion: string; weight: number; required: boolean }>;
          };
        };
        progress: {
          lastPage: number;
          notes: Record<string, string>;
          summary: string | null;
          summaryJudgement: unknown;
        } | null;
        originalUrl: string;
      }>(`/api/papers/${encodeURIComponent(paperId)}`, 'Paper not found', signal),
  });

export function paperStatusLabel(
  status: PapersPayload['units'][number]['papers'][number]['status'],
) {
  return status === 'not_started' ? 'Not started' : status === 'reading' ? 'Reading' : 'Completed';
}
