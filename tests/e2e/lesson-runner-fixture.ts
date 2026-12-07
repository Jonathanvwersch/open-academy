import { expect, type Page } from '@playwright/test';
import { env } from '../../apps/api/src/config.js';
import { createDb } from '../../apps/api/src/db/client.js';
import { users } from '../../apps/api/src/db/schema.js';
import { enrollInDefaultCourse } from './course-start.js';

export const conceptId = 'supervised-learning';

export async function resetLessonRunnerLearner() {
  const db = createDb(env.TEST_DATABASE_URL);
  await db.delete(users);
  const [user] = await db
    .insert(users)
    .values({
      displayName: 'Lesson runner E2E learner',
      timezone: 'UTC',
      startDate: '2026-01-01',
      prefs: { scheduleMinutes: 60 },
    })
    .returning({ id: users.id });
  if (!user) throw new Error('Could not create lesson runner learner');
  await enrollInDefaultCourse(db, user.id);
  await db.$client.end();
}

export async function createSession(page: Page, focusConcept = true, waitForRun = true) {
  await page.goto('/');
  const session = await page.evaluate(async (concept) => {
    const response = await fetch('/api/sessions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        budgetMinutes: 60,
        ...(concept ? { focusConceptId: 'supervised-learning' } : {}),
      }),
    });
    return { status: response.status, session: await response.json() };
  }, focusConcept);
  expect(session.status).toBe(201);
  expect(
    session.session.activities.find(
      (activity: { conceptId: string }) => activity.conceptId === conceptId,
    ).exerciseIds,
  ).toEqual(['sl-explain-setup']);
  await page.goto(`/session/${session.session.id}`);
  await expect(page.getByRole('heading', { name: 'Supervised learning' })).toBeVisible();
  if (waitForRun) {
    await expect.poll(async () => (await currentRun(page))?.pendingProblem?.id).toBeTruthy();
  }
  return session.session.id as string;
}

export async function currentRun(page: Page, runConceptId = conceptId) {
  return page.evaluate(async (concept) => {
    const response = await fetch(`/api/lessons/${concept}/run`);
    return (await response.json()).run;
  }, runConceptId);
}
