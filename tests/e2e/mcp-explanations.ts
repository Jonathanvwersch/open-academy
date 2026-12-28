import { expect, test } from '@playwright/test';
import { chat, mount, result, submission } from './mcp-host';
import { lapseResult, nextQuestion, question, quiz, review, solution } from './mcp-widget-fixtures';

export function explanationTests() {
  const explanation = {
    id: question.id,
    type: 'explain',
    prompt: 'How did you add?',
    rubric: [{ id: 'r1', criterion: 'Counts three steps' }],
  };

  for (const tools of [false, 'disabled', true] as const) {
    const capability = tools === false ? 'absent' : tools === 'disabled' ? 'false' : 'present';
    test(`a silent status check with serverTools ${capability} promptly allows an explanation`, async ({
      page,
    }) => {
      const { frame, checks } = await mount(
        page,
        'review',
        { ...review, question: explanation },
        {
          tools,
          checks: [{ hold: true, result: result({ reviewStatus: 'unavailable' }) }],
        },
      );
      await expect(frame.getByRole('textbox')).toBeEditable({ timeout: 3500 });
      expect(await checks()).toHaveLength(1);
    });
  }

  test('a failed review check keeps the explanation receipt alongside the unanswered next question', async ({
    page,
  }) => {
    const turn = { ...review, question: explanation };
    const { frame, button, status, notify, calls } = await mount(page, 'review', turn, {
      checks: [
        { result: result({ reviewStatus: turn }) },
        { error: { code: -32000, message: 'Offline' } },
      ],
    });
    await frame.getByRole('textbox').fill('I counted up three.');
    await button('Submit').click();
    await expect(status).toHaveText('Sent to tutor for grading');
    const feedback = 'You counted the three steps correctly.';
    await notify({
      ...review,
      reviewTitle: review.title,
      title: 'Arithmetic',
      attemptId: 'graded',
      exemplar: 'Five',
      outcome: 'correct',
      feedback,
      solution,
      question: nextQuestion,
      target: lapseResult.target,
    });
    await expect(frame.locator('.previous header')).toHaveCount(0);
    await expect(frame.locator('.question header')).toContainText('Review: Arithmetic');
    await expect(frame.getByText('✓ Correct')).toBeVisible();
    await expect(frame.locator('.expected')).toHaveCount(0);
    await expect(frame.getByText(feedback)).toHaveCount(0);
    await expect(frame.getByText(solution)).toBeVisible();
    await expect(frame.getByText(nextQuestion.prompt)).toBeVisible();
    await expect(button('Submit')).toBeEnabled();
    await expect(button('Current question')).toHaveCount(0);
    await expect(status).toBeEmpty();
    expect(await calls()).toHaveLength(1);
  });

  test('a failed tutor message keeps the explanation editable', async ({ page }) => {
    const { frame, button, status } = await mount(
      page,
      'review',
      { ...review, question: explanation },
      {
        messages: [
          { error: { code: -32000, message: 'Unavailable' } },
          { result: { isError: true } },
        ],
      },
    );
    const input = frame.getByRole('textbox');
    await input.fill('I counted.');
    for (let attempt = 0; attempt < 2; attempt++) {
      await button('Submit').click();
      await expect(status).toContainText('Could not send');
      await expect(input).toBeEditable();
      await expect(input).toHaveValue('I counted.');
    }
    await button('Submit').click();
    await expect(status).toHaveText('Sent to tutor for grading');
    await expect(button("I don't remember")).toBeDisabled();
  });

  test('forgotten explanations prefer the solution over the exemplar', async ({ page }) => {
    const { frame, button, calls } = await mount(
      page,
      'review',
      { ...review, question: explanation },
      {
        replies: [{ result: result({ outcome: 'correct', exemplar: 'Five', solution }) }],
      },
    );
    await button("I don't remember").click();
    await expect(frame.getByText("Marked as I don't remember")).toBeVisible();
    await expect(frame.locator('.expected')).toHaveCount(0);
    await expect(frame.getByText(solution)).toBeVisible();
    await expect.poll(calls).toEqual([submission(review.target, { dontRemember: true })]);
  });

  test('quiz can finish after the host sends the tutor result elsewhere', async ({ page }) => {
    const ref = { activityId: quiz.activityId, conceptId: quiz.conceptId };
    const quizAttemptId = 'current';
    const turn = { ...quiz, quizAttemptId, question: explanation, questionNumber: 2 };
    const finished = { ...ref, quizAttemptId, stage: 'lesson_quiz_finished', next: 'finish_quiz' };
    const last = { attemptId: quizAttemptId, passed: true, score: 1, correctCount: 2, total: 2 };
    const { frame, button, status, calls } = await mount(page, 'quiz', turn, {
      replies: [
        { result: result(turn) },
        { result: result({ ...finished, quizAttemptId: 'other' }) },
        { result: result(finished) },
        { result: result({ run: { quiz: { last } }, activityCompleted: true }) },
      ],
    });
    await frame.getByRole('textbox').fill('I counted.');
    await button('Submit').click();
    const check = button('Check quiz status');
    await check.click();
    await expect(status).toContainText('Still waiting');
    await expect(button('Submit')).toBeDisabled();
    await check.click();
    await expect(status).toContainText('Reopen');
    await check.click();
    await expect(frame.getByRole('heading')).toHaveText('Quiz passed');
    const tool = (name: string) => ({
      method: 'tools/call',
      params: { name, arguments: { quiz: { kind: 'lesson', ...ref } } },
    });
    expect((await calls()).slice(1)).toEqual([
      tool('get_quiz_status'),
      tool('get_quiz_status'),
      tool('get_quiz_status'),
      tool('finish_quiz'),
    ]);
  });

  for (const widget of ['review', 'quiz'] as const) {
    const turn = widget === 'review' ? review : quiz;
    const key = widget === 'review' ? 'sum · activity · 2' : 'item · quiz';
    test(`${widget} sends written explanations to the tutor once and hides criteria`, async ({
      page,
    }) => {
      const data = { ...turn, question: explanation };
      const { frame, button, status, calls, notify } = await mount(page, widget, data);
      const input = frame.getByRole('textbox');
      await expect(input).toBeVisible();
      await expect(frame.locator('html')).not.toContainText(
        'Select the ideas you included in your answer',
      );
      await expect(frame.locator('html')).not.toContainText('Counts three steps');
      await expect(
        frame.locator('[aria-pressed], [role=checkbox], input[type=checkbox]'),
      ).toHaveCount(0);
      await expect(button("I don't remember")).toHaveCount(widget === 'review' ? 1 : 0);
      await input.fill('   ');
      await button('Submit').click();
      await expect(status).toHaveText('Enter your answer first.');
      await input.fill('  I counted up three.  ');
      await button('Submit').click();
      await expect(status).toHaveText('Sent to tutor for grading');
      await notify(data);
      await expect(input).toBeDisabled();
      await expect(button('Submit')).toBeDisabled();
      await frame.locator('form').dispatchEvent('submit');
      await expect
        .poll(calls)
        .toEqual([
          chat(
            `Grade my explanation for the same current question and attempt (${key}). My answer is\nI counted up three.`,
          ),
        ]);
      await notify({
        ...turn,
        ...(widget === 'review' ? { outcome: 'correct', solution } : { saved: true }),
        question: nextQuestion,
        target: widget === 'review' ? lapseResult.target : { ...quiz.target, itemId: 'next' },
      });
      await expect(frame.getByText(nextQuestion.prompt)).toBeVisible();
      await expect(frame.getByRole('button', { name: /Four/ })).toBeEnabled();
      await expect(button('Submit')).toBeEnabled();
      if (widget === 'review') await expect(frame.locator('.previous')).toContainText(solution);
      else await expect(status).toHaveText('Answer saved');
    });
  }
}
