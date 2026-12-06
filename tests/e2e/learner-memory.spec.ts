import type { TutoringMemoryPayload, TutoringMemoryUpdate } from '@open-academy/engine/api';
import { expect, type Page, test } from '@playwright/test';
import { env } from '../../apps/api/src/config.js';
import { createDb } from '../../apps/api/src/db/client.js';
import { sessionActivities, studySessions, users } from '../../apps/api/src/db/schema.js';
import { enrollInDefaultCourse } from './course-start.js';

test.use({ timezoneId: 'UTC' });

test.beforeEach(async () => {
  const db = createDb(env.TEST_DATABASE_URL);
  try {
    await db.delete(users);
    const [user] = await db
      .insert(users)
      .values({
        displayName: 'Memory test learner',
        timezone: 'UTC',
        startDate: '2026-01-01',
      })
      .returning({ id: users.id });
    if (!user) throw new Error('Could not create memory test learner');
    await enrollInDefaultCourse(db, user.id);
  } finally {
    await db.$client.end();
  }
});

async function openMemory(page: Page) {
  await page.goto('/settings');
  const memory = page.getByRole('button', { name: 'Learner memory', exact: true });
  await expect(memory).toHaveAttribute('aria-expanded', 'false');
  await memory.click();
  await expect(memory).toHaveAttribute('aria-expanded', 'true');
  await expect(page).toHaveURL('/settings');
  await expect(page.getByRole('heading', { name: 'Teaching preferences' })).toBeVisible();
}

async function write(page: Page, change: TutoringMemoryUpdate) {
  const response = await page.request.put('/api/settings/tutoring-memory', { data: change });
  expect(response.ok(), await response.text()).toBe(true);
}

test('teaching preferences and temporary instructions can be managed independently', async ({
  page,
}) => {
  await write(page, {
    action: 'set_override',
    preferences: { teachingNotes: 'Keep this session brief.' },
    until: 'tonight',
  });
  await openMemory(page);
  await page.getByRole('button', { name: 'Edit preferences' }).click();
  await page.getByRole('combobox', { name: 'Hints' }).click();
  await page.getByRole('option', { name: 'One nudge at a time' }).click();
  await page.getByLabel('Other teaching preferences').fill('Use diagrams when explaining vectors.');
  await page.getByLabel('Set daily quiet hours').check();
  await page.getByRole('button', { name: 'Save preferences' }).click();
  await expect(
    page.getByText(/One nudge at a time.*Use diagrams when explaining vectors/),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Pause reviews until midnight' }).click();
  await expect(page.getByText(/Reviews paused until/)).toBeVisible();

  await openMemory(page);
  await expect(page.getByText('Keep this session brief.')).toBeVisible();
  await page.getByRole('button', { name: 'End preference', exact: true }).click();
  await expect(page.getByText('Keep this session brief.')).toHaveCount(0);
  await page.getByRole('button', { name: 'End temporary pause' }).click();
  await expect(page.getByRole('button', { name: 'Pause reviews until midnight' })).toBeVisible();
  await expect(
    page.getByText(/One nudge at a time.*Use diagrams when explaining vectors/),
  ).toBeVisible();
});

test('a saved browser handoff is available to the connected AI and when resuming the session', async ({
  page,
}) => {
  const response = await page.request.post('/api/sessions', {
    data: { budgetMinutes: 60, focusConceptId: 'supervised-learning' },
  });
  expect(response.status()).toBe(201);
  const { id } = await response.json();
  await page.goto(`/session/${id}`);
  await page.getByRole('button', { name: 'Save for later' }).click();
  await page.getByLabel('Where you left off').fill('I identified the labels in a training set.');
  await page.getByLabel('What to pick up next').fill('Identify the features in a new example.');
  await page.getByRole('button', { name: 'Save study note' }).click();
  await expect(page.getByRole('button', { name: 'Study note saved' })).toBeVisible();

  const apiResult = await page.request.get(
    `/api/settings/tutoring-memory?kind=handoff&sourceSessionId=${id}`,
  );
  const memory: TutoringMemoryPayload = await apiResult.json();
  expect(memory.memories).toHaveLength(1);
  expect(memory.memories[0]).toMatchObject({
    sessionId: id,
    createdVia: 'web',
    conceptId: 'supervised-learning',
    nextStep: 'Identify the features in a new example.',
  });
  await page.reload();
  await page.getByRole('button', { name: 'Save for later' }).click();
  await expect(page.getByLabel('What to pick up next')).toHaveValue(
    'Identify the features in a new example.',
  );
});

test('learner memory expands in Settings and clearing saved notes requires confirmation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await write(page, {
    action: 'save_memory',
    memory: {
      kind: 'misconception',
      topic: 'Geometry',
      summary: 'Revisit the difference between a direction and a point.',
    },
  });
  await openMemory(page);
  await expect(page.getByRole('heading', { name: 'Study notes', exact: true })).toHaveCount(0);
  const trigger = page.getByRole('button', { name: 'Learner memory', exact: true });
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('heading', { name: 'Teaching preferences' })).toHaveCount(0);
  await trigger.click();
  await page.getByRole('button', { name: 'Clear learner memory' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  const notes = async (): Promise<TutoringMemoryPayload> =>
    (await page.request.get('/api/settings/tutoring-memory')).json();
  expect((await notes()).memories).toHaveLength(1);

  await page.getByRole('button', { name: 'Clear learner memory' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Clear memory', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect((await notes()).memories).toHaveLength(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('an open session enters and leaves quiet hours without a page reload', async ({ page }) => {
  let now = '2026-01-01T12:00:00Z';
  await page.clock.install({ time: new Date(now) });
  await page.route('**/api/**', (route) =>
    route.continue({
      headers: { ...route.request().headers(), 'x-now': now, 'x-time-zone': 'UTC' },
    }),
  );
  await write(page, {
    action: 'set_preferences',
    preferences: { reviewQuietHours: { start: '12:01', end: '12:02' } },
  });
  const db = createDb(env.TEST_DATABASE_URL);
  let id: string;
  try {
    const [learner] = await db.select({ id: users.id }).from(users);
    const [session] = await db
      .insert(studySessions)
      .values({
        userId: learner.id,
        startedAt: new Date(now),
        status: 'active',
        plannedMinutes: 20,
      })
      .returning();
    id = session.id;
    await db.insert(sessionActivities).values({
      sessionId: id,
      idx: 0,
      conceptId: 'vectors',
      kind: 'review',
      exerciseIds: ['vectors-fixture-1-basics'],
      plannedMinutes: 5,
      status: 'in_progress',
    });
  } finally {
    await db.$client.end();
  }
  await page.goto(`/session/${id}`);
  const question = page.getByText('Which statement best describes the main idea of this concept?');
  await expect(question).toBeVisible();
  now = '2026-01-01T12:01:00Z';
  await page.clock.fastForward(60_001);
  await expect(page.getByRole('heading', { name: 'Reviews are paused' })).toBeVisible();
  now = '2026-01-01T12:02:00Z';
  await page.clock.fastForward(60_001);
  await expect(question).toBeVisible();
});
