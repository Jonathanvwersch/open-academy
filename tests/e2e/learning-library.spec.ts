import { expect } from '@playwright/test';
import { eq } from 'drizzle-orm';
import { courseDrafts, users } from '../../apps/api/src/db/schema.js';
import { test } from './auth-config.js';

test('an authored draft opens without enrollment and stays off the public catalog', async ({
  accounts,
  googleSubject,
  page,
}) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await expect(page).toHaveURL('/');
  const [owner] = await accounts.db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.googleSubject, googleSubject));
  const [draft] = await accounts.db
    .insert(courseDrafts)
    .values({
      userId: owner.id,
      kind: 'course',
      title: 'Macroeconomics',
      createdAt: new Date('2026-12-07T12:00:00.000Z'),
      document: { title: 'Macroeconomics', files: {} },
    })
    .returning({ id: courseDrafts.id });
  await page.goto('/courses');
  const main = page.getByRole('main');
  const courses = main.getByRole('region', { name: 'Courses', exact: true });
  const courseInfo = courses.getByRole('button', { name: 'About courses' });
  const explanation = page.getByRole('dialog', { name: 'About courses' });
  await expect(explanation).toHaveCount(0);
  await courseInfo.click();
  await expect(explanation).toHaveText(
    'Courses you join and courses you create, including drafts.',
  );
  await page.keyboard.press('Escape');
  await expect(explanation).toHaveCount(0);
  await expect(courseInfo).toBeFocused();
  const item = courses.getByRole('link', { name: /Macroeconomics/ });
  await expect(item).toContainText('Draft');
  await expect(item.locator('time')).toHaveAttribute('datetime', '2026-12-07T12:00:00.000Z');
  await expect(main.getByRole('region', { name: 'Lessons' })).not.toContainText('Macroeconomics');
  await item.click();
  await expect(page).toHaveURL(`/courses?item=${draft.id}`);
  await expect(main.getByRole('heading', { name: 'Macroeconomics' })).toBeVisible();
  await page.reload();
  await expect(main.getByRole('link', { name: 'Preview course' })).toHaveAttribute(
    'href',
    `/api/drafts/${draft.id}/preview/1`,
  );
  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  await navigation.getByRole('link', { name: 'Browse courses', exact: true }).click();
  await expect(page).toHaveURL('/courses/browse');
  await expect(
    navigation.getByRole('link', { name: 'Browse courses', exact: true }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(navigation.getByRole('link', { name: 'Library', exact: true })).not.toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(main.getByRole('heading', { name: 'Browse courses', level: 1 })).toHaveClass(
    'sr-only',
  );
  await expect(main).not.toContainText('Macroeconomics');
});

test('a standalone answer is checked explicitly and deleting the lesson requires confirmation', async ({
  accounts,
  googleSubject,
  page,
}) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await expect(page).toHaveURL('/');
  const [owner] = await accounts.db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.googleSubject, googleSubject));
  const title = 'Interest rates and car loans';
  const [lesson] = await accounts.db
    .insert(courseDrafts)
    .values({
      userId: owner.id,
      kind: 'lesson',
      title,
      createdAt: new Date('2026-12-06T12:00:00.000Z'),
      document: {
        title,
        objective: 'Predict what higher rates do to borrowing.',
        explanation: 'Higher rates make loans more expensive.',
        workedExample: 'Some car buyers wait when the monthly payment goes up.',
        questions: [
          {
            prompt: 'What could higher rates do to demand for cars?',
            options: ['Reduce demand', 'Increase demand'],
            correctIndex: 0,
            feedback: 'Some borrowers put off buying.',
          },
        ],
      },
    })
    .returning({ id: courseDrafts.id });
  await page.goto('/courses');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: 'Library' })).toHaveClass('sr-only');
  const item = main.locator('details').filter({ hasText: title });
  await expect(item.locator('time')).toHaveAttribute('datetime', '2026-12-06T12:00:00.000Z');
  const open = item.getByRole('link', { name: 'Open lesson' });
  await expect(open).toBeHidden();
  await item.locator('summary').click();
  await expect(item.getByText('Predict what higher rates do to borrowing.')).toBeVisible();
  await open.click();
  await expect(main.getByRole('link', { name: /My learning/ })).toHaveCount(0);
  const check = main.getByRole('button', { name: 'Check answer' });
  await expect(check).toBeDisabled();
  await main.getByRole('radio', { name: 'Reduce demand' }).click();
  await expect(main.getByText('Some borrowers put off buying.')).toHaveCount(0);
  await check.click();
  await expect(main.getByRole('status')).toContainText('Some borrowers put off buying.');

  const remove = main.getByRole('button', { name: 'Delete lesson' });
  await remove.click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(main.getByRole('heading', { name: title })).toBeVisible();
  await remove.click();
  await dialog.getByRole('button', { name: 'Delete lesson' }).click();
  await expect(page).toHaveURL('/courses');
  await expect(main.getByText(title, { exact: true })).toHaveCount(0);
  await page.reload();
  await expect(main.getByText('You haven’t saved any lessons yet.')).toBeVisible();
  expect(
    await accounts.db.select().from(courseDrafts).where(eq(courseDrafts.id, lesson.id)),
  ).toEqual([]);
});

