import { expect, test } from '@playwright/test';
import { mount, result, submission } from './mcp-host';
import { grade, review } from './mcp-widget-fixtures';

function turn(questionNumber: number, id: string) {
  return {
    ...review,
    title: 'Symmetric and positive (semi)definite matrices',
    questionNumber,
    totalQuestions: 12,
    question: { ...review.question, id, prompt: `Question ${questionNumber}` },
    target: { ...review.target, exerciseId: id, expectedAttempt: 1 },
  };
}
const fourth = turn(4, 'sm-recall-gradient-contrast');
const fifth = turn(5, 'pd-recall-eigen-distinguish');
const receipt = { ...grade, ...fifth, saved: true, answeredTarget: fourth.target };

export function pinningTests() {
  for (const trigger of ['remount', 'replay', 'notification', 'shared receipt'] as const) {
    test(`only Q5 accepts answers after Q4 with ${trigger}`, async ({ page }) => {
      const storage = trigger === 'shared receipt';
      const old = await mount(page, 'review', fourth, {
        storage,
        checks: [fourth, fifth].map((reviewStatus) => ({ result: result({ reviewStatus }) })),
      });
      await expect(old.button('Submit')).toBeEnabled();
      const latest = await mount(page, 'review', receipt, {
        storage,
        replies: [{ result: result(grade) }],
      });
      await expect(latest.frame.getByText('✓ Correct')).toBeVisible();
      await expect(latest.button('Submit')).toBeEnabled();
      if (trigger === 'replay') await old.notify(fourth);
      if (trigger === 'remount') await old.remount();
      if (trigger === 'notification') await old.notify(receipt);
      await expect(old.frame.getByText(/Answer saved|Continued below|✓ Correct/)).toBeVisible();
      await expect(old.button('Submit')).toHaveCount(0);
      await expect(old.frame.getByText(fifth.question.prompt)).toHaveCount(0);
      await expect(latest.frame.getByText(fifth.question.prompt)).toBeVisible();
      await latest.frame.getByRole('button', { name: /Five/ }).click();
      await latest.button('Submit').click();
      await expect.poll(latest.calls).toEqual([submission(fifth.target, { answer: 'opt-37' })]);
      expect(await old.calls()).toEqual([]);
    });
  }

  test('only the newest copy of an unanswered target is active in the same tab', async ({
    page,
  }) => {
    const old = await mount(page, 'review', fourth, { storage: true });
    await expect(old.button('Submit')).toBeEnabled();
    const latest = await mount(page, 'review', fourth, { storage: true });
    await expect(latest.button('Submit')).toBeEnabled();
    await expect(old.frame.getByText('Continued below')).toBeVisible();
    await expect(old.button('Submit')).toHaveCount(0);
    await latest.remount();
    await expect(latest.button('Submit')).toBeEnabled();
  });

  test('a late answer cannot install Q5 after a sibling receipt closes Q4', async ({ page }) => {
    const old = await mount(page, 'review', fourth, {
      storage: true,
      replies: [{ hold: true, result: result(receipt) }],
    });
    await old.button("I don't remember").click();
    await expect.poll(old.calls).toHaveLength(1);
    const latest = await mount(page, 'review', receipt, { storage: true });
    await expect(old.frame.getByText('✓ Answer saved')).toBeVisible();
    await old.release();
    await expect(old.button('Submit')).toHaveCount(0);
    await expect(old.frame.getByText(fifth.question.prompt)).toHaveCount(0);
    await expect(latest.button('Submit')).toBeEnabled();
  });

  for (const data of [fourth, receipt]) {
    test(`Q${data.questionNumber} keeps its original prompt and draft on lagging status and replay`, async ({
      page,
    }) => {
      const older = turn(data.questionNumber - 1, 'prior');
      const { frame, button, notify, checks } = await mount(page, 'review', data, {
        checks: [older, { ...data, question: { ...data.question, prompt: 'Changed prompt' } }].map(
          (reviewStatus) => ({ result: result({ reviewStatus }) }),
        ),
      });
      await expect(button('Submit')).toBeEnabled();
      const choice = frame.getByRole('button', { name: /Five/ });
      await choice.click();
      await notify(data);
      await expect.poll(checks).toHaveLength(2);
      await expect(frame.getByText(data.question.prompt)).toBeVisible();
      await expect(choice).toHaveAttribute('aria-pressed', 'true');
      await expect(button('Submit')).toBeEnabled();
    });
  }
}
