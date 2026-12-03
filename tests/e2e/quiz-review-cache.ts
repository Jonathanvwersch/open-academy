import { expect, type Page } from '@playwright/test';

export async function watchReviewsCache(page: Page) {
  const cachedReviews = () =>
    page.evaluate(() => {
      const queryClient = (
        window as Window & {
          __academyQueryClient?: {
            getQueryState: (
              queryKey: readonly unknown[],
            ) => { data?: { dueNow: number }; dataUpdateCount: number } | undefined;
          };
        }
      ).__academyQueryClient;
      const state = queryClient?.getQueryState(['reviews', 'due-count']);
      return state?.data
        ? { dueNow: state.data.dueNow, updates: state.dataUpdateCount }
        : undefined;
    });

  await expect.poll(cachedReviews).not.toBeUndefined();
  const before = (await cachedReviews())?.updates ?? 0;
  expect(before).toBeGreaterThan(0);

  return async (quizId: string, headers: Record<string, string>) => {
    // Refresh the quiz's clock without replacing the Reviews cache.
    await page.evaluate(async (id) => {
      const queryClient = (
        window as Window & {
          __academyQueryClient?: {
            invalidateQueries: (filters: { queryKey: readonly unknown[] }) => Promise<void>;
          };
        }
      ).__academyQueryClient;
      if (!queryClient) throw new Error('Query client test hook is unavailable');
      await queryClient.invalidateQueries({ queryKey: ['quiz', id] });
    }, quizId);
    await expect(page.getByRole('heading', { name: 'Quiz results' })).toBeVisible();
    await expect.poll(async () => (await cachedReviews())?.updates ?? 0).toBeGreaterThan(before);

    const reviews = await page.request.get('/api/reviews', { headers });
    expect(reviews.ok()).toBe(true);
    const { dueNow } = (await reviews.json()) as { dueNow: number };
    expect(dueNow).toBeGreaterThan(0);
    expect(await cachedReviews()).toMatchObject({ dueNow });
  };
}
