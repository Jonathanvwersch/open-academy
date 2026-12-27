import { expect, test } from '@playwright/test';
import { chat, mount, result, submission } from './mcp-host';
import { reviewStorageTests } from './mcp-review-storage';
import { grade, nextQuestion, question, review } from './mcp-widget-fixtures';

const initial = { ...review, questionNumber: 2, totalQuestions: 9 };
const next = {
  ...initial,
  questionNumber: 3,
  title: 'Arithmetic',
  question: nextQuestion,
  target: { ...review.target, exerciseId: nextQuestion.id, expectedAttempt: 1 },
};
const checked = (reviewStatus: unknown) => ({ result: result({ reviewStatus }) });
const saved = { ...next, ...grade, reviewTitle: initial.title, attemptId: 'attempt' };
const check = {
  name: 'get_review_status',
  arguments: { sessionId: initial.sessionId, activityId: initial.activityId },
};

export function reviewRemountTests() {
  reviewStorageTests();
  for (const tools of [false, 'disabled'] as const) {
    test(`a mobile remount without storage reconciles Q6 to Q7 with serverTools ${tools ? 'false' : 'absent'}`, async ({
      page,
    }) => {
      const q6 = { ...initial, questionNumber: 6 };
      const q7 = { ...next, questionNumber: 7 };
      const { frame, button, checks, remount, release } = await mount(page, 'review', q6, {
        storage: true,
        checks: [checked(q6), { ...checked(q7), hold: true }],
        replies: [{ result: result({ ...q7, ...grade }) }],
      });
      await frame.getByRole('button', { name: /Five/ }).click();
      await button('Submit').click();
      await button('Next question').click();
      await expect(frame.locator('header')).toContainText('7 / 9');
      await page.evaluate(() => {
        sessionStorage.clear();
        localStorage.clear();
      });
      await remount(tools);
      await expect.poll(checks).toEqual([check, check]);
      await expect(frame.getByText(question.prompt)).toHaveCount(0);
      await release();
      await expect(frame.locator('header')).toContainText('7 / 9');
      await expect(frame.getByRole('heading')).toHaveText(nextQuestion.prompt);
      await expect(button('Submit')).toBeEnabled();
    });
  }

  for (const storage of [true, false]) {
    test(`replays question 2 after advancing to 3 with storage ${storage ? 'available' : 'blocked'}`, async ({
      page,
    }) => {
      const { frame, button, checks, calls, remount, release, status } = await mount(
        page,
        'review',
        initial,
        {
          storage,
          checks: [checked(initial), { ...checked(next), hold: true }, checked('complete')],
          replies: [{ result: result(saved) }],
        },
      );
      await expect(frame.locator('header')).toContainText('2 / 9');
      await frame.getByRole('button', { name: /Five/ }).click();
      await button('Submit').click();
      await button('Next question').click();
      await expect(frame.locator('header')).toContainText('3 / 9');
      const stored = await frame.locator('body').evaluate(() => {
        try {
          return Object.entries(sessionStorage);
        } catch {
          return null;
        }
      });
      if (storage) {
        expect(stored).toHaveLength(1);
        expect(stored?.[0][0]).toContain(JSON.stringify(initial.target));
        expect(JSON.parse(stored?.[0][1] ?? 'null').next).toEqual(next);
        expect(stored?.[0][1]).not.toMatch(/correctAnswer|solution|feedback|attemptId/);
        expect(await page.evaluate(() => Object.entries(localStorage))).toEqual(stored);
        await page.evaluate(() => sessionStorage.clear());
      } else expect(stored).toBeNull();

      await remount();
      await expect.poll(checks).toEqual([check, check]);
      if (storage) {
        await expect(frame.getByRole('heading')).toHaveText(nextQuestion.prompt);
        await expect(button('Submit')).toBeDisabled();
      } else await expect(button('Submit')).toHaveCount(0);
      await expect(frame.getByText(question.prompt)).toHaveCount(0);
      await release();
      await expect(frame.getByRole('heading')).toHaveText(nextQuestion.prompt);
      await expect(frame.locator('header')).toContainText('Review: Arithmetic');
      await expect(frame.locator('header')).toContainText('3 / 9');
      await expect(button('Submit')).toBeEnabled();
      await expect(status).toBeEmpty();

      await remount();
      await expect(frame.getByText('✓ Review complete')).toBeVisible();
      await expect(frame.locator('header')).toHaveText('Review: Addition');
      await expect(button('Submit')).toHaveCount(0);
      expect(await calls()).toEqual([submission(initial.target, { answer: 'opt-37' })]);
    });
  }

  test('review storage expires and evicts old checkpoints while retaining the latest preview', async ({
    page,
  }) => {
    const fourth = {
      ...next,
      questionNumber: 4,
      question: { ...nextQuestion, id: 'fourth', prompt: 'What is two plus two?' },
      target: { ...next.target, exerciseId: 'fourth' },
    };
    const { frame, button, remount } = await mount(page, 'review', initial, {
      storage: true,
      checks: [checked(initial), checked('complete')],
      replies: [{ result: result(saved) }, { result: result({ ...fourth, ...grade }) }],
    });
    await expect(button('Submit')).toBeEnabled();
    await page.evaluate(() => {
      for (const store of [sessionStorage, localStorage]) {
        store.setItem('unrelated', 'keep');
        store.setItem('academy.review.corrupt', '{');
        for (let i = 0; i <= 32; i++) {
          const savedAt = i === 0 ? 1 : Date.now() - 60000 + i;
          store.setItem(
            `academy.review.${i}`,
            JSON.stringify({ savedAt, activityId: 'old', answered: 'old' }),
          );
        }
      }
    });
    for (const number of [3, 4]) {
      await frame.getByRole('button', { name: /Five/ }).click();
      await button('Submit').click();
      await button('Next question').click();
      await expect(frame.locator('header')).toContainText(`${number} / 9`);
    }
    const stores = () =>
      page.evaluate(() => [Object.entries(sessionStorage), Object.entries(localStorage)]);
    for (const entries of await stores()) {
      expect(entries).toContainEqual(['unrelated', 'keep']);
      const reviews = entries.filter(([name]) => name.startsWith('academy.review.'));
      expect(reviews).toHaveLength(32);
      expect(reviews.map(([name]) => name)).not.toContain('academy.review.1');
      expect(reviews.map(([name]) => name)).not.toContain('academy.review.0');
      expect(reviews.map(([, raw]) => JSON.parse(raw).next).filter(Boolean)).toEqual([fourth]);
    }
    await remount();
    await expect(frame.getByText('✓ Review complete')).toBeVisible();
    for (const entries of await stores()) {
      expect(JSON.stringify(entries)).not.toContain(fourth.question.prompt);
    }
  });

  test('a replay stays closed after grading with blocked storage and a failed check', async ({
    page,
  }) => {
    const { frame, button, notify, calls } = await mount(page, 'review', initial, {
      storage: false,
      checks: [checked(initial), { error: { code: -32000, message: 'Offline' } }],
      replies: [{ result: result(saved) }],
    });
    await frame.getByRole('button', { name: /Five/ }).click();
    await button('Submit').click();
    await expect(button('Next question')).toBeVisible();
    await notify(initial);
    await expect(frame.getByText('✓ Answer saved')).toBeVisible();
    await expect(button('Current question')).toBeVisible();
    await expect(button('Submit')).toHaveCount(0);
    expect(await calls()).toEqual([submission(initial.target, { answer: 'opt-37' })]);
  });

  for (const [reason, reply] of [
    ['the check fails', { error: { code: -32000, message: 'Offline' } }],
    ['status repeats the answered question', checked(initial)],
  ] as const) {
    test(`a saved receipt stays closed when ${reason}`, async ({ page }) => {
      const { frame, button, remount, calls } = await mount(page, 'review', initial, {
        storage: true,
        checks: [checked(initial), reply],
        replies: [{ result: result(saved) }],
      });
      await button("I don't remember").click();
      await button('Next question').click();
      await remount();
      await expect(frame.getByText('✓ Answer saved')).toBeVisible();
      await expect(frame.locator('header')).toHaveText('Review: Addition');
      await expect(button('Submit')).toHaveCount(0);
      await expect(button('Current question')).toBeVisible();
      expect(await calls()).toHaveLength(1);
    });
  }

  for (const terminal of [true, false]) {
    test(`a chat explanation keeps a saved receipt after remount with ${terminal ? 'no continuation' : 'a continuation'}`, async ({
      page,
    }) => {
      const turn = {
        ...initial,
        question: { ...question, type: 'explain', prompt: 'Explain your sum.' },
      };
      const offline = { error: { code: -32000, message: 'Offline' } };
      const { frame, button, status, notify, remount, calls } = await mount(page, 'review', turn, {
        storage: true,
        checks: [checked(turn), ...(terminal ? [] : [checked(next)]), offline],
      });
      await frame.getByRole('textbox').fill('My private explanation');
      await button('Submit').click();
      await expect(status).toHaveText('Sent to tutor for grading');
      await notify({
        ...(terminal ? {} : next),
        ...grade,
        attemptId: 'explanation',
        reviewTitle: initial.title,
        activityCompleted: terminal,
        feedback: 'Personal feedback',
      });
      await expect(frame.locator('.outcome + p')).toHaveText(grade.solution);
      const stored = await frame.locator('body').evaluate(() => JSON.stringify(sessionStorage));
      expect(stored).not.toMatch(/private explanation|Personal feedback|correctAnswer|solution/);
      await remount();
      await expect(frame.getByText('✓ Answer saved')).toBeVisible();
      await expect(frame.locator('header')).toHaveText('Review: Addition');
      await expect(frame.getByText('✓ Review complete')).toHaveCount(0);
      await expect(button('Submit')).toHaveCount(0);
      await button('Current question').click();
      await expect.poll(calls).toHaveLength(2);
      const handoff = (await calls())[1];
      expect(handoff).toEqual(chat('Show my current review question.'));
      expect(JSON.stringify(handoff)).not.toContain(turn.sessionId);
    });
  }

  test('an activity completion without a verified continuation keeps a recovery action', async ({
    page,
  }) => {
    const { frame, button, remount } = await mount(page, 'review', initial, {
      storage: true,
      checks: [checked(initial), checked('unavailable')],
      replies: [
        {
          result: result({
            ...grade,
            activityCompleted: true,
            saved: true,
            next: 'get_next_activity',
          }),
        },
      ],
    });
    await button("I don't remember").click();
    await expect(button('Finish')).toBeVisible();
    await remount();
    await expect(frame.getByText('✓ Answer saved')).toBeVisible();
    await expect(button('Current question')).toBeVisible();
    await expect(button('Submit')).toHaveCount(0);
  });

  test('a replayed grade cannot reopen its continuation after another device finished', async ({
    page,
  }) => {
    const { frame, button, calls } = await mount(page, 'review', saved, {
      checks: [checked('complete')],
    });
    await expect(frame.getByText('✓ Review complete')).toBeVisible();
    await expect(frame.locator('header')).toHaveText('Review: Arithmetic');
    await expect(button('Submit')).toHaveCount(0);
    expect(await calls()).toEqual([]);
  });

  for (const [reason, reply, tools = true] of [
    ['the status call rejects', { error: { code: -32000, message: 'Offline' } }],
    ['the status tool reports an error', { result: { ...result({}), isError: true } }],
    ['status is unavailable', checked('unavailable')],
    ['the status call times out', { ...checked('unavailable'), hold: true }],
    ['serverTools is absent', checked('unavailable'), false],
    ['serverTools is false', checked('unavailable'), 'disabled'],
  ] as const) {
    for (const [tool, data] of [
      ['get_next_activity', initial],
      ['submit_answer', saved],
    ] as const) {
      const timeout = 'hold' in reply && reply.hold;
      test(`${tool} preserves the unanswered question when ${reason}`, async ({ page }) => {
        if (timeout) await page.clock.install();
        const { frame, button, checks, calls, remount } = await mount(page, 'review', data, {
          tools,
          checks: [reply, reply],
        });
        for (const replay of [false, true]) {
          if (replay) await remount();
          await expect.poll(checks).toEqual(replay ? [check, check] : [check]);
          if (timeout) await page.clock.fastForward(31000);
          await expect(frame.locator('.question header')).toContainText(`Review: ${data.title}`);
          await expect(frame.getByRole('heading', { name: data.question.prompt })).toBeVisible();
          for (const option of data.question.options) {
            await expect(
              frame.getByRole('button', { name: new RegExp(option.text) }),
            ).toBeVisible();
          }
          if (tool === 'submit_answer') {
            await expect(frame.locator('.previous > *')).toHaveText(['✓ Correct', grade.solution]);
          }
          await expect(button('Submit')).toBeEnabled();
          await expect(button('Current question')).toHaveCount(0);
          expect(await calls()).toEqual([]);
        }
      });

      test(`${tool} keeps an answered question closed on replay when ${reason}`, async ({
        page,
      }) => {
        if (timeout) await page.clock.install();
        const { frame, button, calls, checks, remount } = await mount(page, 'review', data, {
          storage: true,
          checks: [checked(data), reply],
          replies: [{ result: result({ outcome: 'incorrect', dontRemember: true }) }],
        });
        await button("I don't remember").click();
        await expect(button('Finish')).toBeVisible();
        await remount(tools);
        await expect.poll(checks).toEqual([check, check]);
        if (timeout) await page.clock.fastForward(31000);
        await expect(button('Current question')).toBeVisible();
        await expect(button('Submit')).toHaveCount(0);
        await expect(frame.getByText(data.question.prompt)).toHaveCount(0);
        if (tool === 'submit_answer') {
          await expect(frame.locator('#card > *')).toHaveText([
            '✓ Correct',
            grade.solution,
            'Current question',
          ]);
        }
        expect(await calls()).toEqual([submission(data.target, { dontRemember: true })]);
      });
    }
  }

  for (const [reason, reply] of [
    ['rejects', { error: { code: -32000, message: 'Offline' } }],
    ['reports an error', { result: { isError: true } }],
    ['is unsupported', { error: { code: -32601, message: 'Method not found' } }],
    ['times out', { result: {}, hold: true }],
  ] as const) {
    test(`Finish keeps the completed review when chat ${reason}`, async ({ page }) => {
      const timeout = 'hold' in reply && reply.hold;
      if (timeout) await page.clock.install();
      const last = { ...initial, questionNumber: 9 };
      const { frame, button, status, calls, checks } = await mount(page, 'review', last, {
        replies: [{ result: result({ ...grade, saved: true, activityCompleted: true }) }],
        messages: [reply],
      });
      await frame.getByRole('button', { name: /Five/ }).click();
      await button('Submit').click();
      await expect(frame.getByText('✓ Correct')).toBeVisible();
      await button('Finish').click();
      await expect
        .poll(calls)
        .toEqual([
          submission(last.target, { answer: 'opt-37' }),
          chat('Continue with my current study activity in chat.'),
        ]);
      if (timeout) await page.clock.fastForward(31000);
      await expect(button('Finish')).toHaveCount(0);
      await expect(frame.getByText('✓ Review complete')).toBeVisible();
      await expect(frame.getByText('✓ Correct')).toBeVisible();
      await expect(status).toBeEmpty();
      await expect(
        frame.getByText('Could not confirm the result. Try again or resume in chat.'),
      ).toHaveCount(0);
      expect(await checks()).toEqual([check]);
    });
  }

  test('an unfinished standalone grade keeps a retry after failed chat handoffs', async ({
    page,
  }) => {
    await page.clock.install();
    const { frame, button, status, calls } = await mount(
      page,
      'review',
      { ...grade, saved: true, activityCompleted: false, next: 'get_next_activity' },
      { messages: [{ result: { isError: true } }, { result: {}, hold: true }, { result: {} }] },
    );
    const retry = button('Continue in chat');
    await button('Finish').click();
    await expect(frame.getByText('✓ Answer saved')).toBeVisible();
    await expect(retry).toBeEnabled();
    await retry.click();
    await expect.poll(calls).toHaveLength(2);
    await page.clock.fastForward(31000);
    await expect(retry).toBeEnabled();
    await expect(frame.getByText('✓ Answer saved')).toHaveCount(1);
    await expect(frame.getByText('✓ Correct')).toBeVisible();
    await expect(status).toBeEmpty();
    await retry.click();
    await expect(retry).toHaveCount(0);
    await expect(frame.getByText('✓ Answer saved')).toBeVisible();
    await expect(frame.getByText(grade.solution)).toBeVisible();
    expect(await calls()).toEqual(
      Array(3).fill(chat('Continue with my current study activity in chat.')),
    );
  });

  test('Finish handles a standalone completed review without server tools', async ({ page }) => {
    const { frame, button, status, checks } = await mount(
      page,
      'review',
      { ...grade, reviewTitle: initial.title, activityCompleted: true },
      { tools: false, messages: [{ error: { code: -32601, message: 'Method not found' } }] },
    );
    await button('Finish').click();
    await expect(frame.getByText('✓ Review complete')).toBeVisible();
    await expect(status).toBeEmpty();
    expect(await checks()).toEqual([]);
  });

  for (const [questionNumber, summary] of [
    [9, '✓ Review complete'],
    [6, '✓ Answer saved'],
  ] as const) {
    test(`Finish preserves a saved Q${questionNumber} without continuation data`, async ({
      page,
    }) => {
      const { frame, button, status } = await mount(
        page,
        'review',
        { ...initial, questionNumber },
        {
          replies: [{ result: result({ ...grade, saved: true }) }],
          messages: [{ result: { isError: true } }],
        },
      );
      await frame.getByRole('button', { name: /Five/ }).click();
      await button('Submit').click();
      await button('Finish').click();
      await expect(frame.getByText(summary)).toBeVisible();
      await expect(status).toBeEmpty();
    });
  }

  for (const theme of ['light', 'dark'] as const) {
    test(`clears chat status across review views in ${theme} mode`, async ({ page }) => {
      const { frame, status, button, notify } = await mount(page, 'review', initial, {
        theme,
        replies: [{ result: result(saved) }],
      });
      await button('Submit').click();
      await expect(status).toHaveText('Select an option first.');
      await expect(status).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await expect(status).toHaveCSS(
        'color',
        theme === 'dark' ? 'rgb(146, 145, 139)' : 'rgb(115, 120, 115)',
      );
      await button("I don't remember").click();
      await expect(button('Next question')).toBeVisible();
      await expect(status).toBeEmpty();
      await button('Discuss in chat').click();
      await expect(button('Discuss in chat')).toHaveCount(0);
      await expect(status).toBeEmpty();
      await button('Next question').click();
      await expect(button('Submit')).toBeEnabled();
      await expect(status).toBeEmpty();
      await button('Submit').click();
      await notify({ staleTarget: true });
      await expect(frame.getByText('This question is no longer current.')).toBeVisible();
      await expect(status).toBeEmpty();
      await button('Current question').click();
      await expect(button('Current question')).toHaveCount(0);
      await expect(status).toBeEmpty();
      await notify(next);
      await expect(button('Submit')).toBeEnabled();
      await expect(status).toBeEmpty();
    });
  }
}
