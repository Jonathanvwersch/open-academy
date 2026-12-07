import { expect, test } from '@playwright/test';
import { env } from '../../apps/api/src/config.js';
import { createDb } from '../../apps/api/src/db/client.js';
import { lessonRuns, users, xpEvents } from '../../apps/api/src/db/schema.js';
import { loadContentFixture } from '../../apps/api/tests/content-test-utils.js';

const db = createDb(env.TEST_DATABASE_URL);
const now = '2026-01-01T12:00:00.000Z';

test.skip(
  process.env.PLAYWRIGHT_CONTENT_DIR !== 'content',
  'The timed quiz needs eight unrelated learned topics from the full curriculum.',
);

test.afterAll(async () => {
  await db.$client.end();
});

test('@authored returning from the timed quiz intro keeps the queue and the quiz unstarted', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const content = await loadContentFixture('content');
  await db.delete(users);
  const [user] = await db
    .insert(users)
    .values({
      displayName: 'Timed quiz learner',
      timezone: 'UTC',
      startDate: '2026-01-01',
      activeCourseId: 'ml-foundations',
    })
    .returning();
  await db.insert(lessonRuns).values(
    content.lessons.map(({ concept }) => ({
      userId: user.id,
      conceptId: concept,
      status: 'completed' as const,
      completedAt: new Date(now),
    })),
  );
  await db.insert(xpEvents).values({
    userId: user.id,
    amount: 150,
    kind: 'knowledge_point',
    sourceKey: 'e2e:timed-quiz-home',
    earnedAt: new Date(now),
    localDate: '2026-01-01',
  });
  const headers = { 'x-now': now, 'x-time-zone': 'UTC' };
  await page.route('**/api/**', (route) =>
    route.continue({ headers: { ...route.request().headers(), ...headers } }),
  );
  const session = await page.request.post('/api/sessions', {
    data: { budgetMinutes: 120 },
    headers,
  });
  expect(session.ok()).toBe(true);

  await page.goto('/');
  const nextUp = page.locator('[data-slot="card"]').filter({
    has: page.getByRole('heading', { name: 'Next up', exact: true }),
  });
  const quiz = nextUp.getByRole('listitem').filter({
    has: page.getByRole('heading', { name: 'Timed quiz', exact: true }),
  });
  const badge = quiz.getByText('In progress', { exact: true });
  await expect(quiz).toBeVisible();
  const taskTitles = nextUp.getByRole('listitem').getByRole('heading');
  const queuedTitles = await taskTitles.allTextContents();
  expect(queuedTitles.length).toBeGreaterThan(1);
  await expect(badge).toHaveCount(0);

  const resume = nextUp.getByRole('link', { name: 'Resume session' });
  await resume.click();
  const openQuiz = page.getByRole('button', { name: 'Open quiz' });
  await expect(openQuiz).toBeVisible();
  await expect(page.getByRole('timer')).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL('/');
  await expect(taskTitles).toHaveText(queuedTitles);
  await page.reload();
  await expect(taskTitles).toHaveText(queuedTitles);
  await expect(badge).toHaveCount(0);

  await resume.click();
  await openQuiz.click();
  await expect(page.getByRole('timer')).toBeVisible();
  await page.goto('/');
  await expect(badge).toBeVisible();
  await expect(taskTitles).toHaveText(queuedTitles);
});
