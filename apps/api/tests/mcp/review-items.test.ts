import { eq } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { reviewItems } from '../../src/db/review-item-schema.js';
import { reviewCards, reviewLogs } from '../../src/db/schema.js';
import { classify, gradedReview } from '../../src/features/mcp-apps/widgets/review-data.js';
import { isReviewItem } from '../../src/features/public-lessons/review-items.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const content = loadContent('tests/fixtures/content');
const server = async (authClock?: () => Date) =>
  createApp({ db, content: await content, demo: { ttlHours: 24 }, tutorProvider: null, authClock });
const phrase = {
  prompt: 'How do you say good morning in Portuguese?',
  answer: 'Bom dia',
  explanation: 'Use this in the morning.',
};
afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

test('standalone recall is due at local midnight and only its owner can review it once', async () => {
  let now = new Date('2026-06-01T22:40:00Z');
  const app = await server(() => now);
  const owner = await connect(app);
  const client = await owner.open();
  const other = await (await connect(app)).open();
  try {
    expect(JSON.stringify(await call(client, 'get_started'))).toContain('save_review_items');
    const saved = await data(client, 'save_review_items', { items: [phrase] });
    expect(saved).toEqual({ saved: 1, dueAt: '2026-06-01T23:00:00.000Z' });
    const reviews = () => data(client, 'get_study_progress', { view: 'reviews' });
    const before = await reviews();
    expect(before.dueNow).toBe(0);
    expect(before.upcoming[0]).toEqual({ date: '2026-06-02', count: 1 });
    const args = { reviewNow: true, reviewTopicId: before.topics[0].conceptId };
    expect((await call(client, 'get_next_activity', args)).isError).toBe(true);
    now = new Date(saved.dueAt);
    const due = await reviews();
    expect(due.nextStep).not.toContain(phrase.prompt);
    expect(due).toMatchObject({ dueNow: 1, next: 'get_next_activity', arguments: args });
    expect(await data(client, 'get_study_progress', { view: 'plan' })).toMatchObject({
      dueReviews: 1,
    });
    const turn = await data(client, due.next, due.arguments);
    expect(classify(turn).type).toBe('review');
    expect(turn.question.prompt).toBe(phrase.prompt);
    const { sessionId, activityId, target } = turn;
    const status = () => data(client, 'get_review_status', { sessionId, activityId });
    expect((await status()).reviewStatus.target).toEqual(target);
    for (const result of [due, turn, await status()]) {
      expect(JSON.stringify(result)).not.toContain(phrase.answer);
      expect(JSON.stringify(result)).not.toContain(phrase.explanation);
    }
    expect((await data(other, 'get_study_progress', { view: 'reviews' })).topics).toEqual([]);
    expect((await call(other, 'get_next_activity', args)).isError).toBe(true);
    expect((await call(other, 'submit_answer', { target, answer: phrase.answer })).isError).toBe(
      true,
    );
    expect(
      JSON.stringify(await call(other, 'get_review_status', { sessionId, activityId })),
    ).not.toContain(phrase.prompt);
    const submit = () => call(client, 'submit_answer', { target, answer: ' bom   DIA ' });
    const results = await Promise.all([submit(), submit()]);
    expect(results.filter((result) => result.isError)).toHaveLength(1);
    const grade = (
      results.find((result) => !result.isError)?.structuredContent as { data: unknown }
    )?.data;
    expect(gradedReview(grade)).toMatchObject({ outcome: 'correct', saved: true });
    expect(await status()).toEqual({ reviewStatus: 'complete' });
    expect((await reviews()).dueNow).toBe(0);
    expect(
      await db.select().from(reviewLogs).where(eq(reviewLogs.cardId, activityId)),
    ).toHaveLength(1);
    // Bring the next repetition into this access token's lifetime.
    await db.update(reviewCards).set({ dueAt: now }).where(eq(reviewCards.id, activityId));
    const repeated = await data(client, 'get_next_activity', args);
    expect(await status()).toEqual({ reviewStatus: 'complete' });
    expect(repeated.sessionId).not.toBe(sessionId);
    expect(repeated.target.expectedAttempt).toBe(2);
    expect((await submit()).isError).toBe(true);
    expect(
      await data(client, 'submit_answer', { target: repeated.target, answer: phrase.answer }),
    ).toMatchObject({ attemptNo: 2, correct: 1 });
  } finally {
    await client.close();
    await other.close();
  }
});

