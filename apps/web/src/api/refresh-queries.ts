import type { QueryClient, QueryFilters } from '@tanstack/react-query';

export async function refreshQueries(client: QueryClient, filters: QueryFilters = {}) {
  const fetching = client.getQueryCache().findAll({ ...filters, fetchStatus: 'fetching' });
  const replaced = new Set(fetching);

  // A normal invalidation joins a first fetch and lets its old response mark the cache fresh.
  // Replace it synchronously so existing loaders follow the new promise without a route error.
  const replacements = fetching.map((query) => {
    query.invalidate();
    void query.cancel({ silent: true });
    const replacement = query.fetch().catch(() => undefined);
    return query.state.fetchStatus === 'paused' ? undefined : replacement;
  });

  await Promise.all([
    client.invalidateQueries({
      ...filters,
      predicate: (query) => !replaced.has(query) && (filters.predicate?.(query) ?? true),
    }),
    ...replacements,
  ]);
}
