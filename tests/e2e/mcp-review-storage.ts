import { expect, test } from '@playwright/test';
import { mount, result } from './mcp-host';
import { grade, nextQuestion, review } from './mcp-widget-fixtures';

const key = `academy.review.${JSON.stringify(review.target)}`;
const receipt = {
  activityId: review.activityId,
  title: review.title,
  answered: JSON.stringify(review.target),
};
const unavailable = { result: result({ reviewStatus: 'unavailable' }) };

export function reviewStorageTests() {
  test('legacy review receipts stay closed and get a timestamp only once', async ({ page }) => {
    const { frame, button, remount } = await mount(page, 'review', review, {
      storage: true,
      checks: [unavailable, unavailable, unavailable],
    });
    await expect(button('Submit')).toBeEnabled();
    const before = await page.evaluate(
      ({ key, receipt }) => {
        sessionStorage.setItem(key, JSON.stringify(receipt));
        return Date.now();
      },
      { key, receipt },
    );
    const read = () =>
      page.evaluate((name) => JSON.parse(sessionStorage.getItem(name) ?? 'null'), key);
    await remount();
    await expect(frame.getByText('✓ Answer saved')).toBeVisible();
    const migrated = await read();
    expect(migrated).toMatchObject(receipt);
    expect(migrated.savedAt).toBeGreaterThanOrEqual(before);
    expect(migrated.savedAt).toBeLessThanOrEqual(await page.evaluate(() => Date.now()));
    await remount();
    await expect(frame.getByText('✓ Answer saved')).toBeVisible();
    expect(await read()).toEqual(migrated);
  });

  for (const newest of ['sessionStorage', 'localStorage'] as const) {
    test(`review preview uses the newest receipt in ${newest}`, async ({ page }) => {
      const next = {
        ...review,
        question: nextQuestion,
        target: { ...review.target, exerciseId: nextQuestion.id },
      };
      const { frame, button, remount, release } = await mount(page, 'review', review, {
        storage: true,
        checks: [unavailable, { hold: true, result: result({ reviewStatus: next }) }],
      });
      await expect(button('Submit')).toBeEnabled();
      await page.evaluate(
        ({ key, receipt, next, newest }) => {
          for (const store of ['sessionStorage', 'localStorage'] as const) {
            const savedAt = Date.now() - (store === newest ? 0 : 60000);
            window[store].setItem(
              key,
              JSON.stringify({ ...receipt, savedAt, next: store === newest ? next : undefined }),
            );
          }
        },
        { key, receipt, next, newest },
      );
      await remount();
      await expect(frame.getByRole('heading')).toHaveText(nextQuestion.prompt);
      await expect(button('Submit')).toBeDisabled();
      await release();
      await expect(button('Submit')).toBeEnabled();
    });
  }

  test('review memory evicts the oldest receipt after 32 newer answers', async ({ page }) => {
    const { frame, button, notify } = await mount(page, 'review', review, {
      storage: false,
      checks: Array(35).fill(unavailable),
      replies: Array(33).fill({ result: result(grade) }),
    });
    const attempt = (expectedAttempt: number) => ({
      ...review,
      target: { ...review.target, expectedAttempt },
    });
    for (let i = 0; i < 33; i++) {
      if (i) await notify(attempt(i + 2));
      await button("I don't remember").click();
      await expect(button('Finish')).toBeVisible();
    }
    await notify(attempt(3));
    await expect(frame.getByText('✓ Answer saved')).toBeVisible();
    await notify(review);
    await expect(button('Submit')).toBeEnabled();
  });
}
