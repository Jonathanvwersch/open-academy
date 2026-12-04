import { mkdirSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';
import { eq } from 'drizzle-orm';
import {
  lessonProblems,
  lessonQuizItems,
  lessonRuns,
  users,
} from '../../apps/api/src/db/schema.js';
import { installTestGoogle, test } from './auth-config.js';

const screens = 'test-results/screenshots/screenshots/brand';
mkdirSync(screens, { recursive: true });

async function signInLayout(page: Page) {
  const portrait = page.locator('main img');
  await portrait.evaluate((image: HTMLImageElement) => image.decode());
  const artwork = await portrait.boundingBox();
  const controls = await page
    .getByRole('region', { name: 'Sign in to Open Academy' })
    .boundingBox();
  if (!artwork || !controls) throw new Error('Expected the portrait and sign-in controls');
  return { artwork, controls };
}

test('Google sign-in remembers the learner, returns to the requested page, and signs out', async ({
  page,
  accounts,
  googleSubject,
}) => {
  await page.goto('/progress');
  await expect(page).toHaveURL(/\/login\?redirect=%2Fprogress$/);
  await expect(page.getByRole('heading', { name: 'Sign in to Open Academy' })).toBeVisible();
  await expect(page.getByLabel('Password')).toHaveCount(0);
  const { artwork, controls } = await signInLayout(page);
  expect(artwork.x).toBeGreaterThanOrEqual(controls.x + controls.width);
  expect(artwork.y).toBe(0);
  await page.screenshot({ path: `${screens}/login-desktop.png` });
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await expect(page).toHaveURL(/\/progress$/);
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Progress', exact: true, level: 1 }),
  ).toBeVisible();
  const otherTab = await page.context().newPage();
  await installTestGoogle(otherTab, accounts, googleSubject);
  await otherTab.goto('/progress');
  await expect(
    otherTab.getByRole('heading', { name: 'Progress', exact: true, level: 1 }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Log out', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(otherTab).toHaveURL(/\/login\?redirect=%2Fprogress$/);
  await page.goto('/progress');
  await expect(page).toHaveURL(/\/login\?redirect=%2Fprogress$/);
});

test('an unavailable Google connection can be retried and the sign-in fits a narrow screen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.route('https://accounts.google.com/gsi/client', (route) => route.abort(), {
    times: 1,
  });
  await page.goto('/login/');
  await expect(page.getByRole('alert')).toContainText('Google sign-in could not load');
  await page.screenshot({ path: `${screens}/login-error-mobile.png` });
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const { artwork, controls } = await signInLayout(page);
  expect(artwork.y).toBeGreaterThanOrEqual(controls.y + controls.height);
  await page.screenshot({ path: `${screens}/login-mobile.png` });
});

