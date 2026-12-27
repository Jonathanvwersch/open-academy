import { expect, test } from '@playwright/test';
import { explanationTests } from './mcp-explanations';
import { chat, mount, result, submission } from './mcp-host';
import { progressTests } from './mcp-progress';
import { renderingTests } from './mcp-rendering';
import { reviewRemountTests } from './mcp-review-remount';

import {
  grade,
  lapseResult,
  nextQuestion,
  question,
  quiz,
  review,
  solution,
} from './mcp-widget-fixtures';

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test.describe('Widget rendering', () => renderingTests());
test.describe('Review remounts', () => reviewRemountTests());

test.describe('Explanation cards', () => {
  explanationTests();
  for (const widget of ['review', 'quiz'] as const) {
    test(`${widget} shows grading while the tutor retries`, async ({ page }) => {
      const { frame, status } = await mount(page, widget, { status: 'self_check_required' });
      await expect(status).toHaveText('Grading your explanation in chat…');
      await expect(frame.getByText('Continue in chat')).toHaveCount(0);
    });
  }
});

for (const transparent of [false, true]) {
  test(`Review selects and submits the option ID with ${transparent ? 'transparent' : 'unset'} host colors`, async ({
    page,
  }) => {
    const { frame, button, calls } = await mount(page, 'review', review, {
      transparent,
      replies: [{ result: result(grade) }],
    });
    const first = frame.getByRole('button', { name: /Four/ });
    const second = frame.getByRole('button', { name: /Five/ });
    if (transparent) {
      await expect(frame.locator('html')).toHaveCSS('--color-background-info', '');
    }
    await first.click();
    await expect(first).toHaveAttribute('aria-pressed', 'true');
    await second.click();
    await expect(first).toHaveAttribute('aria-pressed', 'false');
    await expect(second).toHaveAttribute('aria-pressed', 'true');
    await expect(second).toHaveCSS('background-color', 'rgb(233, 236, 227)');
    await expect(second).toHaveCSS('color', 'rgb(31, 36, 33)');
    await expect(first).not.toHaveCSS('background-color', 'rgb(233, 236, 227)');
    await expect(second.locator('.badge')).toHaveText('B');
    await expect(second.locator('.badge')).toHaveCSS('background-color', 'rgb(60, 73, 57)');
    await button('Submit').click();
    await expect(frame.getByRole('heading', { name: '✓ Correct', exact: true })).toBeVisible();
    await expect.poll(calls).toEqual([submission(review.target, { answer: 'opt-37' })]);
  });
}

test('Review falls back to the stage when the topic is unavailable', async ({ page }) => {
  const { frame } = await mount(page, 'review', { ...review, title: null });
  await expect(frame.locator('header span').first()).toHaveText('Review');
});

for (const format of ['structured', 'wrapped', 'direct']) {
  test(`Review reveals a lapse immediately with ${format} content`, async ({ page }) => {
    const reply =
      format === 'structured'
        ? result(lapseResult)
        : {
            content: [
              {
                type: 'text',
                text: JSON.stringify(format === 'wrapped' ? { data: lapseResult } : lapseResult),
              },
            ],
          };
    const { frame, button, calls, notify } = await mount(page, 'review', review, {
      replies: [{ result: reply }],
    });
    await expect(frame.locator('header')).toContainText('Review: Addition');
    await expect(frame.locator('header')).toContainText('1 / 3');
    await expect(frame.getByRole('progressbar')).toHaveCSS('height', '2px');
    await expect(frame.getByText(solution)).toHaveCount(0);
    await button("I don't remember").click();
    await expect(frame.getByText("Marked as I don't remember")).toBeVisible();
    await expect(frame.locator('.question, header, .expected')).toHaveCount(0);
    await expect(frame.locator('.outcome + p')).toHaveText(solution);
    await expect(frame.getByText('Coming back soon')).toHaveCount(0);
    await notify(lapseResult);
    await expect(button("I don't remember")).toHaveCount(0);
    await expect(frame.getByText(nextQuestion.prompt)).toHaveCount(0);
    await button('Next question').click();
    await expect(frame.getByText(nextQuestion.prompt)).toBeVisible();
    await expect.poll(calls).toEqual([submission(review.target, { dontRemember: true })]);
  });
}