test('individual saved lessons and their series can be deleted from the Library', async ({
  accounts,
  googleSubject,
  page,
}) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await expect(page).toHaveURL('/');
  const [owner] = await accounts.db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.googleSubject, googleSubject));
  const titles = ['Back-EMF and PWM', 'Brushed vs brushless (BLDC)', 'Stepper motors'];
  const [target, ...siblings] = await accounts.db
    .insert(courseDrafts)
    .values(
      titles.map((title, index) => ({
        userId: owner.id,
        kind: 'lesson' as const,
        title: `Motors ${index + 1}: ${title}`,
        document: {},
        dueAt: new Date('2025-12-31T12:00:00.000Z'),
      })),
    )
    .returning({ id: courseDrafts.id });
  const [other] = await accounts.db
    .insert(courseDrafts)
    .values({
      userId: owner.id,
      kind: 'lesson',
      title: 'Circuit maintenance',
      document: {},
    })
    .returning({ id: courseDrafts.id });

  await page.goto('/courses');
  const lessons = page.getByRole('region', { name: 'Lessons' });
  const motors = lessons.locator('details').filter({ hasText: /^Motors/ });
  await motors.locator('summary').click();
  await expect(motors).toContainText('3 lessons');
  await expect(lessons.getByText('Review due')).toHaveCount(0);
  const remove = motors.getByRole('button', { name: `Delete lesson: ${titles[0]}` });
  const dialog = page.getByRole('dialog', { name: 'Delete this lesson?' });
  await remove.click();
  await expect(dialog).toContainText(titles[0]);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(remove).toBeFocused();
  await expect(motors.getByRole('link', { name: titles[0] })).toBeVisible();

  await remove.click();
  await dialog.getByRole('button', { name: 'Delete lesson' }).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL('/courses');
  await expect(motors).toContainText('2 lessons');
  await expect(motors.getByRole('link', { name: titles[0] })).toHaveCount(0);
  await expect(motors.getByRole('link', { name: titles[1] })).toBeVisible();

  await page.reload();
  const deleteSeries = lessons.getByRole('button', { name: 'Delete series: Motors' });
  await expect(deleteSeries).toBeVisible();
  await deleteSeries.click();
  const seriesDialog = page.getByRole('dialog', { name: 'Delete Motors?' });
  await expect(seriesDialog).toContainText('all 2 lessons');
  await seriesDialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(deleteSeries).toBeFocused();
  await expect(motors).toContainText('2 lessons');
  await motors.locator('summary').click();
  await expect(motors.getByRole('link')).toHaveCount(2);
  await expect(motors.getByRole('link', { name: titles[1] })).toBeVisible();
  const savedIds = async () =>
    (
      await accounts.db
        .select({ id: courseDrafts.id })
        .from(courseDrafts)
        .where(eq(courseDrafts.userId, owner.id))
    ).map(({ id }) => id);
  expect(await savedIds()).toEqual(expect.arrayContaining(siblings.map(({ id }) => id)));
  expect(await savedIds()).not.toContain(target.id);

  await deleteSeries.click();
  await seriesDialog.getByRole('button', { name: 'Delete series' }).click();
  await expect(seriesDialog).toBeHidden();
  await expect(motors).toHaveCount(0);
  await expect(lessons.getByText('Circuit maintenance')).toBeVisible();
  await page.reload();
  await expect(lessons.getByText('Circuit maintenance')).toBeVisible();
  await expect(motors).toHaveCount(0);
  expect(await savedIds()).toEqual([other.id]);
});

