import * as rows from '@open-academy/engine/internal/store/learner-store.contract';
import { eq } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { sessionActivities, studySessions, tutoringReviewPauses } from '../../src/db/schema.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const content = loadContent('tests/fixtures/content');
afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

async function savedReview() {
  const demo = { ttlHours: 24 };
  const app = createApp({ db, content: await content, demo, tutorProvider: null });
  const learner = await connect(app);
  const { userId } = learner;
  const [{ id: sessionId }] = await db
    .insert(studySessions)
    .values({ ...rows.sessionRow(new Date()), userId })
    .returning();
  const activities = await db
    .insert(sessionActivities)
    .values(
      [['sl-check-target'], ['vectors-fixture-1-basics', 'removed-exercise']].map(
        (exerciseIds, idx) => ({
          ...rows.activityRow(idx, {
            kind: 'review',
            conceptId: null,
            exerciseIds,
            status: idx === 0 ? 'in_progress' : 'planned',
          }),
          sessionId,
        }),
      ),
    )
    .returning();
  const client = await learner.open();
  const status = (index: number) =>
    data(client, 'get_review_status', { sessionId, activityId: activities[index].id });
  return { app, browser: learner.browser, activities, client, userId, sessionId, status };
}

test('checking either review leaves saved questions and reasons untouched until resume', async () => {
  const { client, sessionId, status } = await savedReview();
  try {
    const read = () =>
      db
        .select()
        .from(sessionActivities)
        .where(eq(sessionActivities.sessionId, sessionId))
        .orderBy(sessionActivities.idx);
    const before = await read();
    expect((await status(0)).reviewStatus.question.id).toBe('sl-check-target');
    expect(await status(1)).toEqual({ reviewStatus: 'unavailable' });
    expect(await read()).toEqual(before);
    await data(client, 'get_next_activity', { sessionId });
    expect((await read())[1].exerciseIds).not.toContain('removed-exercise');
  } finally {
    await client.close();
  }
});

test('passive checks respect a review pause and explicitly requested reviews remain available', async () => {
  const { client, userId, sessionId, status } = await savedReview();
  try {
    await db
      .insert(tutoringReviewPauses)
      .values({ userId, createdAt: new Date(), expiresAt: new Date(Date.now() + 3600000) });
    expect(await status(0)).toEqual({ reviewStatus: 'unavailable' });
    await db
      .update(studySessions)
      .set({ plan: { requestedReviews: true } })
      .where(eq(studySessions.id, sessionId));
    expect((await status(0)).reviewStatus.question.id).toBe('sl-check-target');
  } finally {
    await client.close();
  }
});

test('only the browser can directly answer an openable queued review', async () => {
  const { app, browser, activities, client, sessionId } = await savedReview();
  try {
    const activityId = activities[1].id;
    const exerciseId = 'vectors-fixture-1-basics';
    await db
      .update(sessionActivities)
      .set({ exerciseIds: [exerciseId] })
      .where(eq(sessionActivities.id, activityId));
    const target = {
      kind: 'exercise',
      sessionId,
      activityId,
      exerciseId,
      mode: 'review',
      expectedAttempt: 1,
    };
    const stale = await call(client, 'submit_answer', { target, dontRemember: true });
    expect(stale.isError).toBe(true);
    expect(JSON.stringify(stale.content)).toContain('staleTarget');
    const submit = (id: string) =>
      app.request('/api/attempts', {
        method: 'POST',
        headers: { cookie: browser, 'Content-Type': 'application/json' },
        body: JSON.stringify({ activityId, exerciseId: id, mode: 'review', dontRemember: true }),
      });
    expect((await submit('sl-check-target')).status).toBe(409);
    expect((await submit(exerciseId)).status).toBe(200);
    expect((await submit(exerciseId)).status).toBe(409);
  } finally {
    await client.close();
  }
});