test('A mirrored host result reveals once while the direct answer is pending', async ({ page }) => {
  const { frame, button, calls, notify, release } = await mount(page, 'review', review, {
    replies: [{ hold: true, result: result(lapseResult) }],
  });
  await button("I don't remember").click();
  await expect.poll(calls).toHaveLength(1);
  await notify(review);
  await expect(button('Submit')).toBeDisabled();
  await notify(lapseResult);
  await expect(frame.getByText("Marked as I don't remember")).toBeVisible();
  await release();
  await expect(frame.getByText(solution)).toHaveCount(1);
  await expect(button('Next question')).toBeEnabled();
});

test('Incorrect answers show the solution and support discussion', async ({ page }) => {
  const { frame, button, calls } = await mount(
    page,
    'review',
    {
      ...review,
      question: {
        ...question,
        options: [
          { id: 'opt-91', text: '1. Four' },
          { id: 'opt-37', text: 'B) 2. Five' },
        ],
      },
    },
    { replies: [{ result: result({ ...grade, outcome: 'incorrect' }) }] },
  );
  await expect(frame.locator('button[aria-pressed]')).toHaveText(['AFour', 'BFive']);
  await frame.getByRole('button', { name: /Four/ }).click();
  await button('Submit').click();
  await expect(frame.getByText('✕ Incorrect')).toBeVisible();
  await expect(frame.locator('#card > p')).toHaveText([solution]);
  await button('Discuss in chat').click();
  await expect(button('Finish')).toBeVisible();
  await expect
    .poll(calls)
    .toEqual([
      submission(review.target, { answer: 'opt-91' }),
      chat(`Help me understand this question from Review · Addition. “${question.prompt}”`),
    ]);
});

test('Review retries show coaching and return to the active question', async ({ page }) => {
  const retry = {
    ...review,
    target: { ...review.target, expectedAttempt: 3 },
    outcome: 'incorrect',
    retryAllowed: true,
    feedback: 'Incorrect. Count one more step.',
    correctAnswer: 'Five',
  };
  const { frame, button } = await mount(page, 'review', review, {
    replies: [{ result: result(retry) }],
  });
  await frame.getByRole('button', { name: /Four/ }).click();
  await button('Submit').click();
  await expect(frame.locator('#card > *')).toHaveText([
    '✕ Incorrect',
    'Count one more step.',
    'Try againDiscuss in chat',
  ]);
  await button('Try again').click();
  await expect(frame.locator('header span')).toHaveText(['Review: Addition', '1 / 3']);
  await expect(frame.getByRole('heading')).toHaveText(question.prompt);
  await expect(button('Submit')).toBeEnabled();
});

test('Lesson recall uses the assisted path and escapes the expected answer', async ({ page }) => {
  const ref = { conceptId: 'addition', activityId: 'activity', problemId: 'problem' };
  const { frame, button, calls } = await mount(
    page,
    'review',
    {
      ...review,
      ...ref,
      stage: 'lesson_question',
      target: { ...ref, kind: 'lesson' },
      question: { ...question, type: 'text', options: undefined },
    },
    {
      replies: [{ result: result({ assisted: true, credit: 0, correctAnswer: '<img src=x>' }) }],
    },
  );
  await expect(frame.getByText('Lesson · Addition')).toBeVisible();
  await button("I don't remember").click();
  await expect(frame.getByRole('heading')).toHaveText("Marked as I don't remember");
  await expect(frame.getByText('Assisted · No credit')).toBeVisible();
  await expect(frame.locator('.outcome + p')).toHaveText('<img src=x>');
  await expect(frame.locator('img, .expected')).toHaveCount(0);
  await expect
    .poll(calls)
    .toEqual([
      { method: 'tools/call', params: { name: 'explain_lesson_problem', arguments: ref } },
    ]);
});

