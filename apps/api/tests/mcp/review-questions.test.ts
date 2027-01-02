import { randomUUID } from 'node:crypto';
import { newReviewCard } from '@open-academy/engine/internal/memory/fsrs';
import * as rows from '@open-academy/engine/internal/store/learner-store.contract';
import { eq } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import {
  attempts,
  reviewCards,
  reviewLogs,
  sessionActivities,
  studySessions,
} from '../../src/db/schema.js';
import { classify, gradedReview } from '../../src/features/mcp-apps/widgets/review-data.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const cardReply =
  'When an interactive card is shown, never repeat the question prompt, choices, feedback, or progress in chat.';
const choiceIds = ['sl-check-target', 'sl-classify-vs-regress'];
const db = createDb(env.TEST_DATABASE_URL);
const content = loadContent('tests/fixtures/content');
afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

async function startReview(
  exerciseIds: string[],
  multistepId?: string,
  kind: 'practice' | 'review' = 'review',
) {
  const demo = { ttlHours: 24 };
  const app = createApp({ db, content: await content, demo, tutorProvider: null });
  const learner = await connect(app);
  const [{ id: sessionId }] = await db
    .insert(studySessions)
    .values({ ...rows.sessionRow(new Date()), userId: learner.userId })
    .returning();
  const [{ id: activityId }] = await db
    .insert(sessionActivities)
    .values({
      ...rows.activityRow(0, {
        kind: multistepId ? 'multistep' : kind,
        reason: multistepId ? { multistepId } : {},
        conceptId: null,
        status: 'in_progress',
        exerciseIds,
      }),
      sessionId,
    })
    .returning();
  return {
    app,
    userId: learner.userId,
    browser: learner.browser,
    client: await learner.open(),
    sessionId,
    activityId,
    attemptsForActivity: () =>
      db.select().from(attempts).where(eq(attempts.activityId, activityId)),
  };
}

test('mixed review returns one public question ahead and refills it with each submitted answer', async () => {
  const ids = ['sl-check-target', 'vectors-fixture-1-basics', 'sl-classify-vs-regress'];
  const { client, sessionId, activityId, attemptsForActivity } = await startReview(ids);
  try {
    const first = await data(client, 'get_next_activity', { sessionId });
    const status = () => data(client, 'get_review_status', { sessionId, activityId });
    expect(classify((await status()).reviewStatus).type).toBe('review');
    expect(first).toMatchObject({
      stage: 'question',
      title: 'Supervised learning',
      question: { id: 'sl-check-target' },
      upNext: {
        title: 'Vectors',
        canPresentWhileSaving: true,
        question: { id: 'vectors-fixture-1-basics', prompt: expect.any(String) },
        target: { exerciseId: 'vectors-fixture-1-basics', expectedAttempt: 1 },
      },
    });
    expect(JSON.stringify(first.upNext)).not.toMatch(/"(correct|feedback|solution|answer)":/);
    expect(JSON.stringify(first)).not.toContain('sl-classify-vs-regress');
    const early = await call(client, 'submit_answer', { target: first.upNext.target, answer: 'a' });
    expect(early.isError).toBe(true);
    expect(await attemptsForActivity()).toHaveLength(0);
    const second = await data(client, 'submit_answer', { target: first.target, answer: 'a' });
    expect((await status()).reviewStatus.target).toEqual(second.target);
    expect(gradedReview(second)?.nextReview?.target).toEqual(second.target);
    expect(second).toMatchObject({
      saved: true,
      answeredTarget: first.target,
      reviewTitle: 'Supervised learning',
      title: 'Vectors',
      status: 'graded',
      attemptId: expect.any(String),
      question: first.upNext.question,
      target: first.upNext.target,
      upNext: { title: 'Supervised learning', question: { id: 'sl-classify-vs-regress' } },
    });
    const third = await data(client, 'submit_answer', { target: second.target, answer: 'a' });
    expect(third).toMatchObject({
      reviewTitle: 'Vectors',
      title: 'Supervised learning',
      question: second.upNext.question,
      target: second.upNext.target,
      upNext: null,
    });
    const final = await data(client, 'submit_answer', { target: third.target, answer: ['a', 'c'] });
    expect(final).toMatchObject({ title: first.title, reviewTitle: first.title });
    expect(final).toMatchObject({ status: 'graded', activityCompleted: true });
    expect(await status()).toEqual({ reviewStatus: 'complete' });
    expect(final.question).toBeUndefined();
    expect(await attemptsForActivity()).toHaveLength(3);
  } finally {
    await client.close();
  }
});

