import { expect } from '@playwright/test';
import { test } from './auth-config.js';

test.use({ storageState: { cookies: [], origins: [] } });

test('the tutor skill file stays available after connect pages drop the install card', async ({
  page,
}) => {
  await page.goto('/docs');
  await expect(page.getByRole('heading', { name: 'Drop in the tutor skill' })).toHaveCount(0);
  const skill = await page.request.get('/skills/tutor/SKILL.md');
  expect(skill.ok()).toBe(true);
  expect(await skill.text()).toContain('name: tutor');
  expect(await skill.text()).toContain('save_skill_diagnostic');

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Drop in the tutor skill' })).toHaveCount(0);
});