test('Review retires a stale question without claiming the answer was saved', async ({ page }) => {
  const error = { staleTarget: true, error: 'Session ended' };
  const { frame, button, status, calls } = await mount(page, 'review', review, {
    checks: [{ result: result({ reviewStatus: 'unavailable' }) }],
    replies: [
      { result: { isError: true, content: [{ type: 'text', text: JSON.stringify(error) }] } },
    ],
  });
  await frame.getByRole('button', { name: /Four/ }).click();
  await button('Submit').click();
  await expect(frame.getByText('This question is no longer current.')).toBeVisible();
  await expect(frame.getByText(/✓|Answered in chat|Answer saved/)).toHaveCount(0);
  await expect(frame.getByRole('heading')).toHaveCount(0);
  await button('Current question').click();
  await expect(status).toBeEmpty();
  await expect
    .poll(calls)
    .toEqual([
      submission(review.target, { answer: 'opt-91' }),
      chat('Show my current review question.'),
    ]);
});

for (const widget of ['review', 'quiz'] as const) {
  const turn = widget === 'review' ? review : quiz;
  const key = widget === 'review' ? 'sum · activity · 2' : 'item · quiz';
  for (const tools of [true, false]) {
    test(`${widget} reports ${tools ? 'failed' : 'unsupported'} submission and sends the selected answer to chat`, async ({
      page,
    }) => {
      const message = 'Host rejected the tool request';
      const { frame, button, status, calls } = await mount(page, widget, turn, {
        tools,
        replies: [{ error: { code: -32000, message } }],
      });
      await frame.getByRole('button', { name: /Five/ }).click();
      await button('Submit').click();
      await expect(status).toContainText('Your answer was sent to chat for confirmation.');
      await expect(status).toContainText(
        tools ? message : 'This host does not support direct answer submission.',
      );
      await expect(status).not.toContainText(/[:—]/);
      await expect(button('Submit')).toHaveCount(0);
      await expect
        .poll(calls)
        .toEqual([
          ...(tools ? [submission(turn.target, { answer: 'opt-37' })] : []),
          chat(
            `Check whether my answer was saved. Submit only for the same current question and attempt (${key}). My answer is\nopt-37`,
          ),
        ]);
    });
  }
}

for (const width of [600, 320]) {
  test(`Review separates a submit_answer receipt and active question at ${width}px`, async ({
    page,
  }) => {
    const forgot = width === 320;
    const { frame, button, notify, calls } = await mount(page, 'review', review, {
      replies: [
        { result: result({ outcome: forgot ? 'incorrect' : 'correct', correctAnswer: 'Four' }) },
      ],
    });
    await page
      .locator('iframe')
      .evaluate((node, size) => node.setAttribute('width', String(size)), width);
    await expect(frame.getByRole('heading')).toHaveText(question.prompt);
    await expect(frame.locator('main')).toHaveCSS('border-top-width', '1px');
    const target = { ...review.target, exerciseId: nextQuestion.id, expectedAttempt: 1 };
    await notify({
      ...review,
      ...grade,
      reviewTitle: 'Addition',
      title: 'Arithmetic',
      question: nextQuestion,
      questionNumber: 2,
      target,
    });
    const previous = frame.locator('.previous');
    const active = frame.locator('.question');
    await expect(previous.locator('header, small, hr, .expected')).toHaveCount(0);
    await expect(active.locator('header span')).toHaveText(['Review: Arithmetic', '2 / 3']);
    await expect(previous.locator('h3, p')).toHaveText(['✓ Correct', solution]);
    await expect(previous.getByText('Expected answer')).toHaveCount(0);
    await expect(frame.getByText('Answer saved')).toHaveCount(0);
    await expect(active.getByRole('heading')).toHaveText(nextQuestion.prompt);
    for (const panel of [previous, active]) {
      await expect(panel).toHaveCSS('border-top-width', '1px');
    }
    const bar = active.getByRole('progressbar');
    await expect(bar).toHaveCSS('height', '2px');
    await expect(bar).toHaveAttribute('value', '2');
    const top = await previous.boundingBox();
    const bottom = await active.boundingBox();
    const line = await bar.boundingBox();
    if (!top || !bottom || !line) throw new Error('Missing review layout');
    expect(bottom.y - top.y - top.height).toBeCloseTo(12, 0);
    expect(line.y - bottom.y).toBeCloseTo(1, 0);
    expect(bottom.width).toBe(width);
    if (forgot) {
      await button("I don't remember").click();
    } else {
      await active.getByRole('button', { name: /Four/ }).click();
      await button('Submit').click();
    }
    await expect(previous).toHaveCount(0);
    await expect(
      frame.getByText(forgot ? "Marked as I don't remember" : '✓ Correct'),
    ).toBeVisible();
    await expect
      .poll(calls)
      .toEqual([submission(target, forgot ? { dontRemember: true } : { answer: 'opt-91' })]);
  });
}

