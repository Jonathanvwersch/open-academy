import { expect } from '@playwright/test';
import { eq } from 'drizzle-orm';
import { courseDrafts, users } from '../../apps/api/src/db/schema.js';
import { test } from './auth-config.js';

test('a course draft can be deleted from the library', async ({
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
      title: 'Abandoned macroeconomics',
      document: { title: 'Abandoned macroeconomics', files: {} },
    })
    .returning({ id: courseDrafts.id });
  await page.goto('/courses');
  const courses = page.getByRole('main').getByRole('region', { name: 'Courses', exact: true });
  const remove = courses.getByRole('button', {
    name: 'Delete course draft: Abandoned macroeconomics',
  });
  await remove.click();
  const dialog = page.getByRole('dialog', { name: 'Delete this course draft?' });
  await expect(dialog).toContainText('Abandoned macroeconomics');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(remove).toBeFocused();
  await remove.click();
  await dialog.getByRole('button', { name: 'Delete course draft' }).click();
  await expect(dialog).toBeHidden();
  await expect(courses.getByText('Abandoned macroeconomics')).toHaveCount(0);
  await page.reload();
  await expect(courses.getByText('Abandoned macroeconomics')).toHaveCount(0);
  expect(
    await accounts.db.select().from(courseDrafts).where(eq(courseDrafts.id, draft.id)),
  ).toEqual([]);
});
