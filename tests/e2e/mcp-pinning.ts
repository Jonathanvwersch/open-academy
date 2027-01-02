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
  test('chat fallback unlocks the draft on tutor failure and ignores idle errors', async ({
    page,
  }) => {
    const turn = {
      ...fourth,
      question: { id: fourth.question.id, type: 'text', prompt: 'Name the gradient.' },
    };
    const { frame, button, status, notifyError, calls } = await mount(page, 'review', turn, {
      tools: false,
    });
    const draft = frame.getByRole('textbox');
    await draft.fill('My answer');
    await button('Submit').click();
    await expect(status).toContainText('sent to chat');
    await expect(draft).toBeDisabled();
    await notifyError('The tutor could not save your answer.');
    await expect(status).toHaveText('The tutor could not save your answer.');
    await expect(draft).toBeEditable();
    await expect(draft).toHaveValue('My answer');
    await notifyError('Unrelated host error');
    await draft.fill('Revised answer');
    await expect(status).toHaveText('The tutor could not save your answer.');
    await button('Submit').click();
    await expect.poll(calls).toHaveLength(2);
  });

  test('concurrent restores ignore the delayed announcement from the older copy', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.addEventListener('storage', (event) => {
        if (event.key === 'academy.open-review' && event.newValue && !document.body.dataset.first)
          document.body.dataset.first = event.newValue;
      });
    });
    const host = {
      storage: true,
      checks: [{ hold: true, result: result({ reviewStatus: fourth }) }],
    };
    const old = await mount(page, 'review', fourth, host);
    await expect.poll(old.checks).toHaveLength(1);
    const first = await page.locator('body').getAttribute('data-first');
    expect(first).toBeTruthy();
    const latest = await mount(page, 'review', fourth, host);
    await expect.poll(latest.checks).toHaveLength(1);
    await latest.frame.locator('body').evaluate((_, newValue) => {
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: 'academy.open-review',
          newValue,
          storageArea: sessionStorage,
        }),
      );
    }, first);
    await latest.release();
    await old.release();
    await expect(old.frame.getByText('Continued below')).toBeVisible();
    await expect(latest.button('Submit')).toBeEnabled();
  });

  for (const fails of [true, false]) {
    test(
      fails
        ? 'tutor grading failure unlocks the original draft'
        : 'tutor self check keeps the pinned grade and feedback',
      async ({ page }) => {
        const turn = {
          ...fourth,
          question: { id: fourth.question.id, type: 'explain', prompt: 'Explain the gradient.' },
        };
        const { frame, button, status, notify, notifyError } = await mount(page, 'review', turn);
        const draft = frame.getByRole('textbox');
        await draft.fill('My explanation');
        await button('Submit').click();
        await expect(status).toHaveText('Sent to tutor for grading');
        if (fails) {
          await notifyError('Grading failed. Try again.');
          await expect(status).toHaveText('Grading failed. Try again.');
          await expect(draft).toBeEditable();
          await expect(draft).toHaveValue('My explanation');
          await expect(button('Submit')).toBeEnabled();
          return;
        }
        await notify({ status: 'self_check_required' });
        await expect(status).toHaveText('Grading your explanation in chat…');
        await notify(receipt);
        await expect(frame.getByText(grade.solution)).toBeVisible();
        await expect(frame.getByText(fifth.question.prompt)).toHaveCount(0);
        await expect(button('Submit')).toHaveCount(0);
      },
    );
  }

  test('pending Next question handoff retains the saved feedback', async ({ page }) => {
    const { frame, button, calls, notify, release } = await mount(page, 'review', fourth, {
      replies: [{ result: result(receipt) }],
      messages: [{ hold: true, result: {} }],
    });
    await frame.getByRole('button', { name: /Five/ }).click();
    await button('Submit').click();
    await button('Next question').click();
    await expect.poll(calls).toHaveLength(2);
    await notify(fifth);
    await release();
    await expect(frame.getByText(grade.solution)).toBeVisible();
    await expect(button('Submit')).toHaveCount(0);
  });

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