test.describe('saving a guest lesson', () => {
  test.use({ demoAccounts: true });
  test('first completion offers an optional save and the same learner returns on a second device', async ({
    page,
    browser,
    baseURL,
    accounts,
    googleSubject,
  }) => {
    await page.goto('/');
    const save = page.getByRole('link', { name: 'Save my progress' });
    await expect(page.getByRole('heading', { name: 'Learn', level: 1 })).toBeVisible();
    await expect(save).toHaveCount(0);
    const guest = (await page.context().cookies()).find((c) => c.name === 'academy_demo');
    if (!guest) throw Error('Missing guest profile');
    const session = await (
      await page.request.post('/api/sessions', { data: { focusConceptId: 'vectors' } })
    ).json();
    const detail = await (await page.request.get(`/api/sessions/${session.id}`)).json();
    const activity = detail.activities.find(
      (item: { kind: string; conceptId: string }) =>
        item.kind === 'learn' && item.conceptId === 'vectors',
    );
    if (!activity) throw Error('Missing first lesson');
    const [run] = await accounts.db
      .insert(lessonRuns)
      .values({ userId: guest.value, conceptId: 'vectors', status: 'quiz' })
      .returning();
    if (!run) throw Error('Missing lesson run');
    const points = [
      ['vectors-fixture-1', 'vectors-fixture-1-basics', 'vectors-fixture-practice-1'],
      ['vectors-fixture-2', 'vectors-fixture-2-basics', 'vectors-fixture-practice-4'],
    ] as const;
    for (const [knowledgePointId, first, second] of points) {
      await accounts.db.insert(lessonProblems).values(
        [first, second].map((exerciseId, position) => ({
          runId: run.id,
          knowledgePointId,
          round: 1,
          position,
          exerciseId,
          correct: 1,
          answeredAt: new Date(),
        })),
      );
    }
    const startQuiz = await page.request.post('/api/lessons/vectors/quiz/start', {
      data: { activityId: activity.id },
    });
    expect(startQuiz.ok()).toBe(true);
    const quiz = (await startQuiz.json()).run.quiz.current;
    const items = await accounts.db
      .select()
      .from(lessonQuizItems)
      .where(eq(lessonQuizItems.quizAttemptId, quiz.attemptId));
    for (const item of items) {
      const response = await page.request.post('/api/lessons/vectors/quiz/answer', {
        data: {
          activityId: activity.id,
          itemId: item.id,
          answer: accounts.answer(item.exerciseId, item.seed),
          durationMs: 12000,
        },
      });
      expect(response.ok()).toBe(true);
    }
    await page.goto(`/session/${session.id}?step=quiz`);
    await expect(save).toHaveCount(0);
    await page.getByRole('button', { name: 'Submit quiz', exact: true }).click();
    await expect(page.getByTestId('lesson-quiz-results')).toContainText('Quiz passed');
    await expect(save).toBeVisible();
    await save.click();
    await expect(page.getByRole('heading', { name: 'Save your progress' })).toBeVisible();
    await page.getByRole('button', { name: 'Continue with Google' }).click();
    await expect(page).toHaveURL(new RegExp(`/session/${session.id}`));
    await expect(save).toHaveCount(0);
    const [account] = await accounts.db
      .select()
      .from(users)
      .where(eq(users.googleSubject, googleSubject));
    expect(account?.id).toBe(guest.value);
    const other = await browser.newContext({ baseURL });
    try {
      const second = await other.newPage();
      await installTestGoogle(second, accounts, googleSubject);
      await second.goto('/login');
      await second.getByRole('button', { name: 'Continue with Google' }).click();
      await expect(second.getByRole('heading', { name: 'Learn', level: 1 })).toBeVisible();
      const history = await (await second.request.get('/api/lessons/vectors/run')).json();
      expect(history.run).toMatchObject({ status: 'completed' });
      expect(
        (await accounts.db.select().from(lessonRuns).where(eq(lessonRuns.userId, guest.value)))[0]
          ?.id,
      ).toBe(run?.id);
    } finally {
      await other.close();
    }
  });
  test('Keep learning dismisses the prompt and leaves the completed lesson with the guest', async ({
    page,
    accounts,
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Learn', level: 1 })).toBeVisible();
    const guest = (await page.context().cookies()).find((c) => c.name === 'academy_demo');
    if (!guest) throw Error('Missing guest profile');
    await accounts.db.insert(lessonRuns).values({
      userId: guest.value,
      conceptId: 'vectors',
      status: 'completed',
      completedAt: new Date(),
    });
    await page.reload();
    await page.getByRole('button', { name: 'Keep learning', exact: true }).click();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Learn', level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Save my progress' })).toHaveCount(0);
  });

  test('a returning learner can choose their existing account and keep the guest lesson separate', async ({
    page,
    accounts,
    googleSubject,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const [existing] = await accounts.db
      .insert(users)
      .values({ displayName: 'Returning learner', googleSubject })
      .returning({ id: users.id });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Learn', level: 1 })).toBeVisible();
    const guest = (await page.context().cookies()).find((cookie) => cookie.name === 'academy_demo');
    if (!existing || !guest) throw Error('Expected both learner profiles');
    await accounts.db.insert(lessonRuns).values({
      userId: guest.value,
      conceptId: 'vectors',
      status: 'completed',
      completedAt: new Date(),
    });
    await page.reload();
    await page.getByRole('link', { name: 'Save my progress' }).click();
    await page.getByRole('button', { name: 'Continue with Google' }).click();
    await expect(
      page.getByText('This Google account already has a learner profile.', { exact: false }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Open my saved account' })).toBeInViewport();
    await page.screenshot({ path: `${screens}/login-existing-mobile.png` });
    await page.getByRole('button', { name: 'Open my saved account' }).click();
    await expect(page.getByRole('heading', { name: 'Learn', level: 1 })).toBeVisible();
    expect((await (await page.request.get('/api/auth/me')).json()).authenticated).toBe(true);
    expect(
      await accounts.db.select().from(lessonRuns).where(eq(lessonRuns.userId, existing.id)),
    ).toHaveLength(0);
    expect(
      await accounts.db.select().from(lessonRuns).where(eq(lessonRuns.userId, guest.value)),
    ).toHaveLength(1);
  });
});
