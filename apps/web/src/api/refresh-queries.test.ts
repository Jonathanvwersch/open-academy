import { QueryClient, type QueryFunctionContext } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { refreshQueries } from './refresh-queries.js';

describe('refreshQueries', () => {
  it.each([undefined, 'cached'])(
    'replaces an older pending read without rejecting its caller (cached data %s)',
    async (cached) => {
      const client = new QueryClient();
      const queryKey = ['reviews'] as const;
      if (cached) client.setQueryData(queryKey, cached);
      let releaseOldResponse: (() => void) | undefined;
      const oldResponse = new Promise<string>((resolve) => {
        releaseOldResponse = () => resolve('old');
      });
      let oldSignal: AbortSignal | undefined;
      const read = vi
        .fn<(context: QueryFunctionContext) => Promise<string>>()
        .mockImplementationOnce(({ signal }) => {
          oldSignal = signal;
          return oldResponse;
        })
        .mockResolvedValueOnce('saved');

      const opening = client.fetchQuery({ queryKey, queryFn: read, staleTime: 0 });
      await refreshQueries(client, { queryKey });
      expect(oldSignal?.aborted).toBe(true);
      expect(await opening).toBe('saved');
      expect(read).toHaveBeenCalledTimes(2);

      releaseOldResponse?.();
      await oldResponse;
      expect(client.getQueryData(queryKey)).toBe('saved');
    },
  );

  it('marks inactive matches stale and keeps unrelated cached data fresh', async () => {
    const client = new QueryClient();
    client.setQueryData(['reviews'], 'cached');
    client.setQueryData(['exercise', 'vectors'], 'prefetched');
    await refreshQueries(client, { queryKey: ['reviews'] });
    expect(client.getQueryState(['reviews'])?.isInvalidated).toBe(true);
    expect(client.getQueryState(['exercise', 'vectors'])?.isInvalidated).toBe(false);
  });
});
