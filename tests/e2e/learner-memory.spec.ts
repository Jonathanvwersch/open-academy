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
  await page.getByRole('button', { name: 'Manage memory' }).click();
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

test('a saved browser session can be found, corrected and reopened from memory', async ({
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

  await openMemory(page);
  const note = page.getByRole('listitem').filter({ hasText: 'I identified the labels' });
  await note.getByRole('button', { name: 'Edit note' }).click();
  await note.getByLabel('Next step').fill('Try a regression example.');
  await note.getByRole('button', { name: 'Save note' }).click();
  await expect(note.getByRole('button', { name: 'Edit note' })).toBeVisible();
  await expect(note.getByText(/Try a regression example/)).toBeVisible();
  const apiResult = await page.request.get(
    `/api/settings/tutoring-memory?kind=handoff&sourceSessionId=${id}`,
  );
  const memory: TutoringMemoryPayload = await apiResult.json();
  expect(memory.memories).toHaveLength(1);
  expect(memory.memories[0]).toMatchObject({
    sessionId: id,
    createdVia: 'web',
    conceptId: 'supervised-learning',
    nextStep: 'Try a regression example.',
  });
  await note.getByRole('link', { name: 'Open session' }).click();
  await expect(page).toHaveURL(`/session/${id}`);
  await page.getByRole('button', { name: 'Save for later' }).click();
  await expect(page.getByLabel('What to pick up next')).toHaveValue('Try a regression example.');
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  expect((await page.request.post(`/api/sessions/${id}/end`)).ok()).toBe(true);
  await openMemory(page);
  await expect(note.getByText('Session ended')).toBeVisible();
  await expect(note.getByRole('link', { name: 'Open session' })).toHaveCount(0);
  await expect(note.getByRole('link', { name: 'View course' })).toBeVisible();
});

test('notes can be searched, rated, forgotten and cleared on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await write(page, {
    action: 'save_memory',
    memory: {
      kind: 'approach',
      topic: 'Geometry',
      summary: 'Drawing a triangle helped.',
      approach: 'visual_explanation',
    },
  });
  await write(page, {
    action: 'save_memory',
    memory: { kind: 'misconception', topic: 'Limits', summary: 'Revisit continuity.' },
  });
  await openMemory(page);
  await page.getByRole('searchbox').fill('triangle');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByText('Revisit continuity.')).toHaveCount(0);
  await page.getByRole('button', { name: 'Helpful', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Helpful', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Forget', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Forget note' }).click();
  await expect(page.getByText('No matching study notes.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(page.getByText('Revisit continuity.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear learner memory' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByText('Revisit continuity.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear learner memory' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Clear memory' }).click();
  await expect(page.getByText('No saved study notes yet.')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('long notes fit on desktop and mobile and a failed edit preserves the draft', async ({
  page,
}, testInfo) => {
  const longTopic = 'Gradient'.repeat(20);
  await write(page, {
    action: 'save_memory',
    memory: {
      kind: 'misconception',
      topic: longTopic,
      summary:
        'I confused the direction of steepest increase with the direction of a gradient descent step.',
    },
  });
  await openMemory(page);
  const card = page
    .locator('[data-slot="card"]')
    .filter({ has: page.getByRole('heading', { name: 'Learner memory' }) });
  for (const width of [1280, 320]) {
    await page.setViewportSize({ width, height: 850 });
    await card.screenshot({ path: testInfo.outputPath(`learner-memory-${width}.png`) });
    const noteHeading = page.getByRole('heading', { name: longTopic });
    expect(await noteHeading.evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(
      true,
    );
  }
  await page.getByRole('button', { name: 'Edit note' }).click();
  const edited = 'The gradient points toward the steepest increase.';
  await page.getByRole('textbox', { name: 'Note', exact: true }).fill(edited);
  let release = () => {};
  const wait = new Promise<void>((done) => {
    release = done;
  });
  await page.route('**/api/settings/tutoring-memory', async (route) => {
    await wait;
    await route.fulfill({ status: 503, json: { error: 'Could not save your note.' } });
  });
  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(page.getByRole('button', { name: 'Save note' })).toBeDisabled();
  await card.screenshot({ path: testInfo.outputPath('learner-memory-saving.png') });
  release();
  await expect(page.getByRole('alert')).toContainText('Could not save your note.');
  await expect(page.getByRole('textbox', { name: 'Note', exact: true })).toHaveValue(edited);
  await card.screenshot({ path: testInfo.outputPath('learner-memory-error.png') });
  await page.unroute('**/api/settings/tutoring-memory');
  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(page.getByText(edited, { exact: true })).toBeVisible();
});

test('an edit from another client is preserved until the learner reopens the updated note', async ({
  page,
}) => {
  const first = {
    kind: 'misconception' as const,
    topic: 'Projection',
    summary: 'Revisit distances.',
  };
  await write(page, { action: 'save_memory', memory: first });
  await openMemory(page);
  await page.getByRole('button', { name: 'Edit note' }).click();
  await page.getByRole('textbox', { name: 'Note', exact: true }).fill('My browser edit.');
  const payload: TutoringMemoryPayload = await (
    await page.request.get('/api/settings/tutoring-memory')
  ).json();
  const previous = payload.memories[0];
  if (!previous) throw new Error('Expected the saved projection note.');
  await write(page, {
    action: 'save_memory',
    id: previous.id,
    expectedUpdatedAt: previous.updatedAt,
    memory: { ...first, summary: 'Clarified from my other client.' },
  });
  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(page.getByRole('alert')).toContainText('This note changed');
  await expect(page.getByRole('textbox', { name: 'Note', exact: true })).toHaveValue(
    'My browser edit.',
  );
  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Edit note' }).click();
  const reopened = page.getByRole('textbox', { name: 'Note', exact: true });
  await expect(reopened).toHaveValue('Clarified from my other client.');
  await reopened.fill('Reconciled note.');
  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(page.getByText('Reconciled note.', { exact: true })).toBeVisible();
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
