import { expect, test } from '@playwright/test';
import { explanationTests } from './mcp-explanations';
import { chat, mount, result, submission } from './mcp-host';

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
      await expect(frame.locator('html')).toHaveCSS('--color-background-info', 'transparent');
    }
    await first.click();
    await expect(first).toHaveAttribute('aria-pressed', 'true');
    await second.click();
    await expect(first).toHaveAttribute('aria-pressed', 'false');
    await expect(second).toHaveAttribute('aria-pressed', 'true');
    await expect(second).toHaveCSS('background-color', 'rgb(18, 70, 155)');
    await expect(second).toHaveCSS('color', 'rgb(255, 255, 255)');
    await expect(first).not.toHaveCSS('background-color', 'rgb(18, 70, 155)');
    await expect(second.locator('.badge')).toHaveText('B');
    await button('Submit').click();
    await expect(frame.getByRole('heading', { name: '✓ Correct', exact: true })).toBeVisible();
    await expect.poll(calls).toEqual([submission(review.target, { answer: 'opt-37' })]);
  });
}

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
    await expect(frame.locator('header')).toContainText('Review · Addition');
    await expect(frame.locator('header')).toContainText('1 / 3');
    await expect(frame.getByRole('progressbar')).toHaveCSS('height', '2px');
    await expect(frame.getByText(solution)).toHaveCount(0);
    await button("I don't remember").click();
    await expect(frame.getByText('↺ Marked for review')).toBeVisible();
    await expect(frame.getByText(question.prompt)).toBeVisible();
    await expect(frame.locator('[data-state=right]')).toHaveText('✓Five');
    await expect(frame.locator('[data-state=dim]')).toHaveText('AFour');
    await expect(frame.getByText(solution)).toBeVisible();
    await expect(frame.getByText('Coming back soon')).toBeVisible();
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
  await expect(frame.getByText('↺ Marked for review')).toBeVisible();
  await release();
  await expect(frame.getByText(solution)).toHaveCount(1);
  await expect(button('Next question')).toBeEnabled();
});

test('Incorrect answers retain both options and support discussion', async ({ page }) => {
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
  await expect(frame.getByText('× Incorrect')).toBeVisible();
  await expect(frame.locator('[data-state=wrong]')).toHaveText('×Four');
  await expect(frame.locator('[data-state=right]')).toHaveText('✓Five');
  await button('Discuss in chat').click();
  await expect(button('Finish')).toBeVisible();
  await expect
    .poll(calls)
    .toEqual([
      submission(review.target, { answer: 'opt-91' }),
      chat(`Help me understand this question from Review · Addition. “${question.prompt}”`),
    ]);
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
      replies: [
        { result: result({ assisted: true, credit: 0, correctAnswer: '<img src=x>', solution }) },
      ],
    },
  );
  await expect(frame.getByText('Lesson · Addition')).toBeVisible();
  await button("I don't remember").click();
  await expect(frame.getByText('Expected answer')).toBeVisible();
  await expect(frame.getByText('<img src=x>')).toBeVisible();
  await expect(frame.locator('img')).toHaveCount(0);
  await expect(frame.getByText(solution)).toBeVisible();
  await expect
    .poll(calls)
    .toEqual([
      { method: 'tools/call', params: { name: 'explain_lesson_problem', arguments: ref } },
    ]);
});

test('Review retires an already answered card without resubmitting', async ({ page }) => {
  const error = { staleTarget: true, error: 'Expired attempt' };
  const { frame, button, status, calls } = await mount(page, 'review', review, {
    replies: [
      { result: { isError: true, content: [{ type: 'text', text: JSON.stringify(error) }] } },
    ],
  });
  await frame.getByRole('button', { name: /Four/ }).click();
  await button('Submit').click();
  await expect(frame.getByText('Answered in chat')).toBeVisible();
  await expect(frame.getByRole('heading')).toHaveCount(0);
  await button('Current question').click();
  await expect(status).toHaveText('Continue in chat');
  await expect
    .poll(calls)
    .toEqual([submission(review.target, { answer: 'opt-91' }), chat('Continue with my reviews.')]);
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
    await notify({ ...review, ...grade, question: nextQuestion, questionNumber: 2, target });
    const previous = frame.locator('.previous');
    const active = frame.locator('.question');
    await expect(previous.locator('h3, p')).toHaveText(['✓ Correct', solution, 'Five']);
    await expect(previous.getByText('Expected answer')).toBeVisible();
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
    await expect(frame.getByText(forgot ? '↺ Marked for review' : '✓ Correct')).toBeVisible();
    await expect
      .poll(calls)
      .toEqual([submission(target, forgot ? { dontRemember: true } : { answer: 'opt-91' })]);
  });
}

test('Standalone receipt starts with the outcome and schedule', async ({ page }) => {
  const nextReviewAt = new Date(Date.now() + 4 * 86400000).toISOString();
  const { frame } = await mount(page, 'review', { ...grade, nextReviewAt });
  await expect(frame.locator('main')).toHaveCSS('border-top-width', '1px');
  await expect(frame.locator('#card > :first-child')).toHaveText('✓ CorrectNext review in 4 days');
  await expect(frame.locator('p')).toHaveText([solution, 'Five']);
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
  await expect(frame.getByRole('progressbar', { name: 'Geometry' })).toHaveAttribute('value', '8');
  await expect(frame.getByText(id)).toHaveCount(0);
});

test('Review shows the saved schedule and expected free recall answer', async ({ page }) => {
  const nextReviewAt = new Date(Date.now() + 4 * 86400000).toISOString();
  const { frame, button, calls } = await mount(
    page,
    'review',
    { ...review, question: { ...question, type: 'text', options: undefined } },
    { replies: [{ result: result({ ...grade, nextReviewAt }) }] },
  );
  await frame.getByRole('textbox').fill('Five');
  await button('Submit').click();
  await expect(frame.getByText('Expected answer')).toBeVisible();
  await expect(frame.getByText('Five', { exact: true })).toBeVisible();
  await expect(frame.getByText('Next review in 4 days')).toBeVisible();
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
  await expect(frame.locator('[data-state=right]')).toHaveText('✓Five');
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
  await expect(frame.getByText('× Incorrect')).toBeVisible();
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
    await expect(frame.getByText(feedback, { exact: true })).toBeVisible();
    await expect(frame.getByText(solution, { exact: true })).toHaveCount(1);
  });
}