test('quiz follow-up buffers across separate review activities and confirms the next target on save', async () => {
  const { client, sessionId } = await startReview(['sl-check-target']);
  try {
    await db
      .update(studySessions)
      .set({ plan: { quizFollowUp: randomUUID() } })
      .where(eq(studySessions.id, sessionId));
    const [nextActivity] = await db
      .insert(sessionActivities)
      .values({
        ...rows.activityRow(1, {
          kind: 'review',
          conceptId: null,
          status: 'planned',
          exerciseIds: ['vectors-fixture-1-basics'],
        }),
        sessionId,
      })
      .returning();

    const first = await data(client, 'get_next_activity', { sessionId });
    expect(first.upNext).toMatchObject({
      canPresentWhileSaving: true,
      question: { id: 'vectors-fixture-1-basics' },
      target: { activityId: nextActivity.id, expectedAttempt: 1 },
    });
    const early = await call(client, 'submit_answer', { target: first.upNext.target, answer: 'a' });
    expect(early.isError).toBe(true);

    const second = await data(client, 'submit_answer', { target: first.target, answer: 'a' });
    expect(second).toMatchObject({
      saved: true,
      activityCompleted: true,
      question: first.upNext.question,
      target: first.upNext.target,
      upNext: null,
    });
  } finally {
    await client.close();
  }
});

test('a self-check and partial explanation keep the same question active until the learner finishes it', async () => {
  const ids = ['sl-explain-setup', 'sl-check-target'];
  const { client, sessionId, attemptsForActivity } = await startReview(ids);
  try {
    const first = await data(client, 'get_next_activity', { sessionId });
    expect(first.upNext.canPresentWhileSaving).toBe(false);
    expect(first.upNext.canPresentWithFullSelfCheck).toBe(true);
    expect(first.tutoring.guidance).toContain(cardReply);
    expect(first.tutoring.guidance).toContain('On the first submit_answer call');
    expect(first.question.rubric[0]).toMatchObject({ id: 'r1', criterion: expect.any(String) });
    expect(JSON.stringify(first.question)).not.toMatch(/"(exemplar|solution|answer)":/);
    const text = 'Delivery distance is the input and delivery time is the target.';
    const { target } = first;
    const selfCheck = await data(client, 'submit_answer', { target, answer: { text } });
    expect(selfCheck.rubric[0]).toMatchObject({ id: 'r1', criterion: expect.any(String) });
    expect(selfCheck.status).toBe('self_check_required');
    expect(selfCheck.feedback).toContain('Grade the learner’s original text yourself');
    expect(selfCheck.feedback).toContain('Immediately call submit_answer again');
    expect(selfCheck.feedback).toContain('answer.metCriteria or [] if none match');
    expect(selfCheck.feedback).toContain('Do not ask the learner to check off rubric items');
    expect(selfCheck.feedback).not.toMatch(/[:—]/);
    expect(selfCheck.question).toBeUndefined();
    expect(await attemptsForActivity()).toHaveLength(0);
    const retry = await data(client, 'submit_answer', {
      target: first.target,
      answer: { text, metCriteria: ['r1'] },
    });
    expect(retry.tutoring.guidance).toContain(cardReply);
    expect(retry).toMatchObject({
      followUp: true,
      retryAllowed: true,
      question: first.question,
      target: { ...first.target, expectedAttempt: 2 },
    });
    const saved = await data(client, 'submit_answer', {
      target: retry.target,
      answer: {
        text: `${text} Fit a line using past deliveries and minimize squared timing errors.`,
        metCriteria: ['r1', 'r2', 'r3'],
      },
    });
    expect(saved).toMatchObject({ question: first.upNext.question, target: first.upNext.target });
    expect(await attemptsForActivity()).toHaveLength(2);
  } finally {
    await client.close();
  }
});