test('batch validation and skill links are scoped to the learner', async () => {
  const app = await server();
  const owner = await connect(app);
  const client = await owner.open();
  const other = await (await connect(app)).open();
  try {
    for (const items of [
      [],
      Array(11).fill(phrase),
      [phrase, { ...phrase, answer: ' ' }],
      [{ ...phrase, prompt: 'x'.repeat(1001) }],
    ]) {
      expect((await call(client, 'save_review_items', { items })).isError).toBe(true);
    }
    const topic = 'Portuguese';
    const { diagnosticId } = await data(client, 'save_skill_diagnostic', {
      topic,
      skills: ['greet', 'ask', 'reply', 'thank'].map((id) => ({ id, label: id })),
      probes: [{ skillIds: ['greet'], demonstrates: 1, result: 'unknown', help: 'none' }],
    });
    const linked = { ...phrase, topic, diagnosticId, skillId: 'greet' };
    const missingMap = await call(client, 'save_review_items', {
      items: [phrase, { ...phrase, topic, skillId: 'greet' }],
    });
    expect(missingMap.isError).toBe(true);
    expect(JSON.stringify(missingMap.content)).toContain('diagnosticId');
    expect(missingMap.content[0]).toMatchObject({
      text: expect.stringMatching(/skillId.*diagnosticId.*save_review_items \{items\}/),
    });
    const unknown = await call(other, 'save_review_items', { items: [linked] });
    expect(unknown.isError).toBe(true);
    expect(JSON.stringify(unknown.content)).toContain('Check items.0.diagnosticId.');
    const invalid = await call(client, 'save_review_items', {
      items: [
        { ...linked, diagnosticId: crypto.randomUUID() },
        { ...linked, skillId: 'missing' },
      ],
    });
    expect(invalid.isError).toBe(true);
    expect(JSON.parse((invalid.content[0] as { text: string }).text).error).toMatch(
      /Check items.0.diagnosticId.*Check items.1.skillId.*save_review_items \{items\}/,
    );
    expect(
      await data(client, 'save_review_items', { items: [linked, ...Array(9).fill(phrase)] }),
    ).toMatchObject({ saved: 10 });
    const rows = await db
      .select({ item: reviewItems })
      .from(reviewItems)
      .innerJoin(reviewCards, eq(reviewCards.id, reviewItems.cardId))
      .where(eq(reviewCards.userId, owner.userId));
    expect(rows).toHaveLength(10);
    expect(rows.find((row) => row.item.diagnosticId)?.item).toMatchObject(linked);
  } finally {
    await client.close();
    await other.close();
  }
});

test('a forgotten item reveals the answer and serves the next card in the same widget', async () => {
  let now = new Date('2026-06-01T22:59:00Z');
  const client = await (await connect(await server(() => now))).open();
  try {
    await data(client, 'save_review_items', {
      items: [phrase, { prompt: 'One plus one', answer: '2' }],
    });
    now = new Date('2026-06-01T23:01:00Z');
    const first = await data(client, 'get_next_activity', { reviewNow: true });
    const grade = await data(client, 'submit_answer', { target: first.target, dontRemember: true });
    expect(grade.correctAnswer).toBe(first.question.prompt === phrase.prompt ? phrase.answer : '2');
    expect(gradedReview(grade)).toMatchObject({
      outcome: 'incorrect',
      dontRemember: true,
      nextReview: { sessionId: first.sessionId },
    });
    expect(grade.target.activityId).not.toBe(first.activityId);
    expect(
      await data(client, 'submit_answer', { target: grade.target, answer: 'wrong' }),
    ).toMatchObject({ correct: 0, saved: true });
    expect((await data(client, 'get_study_progress', { view: 'reviews' })).dueNow).toBe(0);
  } finally {
    await client.close();
  }
});

test('authored exercise IDs cannot be mistaken for saved items', () => {
  expect(isReviewItem('recall-11111111-1111-4111-8111-111111111111')).toBe(false);
  expect(isReviewItem('recall/11111111-1111-4111-8111-111111111111')).toBe(true);
});