test('Standalone receipt starts with the outcome without a schedule', async ({ page }) => {
  const nextReviewAt = new Date(Date.now() + 4 * 86400000).toISOString();
  const { frame } = await mount(page, 'review', { ...grade, nextReviewAt });
  await expect(frame.locator('main')).toHaveCSS('border-top-width', '1px');
  await expect(frame.locator('#card > :first-child')).toHaveText('✓ Correct');
  await expect(frame.locator('p')).toHaveText([solution]);
  await expect(frame.locator('.expected')).toHaveCount(0);
  await expect(frame.getByText('Answer saved')).toHaveCount(0);
  await expect(frame.getByRole('progressbar')).toHaveCount(0);
});

test('Review keeps the newer card when a pending submission replies late', async ({ page }) => {
  const { frame, button, notify, calls, release, status } = await mount(page, 'review', review, {
    replies: [{ hold: true, result: result(grade) }],
  });
  await frame.getByRole('button', { name: /Five/ }).click();
  await button('Submit').click();
  await expect.poll(calls).toEqual([submission(review.target, { answer: 'opt-37' })]);
  await expect(button('Submit')).toBeDisabled();

  const target = { ...review.target, exerciseId: nextQuestion.id, expectedAttempt: 1 };
  await notify({ ...review, question: nextQuestion, target });
  await expect(frame.getByRole('heading')).toHaveText(nextQuestion.prompt);
  const choice = frame.getByRole('button', { name: /Four/ });
  await choice.click();
  await release();

  await expect(frame.getByRole('heading')).toHaveText(nextQuestion.prompt);
  await expect(choice).toHaveAttribute('aria-pressed', 'true');
  await expect(button('Submit')).toBeEnabled();
  await expect(status).toBeEmpty();
});

test('Review hands a non-review tool-result notification back to chat', async ({ page }) => {
  const { frame, button, notify, calls } = await mount(page, 'review', review);
  await expect(frame.getByRole('heading')).toHaveText(question.prompt);
  await notify({ ...quiz, saved: true });
  await expect(frame.getByText('Lesson quiz')).toBeVisible();
  await expect(frame.getByRole('button')).toHaveText('Continue in chat');
  await button('Continue in chat').click();
  await expect(frame.getByRole('button')).toHaveCount(0);
  await expect.poll(calls).toEqual([chat('Continue with my current study activity in chat.')]);
});

test('Quiz advances from start_quiz through both answers and grading', async ({ page }) => {
  const target = { ...quiz.target, itemId: 'last' };
  const ref = { activityId: quiz.activityId, conceptId: quiz.conceptId };
  const last = { attemptId: 'attempt', passed: true, score: 1, correctCount: 2, total: 2 };
  const { frame, button, calls } = await mount(page, 'quiz', quiz, {
    replies: [
      {
        result: result({ ...quiz, questionNumber: 2, question: nextQuestion, target, saved: true }),
      },
      { result: result({ ...ref, stage: 'lesson_quiz_finished', next: 'finish_quiz' }) },
      { result: result({ run: { quiz: { last } }, activityCompleted: true }) },
    ],
  });
  await expect(frame.getByRole('heading')).toHaveText(question.prompt);
  const choice = frame.getByRole('button', { name: /Five/ });
  await choice.click();
  await expect(choice).toHaveAttribute('aria-pressed', 'true');
  await button('Submit').click();
  await expect(frame.getByRole('heading')).toHaveText(nextQuestion.prompt);
  await frame.getByRole('button', { name: /Four/ }).click();
  await button('Submit').click();
  await expect(frame.getByRole('heading')).toHaveText('Quiz passed');
  await expect(frame.getByText('100% · 2 of 2 correct')).toBeVisible();
  await expect.poll(calls).toEqual([
    submission(quiz.target, { answer: 'opt-37' }),
    submission(target, { answer: 'opt-91' }),
    {
      method: 'tools/call',
      params: { name: 'finish_quiz', arguments: { quiz: { kind: 'lesson', ...ref } } },
    },
  ]);
});

