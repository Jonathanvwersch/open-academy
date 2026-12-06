import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { expect } from '@playwright/test';
import { eq } from 'drizzle-orm';
import { courseDrafts, courseReleases } from '../../apps/api/src/db/schema.js';
import { repositoryPath } from '../../apps/api/src/paths.js';
import { test } from './auth-config.js';

test.use({ demoAccounts: true, storageState: { cookies: [], origins: [] } });

test('a shared course link enrolls a browser learner and opens the course outline', async ({
  accounts,
  page,
}) => {
  const fixture = repositoryPath('tests', 'fixtures', 'content');
  const entries = await readdir(fixture, { recursive: true, withFileTypes: true });
  const files = Object.fromEntries(
    await Promise.all(
      entries
        .filter((entry) => entry.isFile() && entry.name.endsWith('.yaml'))
        .map(async (entry) => {
          const path = join(entry.parentPath, entry.name);
          return [relative(fixture, path), await readFile(path, 'utf8')];
        }),
    ),
  );
  await page.request.post('/api/auth/demo');
  const browserCookies = await page.context().cookies();
  const owner = browserCookies.find((cookie) => cookie.name === 'academy_demo')?.value;
  if (!owner) throw new Error('Expected the guest learner to have a browser session');
  const [draft] = await accounts.db
    .insert(courseDrafts)
    .values({
      userId: owner,
      title: 'Shared foundations',
      kind: 'course',
      document: {},
    })
    .returning({ id: courseDrafts.id });
  await page.context().clearCookies();
  try {
    await accounts.db.insert(courseReleases).values({
      draftId: draft.id,
      version: 1,
      title: 'Shared foundations',
      files,
    });
    await page.goto(`/api/course-releases/${draft.id}/1`);
    await expect(page.getByRole('heading', { name: 'Shared foundations', level: 1 })).toBeVisible();
    await page.getByRole('button', { name: 'Take this course' }).first().click();
    await expect(page).toHaveURL(new RegExp(`/courses/published-${draft.id}-1--[a-z0-9-]+$`));
    await expect(page.getByText('0 of', { exact: false })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Unenroll', exact: true })).toBeVisible();
    expect(
      (await page.context().cookies()).find((c) => c.name === 'academy_demo')?.value,
    ).toBeTruthy();
    const sharedCourse = page
      .getByRole('main')
      .locator(`a[href^="/courses/published-${draft.id}-"]`);
    const navigation = page.getByRole('navigation', { name: 'Main navigation' });
    await navigation.getByRole('link', { name: 'Library', exact: true }).click();
    await expect(sharedCourse).toHaveCount(1);
    await navigation.getByRole('link', { name: 'Browse courses', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Browse courses', level: 1 })).toBeVisible();
    await expect(sharedCourse).toHaveCount(0);
  } finally {
    await accounts.db.delete(courseDrafts).where(eq(courseDrafts.id, draft.id));
  }
});