test('retrying a batch is learner scoped and preserves the original schedule', async () => {
  let now = new Date('2026-06-01T22:59:00Z');
  const app = await server(() => now);
  const client = await (await connect(app)).open();
  const other = await (await connect(app)).open();
  try {
    const args = { creationId: crypto.randomUUID(), items: [phrase] };
    const save = () => data(client, 'save_review_items', args);
    const [original, duplicate] = await Promise.all([save(), save()]);
    expect(duplicate).toEqual(original);
    now = new Date('2026-06-01T23:01:00Z');
    expect(await save()).toEqual(original);
    const conflict = await call(client, 'save_review_items', {
      ...args,
      items: [{ ...phrase, answer: 'different' }],
    });
    expect(conflict.isError).toBe(true);
    const message = JSON.parse((conflict.content[0] as { text: string }).text).error;
    expect(message).toMatch(/Check creationId.*new creationId.*save_review_items \{items\}/);
    expect(message).not.toContain('Reuse creationId');
    expect((await data(client, 'get_study_progress', { view: 'reviews' })).topics).toHaveLength(1);
    expect((await data(other, 'save_review_items', args)).dueAt).not.toEqual(original.dueAt);
  } finally {
    await client.close();
    await other.close();
  }
});

test('a due batch takes precedence over a diagnostic and pauses between cards', async () => {
  let now = new Date('2026-06-01T22:59:00Z');
  const client = await (await connect(await server(() => now))).open();
  try {
    await data(client, 'save_skill_diagnostic', {
      topic: 'Portuguese',
      skills: ['greet', 'ask', 'reply', 'thank'].map((id) => ({ id, label: id })),
      probes: [{ skillIds: ['greet'], demonstrates: 1, result: 'unknown', help: 'none' }],
    });
    await data(client, 'save_review_items', {
      items: [phrase, { prompt: 'One plus one', answer: '2' }],
    });
    now = new Date('2026-06-01T23:01:00Z');
    const plan = await data(client, 'get_study_progress', { view: 'plan' });
    expect(plan).toMatchObject({
      dueReviews: 3, // Two recall cards and the diagnostic follow-up.
      next: 'get_next_activity',
      arguments: { reviewNow: true },
    });
    const { sessionId, activityId, target } = await data(client, plan.next, plan.arguments);
    await data(client, 'update_tutoring_memory', {
      change: { action: 'pause_reviews', until: 'tonight' },
    });
    expect(await data(client, 'get_next_activity', { sessionId })).toMatchObject({
      stage: 'reviews_paused',
    });
    expect(await data(client, 'get_review_status', { sessionId, activityId })).toEqual({
      reviewStatus: 'unavailable',
    });
    expect(
      (await data(client, 'get_next_activity', { sessionId, reviewNow: true })).target,
    ).toEqual(target);
    const grade = await data(client, 'submit_answer', { target, dontRemember: true });
    expect(grade.question).toBeUndefined();
    expect((await data(client, 'get_next_activity', { sessionId })).stage).toBe('reviews_paused');
    expect(
      (await data(client, 'get_next_activity', { sessionId, reviewNow: true })).activityId,
    ).not.toBe(activityId);
  } finally {
    await client.close();
  }
});

test('answering a card while opted out keeps it available after resume', async () => {
  let now = new Date('2026-06-01T22:40:00Z');
  const owner = await connect(await server(() => now));
  const client = await owner.open();
  try {
    const saved = await data(client, 'save_review_items', { items: [phrase] });
    now = new Date(saved.dueAt);
    const turn = await data(client, 'get_next_activity', { reviewNow: true });
    await data(client, 'update_study_settings', { reviewsEnabled: false });
    const grade = await data(client, 'submit_answer', {
      target: turn.target,
      answer: phrase.answer,
    });
    expect(grade.nextReviewAt).toBeUndefined();
    expect(grade.reviewSummary.paused).toBe(true);
    await data(client, 'update_study_settings', { reviewsEnabled: true });
    const progress = await data(client, 'get_study_progress');
    expect(progress.reviewSummary).toMatchObject({ count: 1, due: true, dueAt: saved.dueAt });
    expect((await data(client, progress.next, progress.arguments)).question.prompt).toBe(
      phrase.prompt,
    );
  } finally {
    await client.close();
  }
});
