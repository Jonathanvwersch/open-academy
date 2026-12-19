import { expect } from '@playwright/test';
import { test } from './auth-config.js';

test.use({ storageState: { cookies: [], origins: [] } });

test('connect pages offer the drop-in tutor skill and serve the raw file', async ({ page }) => {
  await page.goto('/docs');
  await expect(page.getByRole('heading', { name: 'Drop in the tutor skill' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'open the skill file' })).toHaveAttribute(
    'href',
    '/skills/tutor/SKILL.md',
  );
  await expect(page.getByText('socratic-tutor save state', { exact: false })).toBeVisible();
  const skill = await page.request.get('/skills/tutor/SKILL.md');
  expect(skill.ok()).toBe(true);
  expect(await skill.text()).toContain('name: tutor');
  expect(await skill.text()).toContain('save_skill_diagnostic');

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Drop in the tutor skill' })).toBeVisible();
});