test.describe('Progress cards', () => {
  progressTests();
});

test('Review omits the schedule and answer label for correct free recall', async ({ page }) => {
  const nextReviewAt = new Date(Date.now() + 4 * 86400000).toISOString();
  const { frame, button, calls } = await mount(
    page,
    'review',
    { ...review, question: { ...question, type: 'text', options: undefined } },
    { replies: [{ result: result({ ...grade, nextReviewAt }) }] },
  );
  await frame.getByRole('textbox').fill('Five');
  await button('Submit').click();
  await expect(frame.getByText('✓ Correct')).toBeVisible();
  await expect(frame.locator('.expected')).toHaveCount(0);
  await expect(frame.locator('header, small, hr')).toHaveCount(0);
  await expect(frame.getByText(solution)).toBeVisible();
  await button('Finish').click();
  await expect
    .poll(calls)
    .toEqual([
      submission(review.target, { answer: 'Five' }),
      chat('Continue with my current study activity in chat.'),
    ]);
});

test('Delayed lesson grades cannot replace the pending or saved answer on the next problem', async ({
  page,
}) => {
  const ref = { conceptId: 'addition', activityId: 'activity' };
  const target = { ...ref, kind: 'lesson', problemId: 'one' };
  const turn = {
    ...ref,
    stage: 'lesson_question',
    next: 'submit_answer',
    question,
    target,
    teaching: { title: 'Sums' },
    submissionHeld: false,
  };
  const next = {
    ...turn,
    target: { ...target, problemId: 'two' },
    question: nextQuestion,
    correct: 1,
    answerOptions: { selected: ['opt-37'], correct: ['opt-37'] },
    solution,
  };
  const { frame, button, calls, notify, release } = await mount(page, 'review', turn, {
    replies: [
      { result: result(next) },
      {
        hold: true,
        result: result({ correct: 0, correctAnswer: 'Four', solution: 'Three plus one is four.' }),
      },
    ],
  });
  await expect(frame.getByText('Lesson · Sums')).toBeVisible();
  await frame.getByRole('button', { name: /Five/ }).click();
  await button('Submit').click();
  await expect(frame.getByText(solution)).toBeVisible();
  await button('Next question').click();
  await frame.getByRole('button', { name: /Five/ }).click();
  await button('Submit').click();
  await expect.poll(calls).toHaveLength(2);
  await notify(next);
  await notify({ ...next, solution: 'A different old explanation.' });
  await expect(button('Submit')).toBeDisabled();
  await release();
  await expect(frame.getByText('Three plus one is four.')).toBeVisible();
  await notify(next);
  await expect(frame.getByText(solution)).toHaveCount(0);
  await expect(frame.getByText('✕ Incorrect')).toBeVisible();
  await expect
    .poll(calls)
    .toEqual([
      submission(target, { answer: 'opt-37' }),
      submission(next.target, { answer: 'opt-37' }),
    ]);
});

for (const feedback of ['You counted one step too few.', solution]) {
  test(`Review shows the solution once with ${feedback === solution ? 'repeated' : 'distinct'} feedback`, async ({
    page,
  }) => {
    const { frame, button } = await mount(page, 'review', review, {
      replies: [{ result: result({ ...grade, outcome: 'incorrect', feedback }) }],
    });
    await frame.getByRole('button', { name: /Four/ }).click();
    await button('Submit').click();
    await expect(frame.locator('#card > p')).toHaveText([solution]);
    await expect(frame.getByText(solution, { exact: true })).toHaveCount(1);
  });
}
