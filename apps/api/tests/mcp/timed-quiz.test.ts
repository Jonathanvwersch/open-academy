import { answerFor } from '@open-academy/engine/internal/simulator/support';
import { eq } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { lessonRuns, quizRuns, xpEvents } from '../../src/db/schema.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const content = loadContent('content');
let clock = new Date('2026-01-08T12:00:00Z');
const server = async () =>
  createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    authClock: () => clock,
    tutorProvider: null,
  });

afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

test('timed study offers wait for readiness and keep the same deadline across clients', async () => {
  clock = new Date('2026-01-08T12:00:00Z');
  const app = await server();
  const learner = await connect(app);
  const x = await learner.open();
  try {
    expect((await data(x, 'set_quiz_time', { multiplier: 2 })).quizTimeMultiplier).toBe(2);
    await db.insert(lessonRuns).values(
      (await content).lessons.map((row) => ({
        userId: learner.userId,
        conceptId: row.concept,
        status: 'completed' as const,
        completedAt: clock,
      })),
    );
    await db.insert(xpEvents).values({
      userId: learner.userId,
      amount: 150,
      kind: 'knowledge_point',
      sourceKey: 'connector-quiz-test',
      earnedAt: clock,
      localDate: '2026-01-08',
    });
    const offer = await data(x, 'get_next_activity', { lessonMode: 'check' });
    expect(offer.stage).toBe('timed_quiz_offer');
    expect(offer.tutoring.mode).toBe('timed_quiz');
    const ref = { kind: 'timed', sessionId: offer.sessionId, activityId: offer.activityId };
    expect((await call(x, 'start_quiz', { quiz: ref })).isError).toBe(true);
    const runs = await db.select().from(quizRuns).where(eq(quizRuns.userId, learner.userId));
    expect(runs).toHaveLength(0);
    clock = new Date(+clock + 35_000);
    const quiz = await data(x, 'start_quiz', { quiz: { ...ref, confirmed: true } });
    expect(
      await data(x, 'start_timed_quiz', {
        sessionId: offer.sessionId,
        activityId: offer.activityId,
        confirmed: true,
      }),
    ).toMatchObject({ id: quiz.id, deadline: quiz.deadline });
    expect(Date.parse(quiz.startedAt)).toBe(+clock);
    const settings = await data(x, 'update_study_settings', { quizTimeMultiplier: 3 });
    expect(settings.quizTimeMultiplier).toBe(3);
    clock = new Date(+clock + 1000);
    const afterAnswer = await data(x, 'submit_answer', {
      target: quiz.target,
      answer: answerFor(await content, quiz.question.exercise.id),
    });
    for (const turn of [quiz, afterAnswer]) {
      expect(turn.question.exercise.prompt).toBeTruthy();
      expect(turn.tutoring.guidance).toContain('timer card is a placeholder');
      expect(turn.tutoring.guidance).toContain(
        'full current question in chat with all A/B/C/D choices',
      );
      expect(turn.tutoring.guidance).not.toContain('at most one short sentence');
    }
    expect(afterAnswer.question.position).toBeGreaterThan(quiz.question.position);
    const reviewRef = { quiz: { kind: 'timed', quizId: quiz.id } };
    expect((await call(x, 'finish_quiz', reviewRef)).isError).toBe(true);
    expect(await data(x, 'timed_quiz_status', { quizId: quiz.id })).toMatchObject({
      deadline: quiz.deadline,
      unanswered: quiz.totalItems - 1,
    });
    expect((await call(x, 'review_quiz', reviewRef)).isError).toBe(true);
    const reconnect = await learner.open({ pin: '2026-07-28' });
    try {
      const resumed = await data(reconnect, 'get_next_activity', { lessonMode: 'check' });
      expect(resumed.quiz.tutoring.guidance).toBe(quiz.tutoring.guidance);
      expect(resumed.quiz.deadline).toBe(quiz.deadline);
      expect(resumed.quiz.target).toEqual(afterAnswer.target);
      let last = afterAnswer;
      while (last.question.number < last.totalItems) {
        last = await data(reconnect, 'submit_answer', {
          target: last.target,
          answer: answerFor(await content, last.question.exercise.id),
        });
      }
      clock = new Date(quiz.deadline);
      expect(await data(reconnect, 'get_quiz_status', reviewRef)).toMatchObject({
        expired: true,
        unanswered: 1,
        remainingSeconds: 0,
        arguments: reviewRef,
      });
      const late = await call(reconnect, 'submit_answer', {
        target: last.target,
        answer: 'a',
      });
      expect(late.isError).toBe(true);
      const browser = await app.request(`/api/quizzes/${quiz.id}/finalize`, {
        method: 'POST',
        headers: { cookie: learner.browser, 'X-Now': clock.toISOString() },
      });
      expect(browser.status).toBe(200);
      const final = await data(reconnect, 'start_quiz', { quiz: { ...ref, confirmed: true } });
      expect(final).toMatchObject({ id: quiz.id, reviewTool: 'review_quiz' });
      expect(await data(reconnect, 'finish_quiz', reviewRef)).toMatchObject({ id: quiz.id });
      const feedback = await data(reconnect, 'review_quiz', { quiz: { kind: 'timed' } });
      expect(await data(reconnect, 'finish_timed_quiz', { quizId: quiz.id })).toMatchObject({
        id: quiz.id,
      });
      expect(await data(reconnect, 'review_timed_quiz', { quizId: quiz.id })).toEqual(feedback);
      expect(feedback.quizId).toBe(quiz.id);
      expect(feedback.unanswered).toBe(1);
      expect(feedback.questions[0].question).toEqual(
        expect.objectContaining(quiz.question.exercise),
      );
      const followup = await data(reconnect, 'start_quiz_followups', { quizId: quiz.id });
      for (let turn = 0; turn < 50; turn++) {
        const review = await data(reconnect, 'get_next_activity', { lessonMode: 'check' });
        if (review.sessionId !== followup.sessionId || review.stage === 'session_complete') break;
        expect(review.target.mode).toBe('review');
        const raw = answerFor(await content, review.question.id);
        const answer =
          review.question.type === 'explain'
            ? {
                text: 'My explanation',
                metCriteria: review.question.rubric.map((c: { id: string }) => c.id),
              }
            : raw;
        await data(reconnect, 'submit_answer', { target: review.target, answer });
      }
      const reassessed = await data(reconnect, 'get_quiz_status', reviewRef);
      expect(reassessed.result.retake.eligible).toBe(true);
      expect(
        (await call(reconnect, 'start_quiz', { quiz: { kind: 'retake', quizId: quiz.id } }))
          .isError,
      ).toBe(true);
      expect(
        (
          await data(reconnect, 'start_quiz', {
            quiz: { kind: 'retake', quizId: quiz.id, confirmed: true },
          })
        ).retake,
      ).toBe(true);
      expect(
        await data(reconnect, 'retake_timed_quiz', { quizId: quiz.id, confirmed: true }),
      ).toMatchObject({ retake: true });
    } finally {
      await reconnect.close();
    }
  } finally {
    await x.close();
  }
}, 90_000);
