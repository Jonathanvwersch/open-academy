import {
  activityRow,
  sessionRow,
} from '@open-academy/engine/internal/store/learner-store.contract';
import { eq } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { createDb } from '../../src/db/client.js';
import { hintEvents, sessionActivities, studySessions } from '../../src/db/schema.js';
import { loadContentFixture } from '../content-test-utils.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

test('MCP invites a chat hint when no authored hint exists and records it once supplied', async () => {
  const content = await loadContentFixture('content');
  const exerciseId = 'orth-recall-least-squares-say';
  expect(content.exercisesById.get(exerciseId)?.hints).toEqual([]);
  const app = createApp({ db, content, demo: { ttlHours: 24 }, tutorProvider: null });
  const learner = await connect(app);
  const client = await learner.open();
  try {
    const [session] = await db
      .insert(studySessions)
      .values({ ...sessionRow(new Date()), userId: learner.userId })
      .returning();
    const [activity] = await db
      .insert(sessionActivities)
      .values({
        ...activityRow(0, { kind: 'review', status: 'in_progress', exerciseIds: [exerciseId] }),
        sessionId: session.id,
      })
      .returning();
    const args = { exerciseId, activityId: activity.id, mode: 'review' };
    const events = () => db.select().from(hintEvents).where(eq(hintEvents.userId, learner.userId));
    expect((await call(client, 'get_practice_hint', { ...args, stuck: false })).isError).toBe(true);
    const unavailable = await data(client, 'get_practice_hint', { ...args, stuck: true });
    expect(unavailable).toMatchObject({
      level: 1,
      hintRecorded: false,
      guidance: expect.stringContaining('Write one short hint yourself'),
    });
    expect(await events()).toEqual([]);
    const fallbackHint = 'Start with a single prediction. What number would you call its error?';
    const hint = await data(client, 'get_practice_hint', { ...args, stuck: true, fallbackHint });
    expect(hint).toMatchObject({ level: 1, text: fallbackHint, hintEventId: expect.any(String) });
    expect(await events()).toMatchObject([
      { id: hint.hintEventId, source: 'llm', text: fallbackHint },
    ]);
  } finally {
    await client.close();
  }
});
