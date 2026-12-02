import { QueryClient } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { invalidateStudyPlanQueries, learnQueryOptions } from '../course/queries.js';
import { studyMapQueryOptions } from './queries.js';

it('shares the Learn fetch with Up next and refreshes both after a change', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } });
  const request = vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
    Response.json({
      activeSubjects: [{ id: 'math', title: 'Math' }],
      focusSubjectId: request.mock.calls.length === 1 ? null : 'math',
      upNext: { upcoming: [], finished: [] },
    }),
  );
  const options = studyMapQueryOptions();
  try {
    await client.fetchQuery(learnQueryOptions());
    const first = await client.fetchQuery(options);
    expect(options.select?.(first).focusSubjectTitle).toBeNull();
    expect(request).toHaveBeenCalledTimes(1);

    await invalidateStudyPlanQueries(client);
    const [map, learn] = await Promise.all([
      client.fetchQuery(options),
      client.fetchQuery(learnQueryOptions()),
    ]);
    expect(options.select?.(map).focusSubjectTitle).toBe('Math');
    expect(learn.focusSubjectId).toBe('math');
    expect(request).toHaveBeenCalledTimes(2);
  } finally {
    request.mockRestore();
    client.clear();
  }
});
