import { expect, test } from '@playwright/test';
import { env } from '../../apps/api/src/config.js';
import { createDb } from '../../apps/api/src/db/client.js';
import { sessionActivities, studySessions, users } from '../../apps/api/src/db/schema.js';
import { enrollInDefaultCourse } from './course-start.js';

const db = createDb(env.TEST_DATABASE_URL);
test.afterAll(() => db.$client.end());

async function startMixedReview(exerciseIds: string[]) {
  await db.delete(users);
  const [user] = await db
    .insert(users)
    .values({
      displayName: 'Resume review learner',
      timezone: 'UTC',
      startDate: '2026-01-01',
    })
    .returning();
  if (!user) throw new Error('Could not create learner');
  await enrollInDefaultCourse(db, user.id);
  const [session] = await db
    .insert(studySessions)
    .values({
      userId: user.id,
      plannedMinutes: 20,
      status: 'active',
      kind: 'weekday',
      startedAt: new Date('2026-01-01T12:00:00Z'),
    })
    .returning();
  if (!session) throw new Error('Could not create review session');
  await db.insert(sessionActivities).values([
    { sessionId: session.id, idx: 0, kind: 'mixed_quiz', plannedMinutes: 10, status: 'planned' },
    {
      sessionId: session.id,
      idx: 1,
      kind: 'review',
      plannedMinutes: 10,
      status: 'in_progress',
      exerciseIds,
    },
  ]);
  return session.id;
}

test('Resume opens the mixed review shown first on Learn', async ({ page }) => {
  await startMixedReview(['vectors-fixture-1-basics', 'derivatives-fixture-1-basics']);
  await page.goto('/');
  const tasks = page
    .locator('[data-slot="card"]')
    .filter({
      has: page.getByRole('heading', { name: 'Next up' }),
    })
    .getByRole('listitem');
  await expect(tasks.first()).toContainText('Mixed review');
  await expect(tasks.first()).toContainText('In progress');
  await expect(tasks.nth(1)).toContainText('Timed quiz');
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await tasks.first().screenshot({ path: `test-results/screenshots/resume-review-${width}.png` });
  }
  await page.getByRole('link', { name: 'Resume session' }).click();
  await expect(page.getByRole('heading', { name: 'Mixed review' })).toBeVisible();
});

test('forgotten choices and written reviews reveal the answer and continue immediately', async ({
  page,
}) => {
  const id = await startMixedReview([
    'sl-check-target',
    'vectors-dot-product',
    'sl-explain-setup',
    'vectors-magnitude',
  ]);
  await page.goto(`/session/${id}`);
  const card = page.getByTestId('session-exercise');
  const lapse = card.getByRole('button', { name: "I don't remember" });
  for (const [width, explanation] of [
    [1280, 'The target is what we want to predict'],
    [390, 'The vectors are orthogonal.'],
    [390, 'Predict delivery time in minutes'],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await expect(lapse).toHaveAttribute('data-variant', 'link');
    const submit = card.getByRole('button', { name: 'Submit answer' });
    expect((await lapse.boundingBox())?.y).toBeGreaterThan(
      (await submit.boundingBox())?.y ?? Infinity,
    );
    await card.screenshot({ path: `test-results/screenshots/recall-${width}.png` });
    const request = page.waitForRequest('**/api/attempts');
    await lapse.click();
    const body = (await request).postDataJSON();
    expect(body).toMatchObject({ mode: 'review', dontRemember: true });
    expect(body).not.toHaveProperty('answer');
    await expect(card).toContainText(explanation);
    await expect(lapse).toHaveCount(0);
    if (body.exerciseId === 'sl-check-target')
      await expect(card.locator('[data-option-state="correct"]')).toContainText(
        "Tomorrow's demand in MW",
      );
    if (body.exerciseId === 'vectors-dot-product')
      await expect(card).toContainText('orthogonal, perpendicular');
    await expect(card.getByRole('button', { name: /Try again|Submit again/ })).toHaveCount(0);
    await card.getByRole('button', { name: 'Continue' }).click();
  }
  await expect(card).toContainText('Find the magnitude');
});

test('a pending or failed review lapse cannot reveal the answer', async ({ page }) => {
  const id = await startMixedReview(['sl-check-target', 'vectors-dot-product']);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/session/${id}`);
  const card = page.getByTestId('session-exercise');
  const lapse = card.getByRole('button', { name: "I don't remember" });
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    '**/api/attempts',
    async (route) => {
      await pending;
      await route.abort();
    },
    { times: 1 },
  );
  await lapse.click();
  try {
    await expect(lapse).toBeDisabled();
    await expect(card.getByRole('button', { name: 'Submit answer' })).toBeDisabled();
    await card.screenshot({ path: 'test-results/screenshots/recall-pending.png' });
  } finally {
    release();
  }
  await expect(card.getByRole('alert')).toContainText('Your answer was not saved');
  await expect(card).not.toContainText('The target is what we want to predict');
  await card.screenshot({ path: 'test-results/screenshots/recall-error.png' });
  await lapse.click();
  await expect(card).toContainText('The target is what we want to predict');
});
