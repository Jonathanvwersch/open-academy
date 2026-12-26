import { expect, test } from '@playwright/test';
import { mount, result } from './mcp-host';

const question = {
  id: 'sum',
  type: 'mc',
  prompt: 'What is two plus three?',
  options: [
    { id: 'opt-91', text: 'Four' },
    { id: 'opt-37', text: 'Five' },
  ],
};
const review = {
  stage: 'question',
  kind: 'review',
  next: 'submit_answer',
  sessionId: 'session',
  activityId: 'activity',
  question,
  target: {
    kind: 'exercise',
    mode: 'review',
    sessionId: 'session',
    activityId: 'activity',
    exerciseId: question.id,
    expectedAttempt: 2,
  },
};
const quiz = {
  stage: 'lesson_quiz',
  next: 'submit_answer',
  conceptId: 'addition',
  activityId: 'quiz',
  questionNumber: 1,
  totalQuestions: 2,
  question,
  target: { kind: 'lesson_quiz', conceptId: 'addition', activityId: 'quiz', itemId: 'item' },
};
const solution = 'Start with two. Count three more steps to reach five.';
const grade = { outcome: 'correct', correctAnswer: 'Five', solution };
const nextQuestion = { ...question, id: 'second', prompt: 'What is three plus one?' };

function submission(target: object, answer: object) {
  return {
    method: 'tools/call',
    params: { name: 'submit_answer', arguments: { target, ...answer } },
  };
}

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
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
    expect(
      await second.evaluate((node) => {
        const mark = getComputedStyle(node, '::before');
        return [mark.content, mark.display, mark.visibility, mark.opacity];
      }),
    ).toEqual(['"✓"', 'inline-block', 'visible', '1']);
    await button('Submit answer').click();
    await expect(frame.getByRole('heading', { name: 'Correct', exact: true })).toBeVisible();
    expect(await calls()).toEqual([submission(review.target, { answer: 'opt-37' })]);
  });
}

test('Review logs a lapse and reveals the answer and full solution immediately', async ({
  page,
}) => {
  const { frame, button, calls } = await mount(page, 'review', review, {
    replies: [{ result: result({ ...grade, outcome: 'incorrect' }) }],
  });
  await expect(frame.getByRole('heading')).toHaveText(question.prompt);
  await expect(frame.getByText(solution)).toHaveCount(0);
  await button("I don't remember").click();
  await expect(frame.getByRole('heading')).toHaveText('Incorrect');
  await expect(frame.getByText('Correct answer')).toBeVisible();
  await expect(frame.getByText('Five', { exact: true })).toBeVisible();
  await expect(frame.getByText(solution)).toBeVisible();
  expect(await calls()).toEqual([submission(review.target, { dontRemember: true })]);
});

test('Review retires an already answered card without resubmitting', async ({ page }) => {
  const error = { staleTarget: true, error: 'Expired attempt' };
  const { frame, button, status, calls } = await mount(page, 'review', review, {
    replies: [
      { result: { isError: true, content: [{ type: 'text', text: JSON.stringify(error) }] } },
    ],
  });
  await frame.getByRole('button', { name: /Four/ }).click();
  await button('Submit answer').click();
  await expect(status).toHaveText(
    'This question was already answered or is no longer current. Continue in chat for the current question.',
  );
  await expect(frame.getByRole('button')).toHaveText('Continue in chat');
  await button('Continue in chat').click();
  await expect(status).toHaveText('Continue in chat');
  expect(await calls()).toEqual([
    submission(review.target, { answer: 'opt-91' }),
    chat('Continue with my reviews.'),
  ]);
});

function chat(text: string) {
  return { method: 'ui/message', params: { role: 'user', content: [{ type: 'text', text }] } };
}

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
      await button('Submit answer').click();
      await expect(status).toContainText('Your answer was sent to chat for confirmation.');
      await expect(status).toContainText(
        tools ? message : 'This host does not support direct answer submission.',
      );
      await expect(status).not.toContainText(/[:—]/);
      await expect(button('Submit answer')).toHaveCount(0);
      expect(await calls()).toEqual([
        ...(tools ? [submission(turn.target, { answer: 'opt-37' })] : []),
        chat(
          `Check whether my answer was saved. Submit only for the same current question and attempt (${key}). My answer is\nopt-37`,
        ),
      ]);
    });
  }
}

test('Review renders the grade receipt and next card from a top-level submit_answer notification', async ({
  page,
}) => {
  const { frame, button, notify, calls } = await mount(page, 'review', review, {
    replies: [{ result: result({ outcome: 'correct', correctAnswer: 'Four' }) }],
  });
  await expect(frame.getByRole('heading')).toHaveText(question.prompt);
  const target = { ...review.target, exerciseId: nextQuestion.id, expectedAttempt: 1 };
  await notify({ ...review, ...grade, question: nextQuestion, target });
  await expect(frame.getByText('Answer saved')).toBeVisible();
  await expect(frame.getByRole('heading')).toHaveText(['Correct', nextQuestion.prompt]);
  await expect(frame.getByText(solution)).toBeVisible();
  await frame.getByRole('button', { name: /Four/ }).click();
  await button('Submit answer').click();
  await expect(frame.getByRole('heading')).toHaveText('Correct');
  expect(await calls()).toEqual([submission(target, { answer: 'opt-91' })]);
});

test('Review keeps the newer card when a pending submission replies late', async ({ page }) => {
  const { frame, button, notify, calls, release, status } = await mount(page, 'review', review, {
    replies: [{ hold: true, result: result(grade) }],
  });
  await frame.getByRole('button', { name: /Five/ }).click();
  await button('Submit answer').click();
  await expect.poll(calls).toEqual([submission(review.target, { answer: 'opt-37' })]);
  await expect(button('Submit answer')).toBeDisabled();

  const target = { ...review.target, exerciseId: nextQuestion.id, expectedAttempt: 1 };
  await notify({ ...review, question: nextQuestion, target });
  await expect(frame.getByRole('heading')).toHaveText(nextQuestion.prompt);
  const choice = frame.getByRole('button', { name: /Four/ });
  await choice.click();
  await release();

  await expect(frame.getByRole('heading')).toHaveText(nextQuestion.prompt);
  await expect(choice).toHaveAttribute('aria-pressed', 'true');
  await expect(button('Submit answer')).toBeEnabled();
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
  expect(await calls()).toEqual([chat('Continue with my current study activity in chat.')]);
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
  await button('Submit answer').click();
  await expect(frame.getByRole('heading')).toHaveText(nextQuestion.prompt);
  await frame.getByRole('button', { name: /Four/ }).click();
  await button('Submit and finish').click();
  await expect(frame.getByRole('heading')).toHaveText('Quiz passed');
  await expect(frame.getByText('100% · 2 of 2 correct')).toBeVisible();
  expect(await calls()).toEqual([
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
  await expect(frame.getByRole('heading')).toHaveText('Study progress');
  await expect(frame.locator('dl dd')).toHaveText(['3 / 8', '7']);
  const bar = frame.getByRole('progressbar', { name: 'Arithmetic' });
  await expect(bar).toHaveAttribute('value', '3');
  await expect(bar).toHaveAttribute('max', '8');
  await expect(frame.getByText('2 retained')).toBeVisible();
  await button('Continue studying').click();
  await expect(status).toHaveText('Continue in chat');
  expect(await calls()).toEqual([
    chat(
      'Continue my studies using the recommended next step and any returned arguments from this study result.',
    ),
  ]);
});