test('a fully self-checked review answer advances directly to the buffered question', async () => {
  const ids = ['sl-explain-setup', 'sl-check-target'];
  const { client, sessionId, attemptsForActivity } = await startReview(ids);
  try {
    const first = await data(client, 'get_next_activity', { sessionId });
    expect(first.upNext.canPresentWithFullSelfCheck).toBe(true);
    const saved = await data(client, 'submit_answer', {
      target: first.target,
      answer: {
        text: 'Predict delivery time from distance, fitting a line to past deliveries with squared error.',
        metCriteria: ['r1', 'r2', 'r3'],
      },
    });
    expect(saved).toMatchObject({
      saved: true,
      retryAllowed: false,
      target: first.upNext.target,
      question: first.upNext.question,
    });
    expect(await attemptsForActivity()).toHaveLength(1);
  } finally {
    await client.close();
  }
});

test('a chat with a stale question can resume after a browser answer without recording it twice', async () => {
  const { app, browser, client, sessionId, attemptsForActivity } = await startReview(choiceIds);
  try {
    const first = await data(client, 'get_next_activity', { sessionId });
    const web = await app.request('/api/attempts', {
      method: 'POST',
      headers: { cookie: browser, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        activityId: first.activityId,
        exerciseId: first.question.id,
        mode: 'review',
        answer: 'a',
      }),
    });
    expect(web.status).toBe(200);
    const stale = await call(client, 'submit_answer', { target: first.target, answer: 'b' });
    expect(stale.isError).toBe(true);
    expect(JSON.stringify(stale.content)).toContain('get_next_activity');
    expect(stale.content[0]).toMatchObject({ text: expect.stringContaining('"staleTarget":true') });
    const resumed = await data(client, 'get_next_activity', { sessionId });
    expect(resumed).toMatchObject({ target: first.upNext.target, question: first.upNext.question });
    expect(await attemptsForActivity()).toHaveLength(1);
    const { sessionId: _, ...legacyTarget } = resumed.target;
    const final = await data(client, 'submit_answer', { target: legacyTarget, answer: ['a', 'c'] });
    expect(final).toMatchObject({ status: 'graded', activityCompleted: true });
  } finally {
    await client.close();
  }
});

test('dependent multistep questions stay buffered until grading returns their own part context', async () => {
  const { client, sessionId } = await startReview(
    [
      'fixture-multistep-derivative',
      'fixture-multistep-gradient',
      'fixture-multistep-gradient-step',
    ],
    'fixture-gradient-path',
  );
  try {
    const first = await data(client, 'get_next_activity', { sessionId });
    expect(first).toMatchObject({
      context: { partNumber: 1, conceptId: 'derivatives' },
      upNext: {
        canPresentWhileSaving: false,
        question: { id: 'fixture-multistep-gradient' },
      },
    });
    const second = await data(client, 'submit_answer', { target: first.target, answer: 4 });
    expect(second).toMatchObject({
      question: first.upNext.question,
      target: first.upNext.target,
      context: { partNumber: 2, conceptId: 'gradients' },
      upNext: { canPresentWhileSaving: false, question: { id: 'fixture-multistep-gradient-step' } },
    });
  } finally {
    await client.close();
  }
});