test.describe('demo library', () => {
  test.use({ demoAccounts: true });
  test('saved lesson series are ordered in the library and render like course lessons', async ({
    page,
  }) => {
    const lesson = {
      id: 'motor-lesson',
      title: 'Motors 1: Back-EMF and PWM',
      kind: 'lesson',
      revision: 1,
      dueAt: null,
    };
    const series = { id: 'circuits', title: 'Circuits' };
    await page.route('**/api/drafts', (route) =>
      route.fulfill({
        json: [
          { ...lesson, id: 'final', title: 'Motors Final Assessment' },
          { ...lesson, id: 'motor-lesson-two', title: 'Motors 2: Brushed and brushless motors' },
          { ...lesson, id: 'other', title: 'Motor maintenance', createdAt: null },
          {
            ...lesson,
            id: 'parallel',
            title: 'Parallel circuits',
            series: { ...series, position: 2 },
          },
          {
            ...lesson,
            id: 'current',
            title: 'Current and voltage',
            series: { ...series, position: 1 },
          },
          lesson,
        ],
      }),
    );
    await page.route('**/api/drafts/motor-lesson', (route) =>
      route.fulfill({
        json: {
          ...lesson,
          explanation: 'A spinning motor generates **back-EMF**.\n\n- Speed changes the voltage.',
          workedExample: 'Write the voltage as $E = k_e \\omega$.',
          attempt: 1,
          question: {
            prompt: 'What does a **spinning motor** generate?',
            options: ['**Voltage**', 'Light'],
          },
        },
      }),
    );

    await page.goto('/demo');
    await expect(page.getByRole('heading', { name: 'Next up' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Lessons' })).toHaveCount(0);
    const navigationToggle = page.getByRole('button', { name: 'Open navigation' });
    if (await navigationToggle.isVisible()) await navigationToggle.click();
    await page.getByRole('link', { name: 'Library', exact: true }).click();
    const saved = page.getByRole('region', { name: 'Lessons' });
    await saved.getByRole('button', { name: 'About lessons' }).click();
    await expect(page.getByRole('dialog', { name: 'About lessons' })).toHaveText(
      'Private lessons you save from chat, including lesson series.',
    );
    await page.keyboard.press('Escape');
    const motors = saved.locator('details').filter({ hasText: /^Motors/ });
    await expect(motors.getByRole('link', { name: 'Back-EMF and PWM' })).toBeHidden();
    await motors.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(motors.getByRole('link')).toHaveText([
      'Back-EMF and PWM',
      'Brushed and brushless motors',
      'Final assessment',
    ]);
    const circuits = saved.locator('details').filter({ hasText: /^Circuits/ });
    await circuits.locator('summary').click();
    await expect(circuits.getByRole('link')).toHaveText([
      'Current and voltage',
      'Parallel circuits',
    ]);
    const individual = saved.locator('details').filter({ hasText: /^Motor maintenance/ });
    await expect(individual).toBeVisible();
    await expect(individual.locator('time')).toHaveCount(0);
    await motors.getByRole('link', { name: 'Back-EMF and PWM' }).click();
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { name: 'Back-EMF and PWM' })).toBeVisible();
    await expect(main.locator('strong').filter({ hasText: 'back-EMF' })).toBeVisible();
    await expect(main.getByRole('listitem')).toHaveText('Speed changes the voltage.');
    await expect(main.locator('.katex')).toBeVisible();
    await expect(main.locator('strong').filter({ hasText: 'spinning motor' })).toBeVisible();
    await expect(main.getByRole('radio', { name: /Voltage/ })).toBeVisible();
    await expect(main.getByRole('link', { name: /Next lesson/ })).toHaveAttribute(
      'href',
      '/courses?item=motor-lesson-two',
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await expect
      .poll(() => page.evaluate(() => document.body.scrollWidth - document.body.clientWidth))
      .toBe(0);
  });
});
