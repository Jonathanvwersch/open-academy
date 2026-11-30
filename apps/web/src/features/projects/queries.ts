import type { ProjectPayload } from '@open-academy/engine/api';
import { queryOptions } from '@tanstack/react-query';
import { getJson } from '../../api/query-client.js';
export const projectQueryOptions = (projectId: string) =>
  queryOptions({
    queryKey: ['project', projectId] as const,
    queryFn: ({ signal }) =>
      getJson<ProjectPayload>(
        `/api/projects/${encodeURIComponent(projectId)}`,
        'Project unavailable',
        signal,
      ),
  });