test('a review target belongs to its session and concurrent browser and chat answers save once', async () => {
  const { app, browser, client, sessionId, attemptsForActivity } = await startReview(choiceIds);
  try {
    const first = await data(client, 'get_next_activity', { sessionId });
    const mismatched = await call(client, 'submit_answer', {
      target: { ...first.target, sessionId: randomUUID() },
      answer: 'a',
    });
    expect(mismatched.isError).toBe(true);
    expect(await attemptsForActivity()).toHaveLength(0);

    const [web, chat] = await Promise.all([
      app.request('/api/attempts', {
        method: 'POST',
        headers: { cookie: browser, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          activityId: first.activityId,
          exerciseId: first.question.id,
          mode: 'review',
          answer: 'b',
        }),
      }),
      call(client, 'submit_answer', { target: first.target, answer: 'a' }),
    ]);
    if (web.status === 200) {
      expect(chat.isError).toBe(true);
      expect(JSON.stringify(chat.content)).toContain('get_next_activity');
    } else {
      expect(web.status).toBe(409);
      expect(chat.isError).not.toBe(true);
    }
    expect(await attemptsForActivity()).toMatchObject([{ answer: web.status === 200 ? 'b' : 'a' }]);
    const resumed = await data(client, 'get_next_activity', { sessionId });
    expect(resumed).toMatchObject({ target: first.upNext.target, question: first.upNext.question });
  } finally {
    await client.close();
  }
});

test('a legacy submission for another card cannot bypass a pending retry', async () => {
  const { client, sessionId, attemptsForActivity } = await startReview([
    'sl-explain-setup',
    'sl-check-target',
    'sl-classify-vs-regress',
  ]);
  try {
    const first = await data(client, 'get_next_activity', { sessionId });
    const pendingRetry = await data(client, 'submit_answer', {
      target: first.target,
      answer: { text: 'Distance is an input.', metCriteria: ['r1'] },
    });
    expect(pendingRetry.target).toEqual({ ...first.target, expectedAttempt: 2 });
    const { sessionId: _, ...legacyTarget } = first.upNext.target;
    const stale = await call(client, 'submit_answer', { target: legacyTarget, answer: 'a' });
    expect(stale.isError).toBe(true);
    expect(JSON.stringify(stale.content)).toContain('staleTarget');
    const resumed = await data(client, 'get_next_activity', { sessionId });
    expect(resumed.target).toEqual(pendingRetry.target);
    expect(resumed.upNext.target).toEqual(first.upNext.target);
    const saved = await data(client, 'submit_answer', {
      target: resumed.target,
      answer: {
        text: 'Fit delivery time to distance using squared error.',
        metCriteria: ['r1', 'r2', 'r3'],
      },
    });
    expect(saved).toMatchObject({ saved: true, attemptNo: 2, target: resumed.upNext.target });
    expect(await attemptsForActivity()).toHaveLength(2);
  } finally {
    await client.close();
  }
});

test.each(['a', 'b'])(
  'practice reveals the solution only after the final answer %s',
  async (answer) => {
    const id = 'sl-check-target';
    const solution = (await content).exercisesById.get(id)?.solution;
    if (!solution) throw new Error('Missing practice solution');
    const { client, sessionId, attemptsForActivity } = await startReview(
      [id],
      undefined,
      'practice',
    );
    try {
      const first = await data(client, 'get_next_activity', { sessionId });
      const result = await call(client, 'submit_answer', { target: first.target, answer: 'b' });
      const retry = JSON.parse((result.content as { text: string }[])[0].text);
      expect(retry).toMatchObject({
        correct: 0,
        retryAllowed: true,
        target: { expectedAttempt: 2 },
      });
      expect(JSON.stringify(result)).not.toContain('That is an input feature.');
      expect(JSON.stringify(result)).not.toContain(solution);
      expect(retry.answerOptions).toEqual({ selected: ['b'] });
      expect((await attemptsForActivity())[0].feedback).toMatchObject({ message: retry.feedback });
      const final = await data(client, 'submit_answer', { target: retry.target, answer });
      expect(final).toMatchObject({
        correct: answer === 'a' ? 1 : 0,
        retryAllowed: false,
        solution,
      });
      if (answer === 'b') expect(final.feedback).toBe('That is an input feature.');
    } finally {
      await client.close();
    }
  },
);

