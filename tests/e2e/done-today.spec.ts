import { expect, test } from '@playwright/test';
import { env } from '../../apps/api/src/config.js';
import { createDb } from '../../apps/api/src/db/client.js';
import { sessionActivities, studySessions, users, xpEvents } from '../../apps/api/src/db/schema.js';
import { enrollInDefaultCourse } from './course-start.js';

const db = createDb(env.TEST_DATABASE_URL);
const now = '2026-01-01T12:00:00.000Z';

test.afterAll(async () => {
  await db.$client.end();
});

test('Done today shows mixed review topics and avoids repeating a fallback label', async ({
  page,
}, testInfo) => {
  await page.route('**/api/**', (route) =>
    route.continue({ headers: { ...route.request().headers(), 'x-now': now } }),
  );
  await db.delete(users);
  const [user] = await db
    .insert(users)
    .values({ displayName: 'Review learner', timezone: 'UTC', startDate: '2026-01-01' })
    .returning();
  await enrollInDefaultCourse(db, user.id);
  const [session] = await db
    .insert(studySessions)
    .values({
      userId: user.id,
      kind: 'weekday',
      plannedMinutes: 30,
      status: 'completed',
      startedAt: new Date('2026-01-01T11:00:00.000Z'),
      endedAt: new Date(now),
    })
    .returning();
  const [mixed] = await db
    .insert(sessionActivities)
    .values(
      [
        ['vectors-fixture-1-basics', 'vectors-fixture-2-basics', 'derivatives-fixture-1-basics'],
        [],
      ].map((exerciseIds, idx): typeof sessionActivities.$inferInsert => ({
        sessionId: session.id,
        idx,
        kind: 'review',
        exerciseIds,
        plannedMinutes: 8,
        status: 'completed',
        completedAt: new Date(now),
      })),
    )
    .returning();
  await db.insert(xpEvents).values({
    userId: user.id,
    kind: 'activity',
    sourceKey: `activity:${mixed.id}`,
    amount: 8,
    earnedAt: new Date(now),
    localDate: '2026-01-01',
  });

  await page.goto('/');
  const done = page.locator('[data-slot="card"]').filter({
    has: page.getByRole('heading', { name: 'Done today', exact: true }),
  });
  const mixedReview = done.getByRole('listitem').filter({ hasText: 'Mixed review' });
  await expect(mixedReview.getByText('Vectors, Derivatives', { exact: true })).toBeVisible();
  await expect(mixedReview.getByText('+8 XP', { exact: true })).toBeVisible();
  await expect(done.getByText('Review', { exact: true })).toHaveCount(1);
  await done.screenshot({ path: testInfo.outputPath('done-today-desktop.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  await done.screenshot({ path: testInfo.outputPath('done-today-mobile.png') });
});
