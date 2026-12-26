import { expect, test } from '@playwright/test';
import { chat, mount } from './mcp-host';

export function progressTests() {
  test('Progress renders get_study_progress and continues in chat', async ({ page }) => {
    const course = {
      title: 'Arithmetic',
      topicsDone: 3,
      topicsTotal: 8,
      masteryCounts: { retained: 2 },
    };
    const { frame, button, status, calls } = await mount(page, 'progress', {
      subjects: [{ courses: [course] }],
      topicsDone: 3,
      topicsTotal: 8,
      streakDays: 7,
    });
    await expect(frame.locator('header span')).toHaveText(['Progress · Arithmetic', '3 / 8']);
    await expect(frame.getByRole('heading')).toHaveText('Topics completed');
    await expect(frame.getByText('7-day streak')).toBeVisible();
    await expect(frame.locator('header progress')).toHaveCSS('height', '2px');
    await expect(frame.locator('header progress')).toHaveAttribute('value', '3');
    const bar = frame.getByRole('progressbar', { name: 'Arithmetic' });
    await expect(bar).toHaveAttribute('value', '3');
    await expect(bar).toHaveAttribute('max', '8');
    await expect(bar).toHaveCSS('height', '8px');
    await expect(frame.getByText('2 retained concepts')).toBeVisible();
    await button('Continue studying').click();
    await expect(status).toHaveText('Continue in chat');
    await expect
      .poll(calls)
      .toEqual([
        chat(
          'Continue my studies using the recommended next step and any returned arguments from this study result.',
        ),
      ]);
  });

  test('Progress shows one total and gives mastery counts context', async ({ page }) => {
    const course = {
      title: 'Algebra',
      topicsDone: 0,
      topicsTotal: 37,
      masteryCounts: { independent: 1 },
    };
    const { frame, notify } = await mount(page, 'progress', {
      subjects: [{ courses: [course] }],
      topicsDone: 0,
      topicsTotal: 37,
    });
    await expect(frame.locator('header span')).toHaveText(['Progress · Algebra', '0 / 37']);
    await expect(frame.getByText('0 / 37', { exact: true })).toHaveCount(1);
    await expect(frame.getByText('1 independent concept', { exact: true })).toBeVisible();
    await expect(frame.getByRole('progressbar')).toHaveAttribute('value', '0');
    const id = 'published-12345678-1234-4123-a123-123456789abc-2--geometry';
    const second = { id, title: 'Geometry', topicsDone: 8, topicsTotal: 8 };
    await notify({ subjects: [{ courses: [course, second] }], topicsDone: 8, topicsTotal: 45 });
    await expect(frame.locator('header span')).toHaveText(['Progress · All courses', '8 / 45']);
    await expect(frame.getByText('8 / 45', { exact: true })).toHaveCount(1);
    await expect(frame.getByRole('progressbar', { name: 'Geometry' })).toHaveAttribute(
      'value',
      '8',
    );
    await expect(frame.getByText(id)).toHaveCount(0);
  });
}