test('a forgotten review answer is final and forces Again even with two correct answers', async () => {
  const { client, userId, sessionId, app, browser, attemptsForActivity } = await startReview([
    'sl-check-target',
    'dx-ml-1',
    'sl-classify-vs-regress',
  ]);
  const stranger = await (await connect(app)).open();
  try {
    const [card] = await db
      .insert(reviewCards)
      .values({
        userId,
        conceptId: 'supervised-learning',
        dimension: 'conceptual',
        fsrs: newReviewCard(new Date()),
        dueAt: new Date(),
      })
      .returning();
    const schema = (await client.listTools()).tools.find(
      (tool) => tool.name === 'submit_answer',
    )?.inputSchema;
    expect(schema?.required).not.toContain('answer');
    expect(schema?.properties?.dontRemember).toMatchObject({ type: 'boolean' });
    const { target, upNext } = await data(client, 'get_next_activity', { sessionId });
    const lapse = { target, dontRemember: true };
    expect((await call(stranger, 'submit_answer', lapse)).isError).toBe(true);
    for (const input of [
      { target },
      { ...lapse, answer: 'a' },
      { ...lapse, target: { ...target, mode: 'practice' } },
      { ...lapse, target: upNext.target },
    ])
      expect((await call(client, 'submit_answer', input)).isError).toBe(true);
    expect(await attemptsForActivity()).toHaveLength(0);
    const saved = await data(client, 'submit_answer', lapse);
    expect(saved).toMatchObject({
      correct: 0,
      credit: 0,
      outcome: 'incorrect',
      retryAllowed: false,
      correctAnswer: "Tomorrow's demand in MW",
      solution: (await content).exercisesById.get('sl-check-target')?.solution,
      answerOptions: { selected: [], correct: ['a'] },
      target: upNext.target,
    });
    expect(gradedReview(saved)?.correctAnswer).toBe(saved.correctAnswer);
    const reload = await app.request(`/api/sessions/${sessionId}`, {
      headers: { cookie: browser },
    });
    expect((await reload.json()).activities[0].lastAttempt).toMatchObject({
      correctAnswer: saved.correctAnswer,
      solution: saved.solution,
      retryAllowed: false,
    });
    expect((await call(client, 'submit_answer', lapse)).isError).toBe(true);
    expect(await attemptsForActivity()).toMatchObject([
      { correct: 0, credit: 0, answer: { dontRemember: true } },
    ]);
    const second = await data(client, 'submit_answer', { target: saved.target, answer: 'a' });
    const third = await data(client, 'submit_answer', {
      target: second.target,
      answer: ['a', 'c'],
    });
    expect([second.correct, third.correct]).toEqual([1, 1]);
    expect(await db.select().from(reviewLogs).where(eq(reviewLogs.cardId, card.id))).toMatchObject([
      { rating: '1' },
    ]);
  } finally {
    await client.close();
    await stranger.close();
  }
});

test('forgotten written recall bypasses the self-check and reveals the exemplar', async () => {
  const { client, sessionId } = await startReview(['sl-explain-setup', 'sl-check-target']);
  try {
    const { target, upNext } = await data(client, 'get_next_activity', { sessionId });
    const saved = await data(client, 'submit_answer', { target, dontRemember: true });
    expect(saved).toMatchObject({
      status: 'graded',
      correct: 0,
      credit: 0,
      retryAllowed: false,
      exemplar: expect.stringContaining('Predict delivery time'),
      target: upNext.target,
    });
    expect(saved.followUp).not.toBe(true);
  } finally {
    await client.close();
  }
});
