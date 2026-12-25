import { answerFor } from '@open-academy/engine/internal/simulator/support';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const content = loadContent('content');

afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

test('advance_activity tells the client to call get_next_activity after a lesson stage', async () => {
  const pack = await content;
  const app = createApp({ db, content: pack, demo: { ttlHours: 24 }, tutorProvider: null });
  const learner = await connect(app);
  const client = await learner.open();
  try {
    let activity = await data(client, 'get_next_activity', { lessonMode: 'check' });
    const sessionId = activity.sessionId;
    for (let turn = 0; turn < 40 && activity.stage !== 'explain_it_ready'; turn++) {
      if (activity.next === 'submit_answer') {
        const graded = await data(client, 'submit_answer', {
          target: activity.target,
          answer: answerFor(pack, activity.question.id),
        });
        if (graded.status === 'self_check_required') {
          await data(client, 'submit_answer', {
            target: activity.target,
            answer: {
              text: String(answerFor(pack, activity.question.id)),
              metCriteria: graded.rubric.map((item: { id: string }) => item.id),
            },
          });
        }
      } else if (activity.next === 'advance_activity') {
        const advanced = await data(client, 'advance_activity', {
          sessionId,
          activityId: activity.activityId,
          action: activity.action,
        });
        expect(advanced.next).toBe('get_next_activity');
      } else if (activity.next !== 'get_next_activity') {
        throw new Error(`Unexpected lesson stage ${activity.stage}`);
      }
      activity = await data(client, 'get_next_activity', { sessionId, lessonMode: 'check' });
    }
    expect(activity).toMatchObject({
      stage: 'explain_it_ready',
      next: 'advance_activity',
      action: 'continue',
    });
    const advanced = await data(client, 'advance_activity', {
      sessionId,
      activityId: activity.activityId,
      action: activity.action,
    });
    expect(advanced.status).toBe('in_progress');
    expect(advanced.next).toBe('get_next_activity');
  } finally {
    await client.close();
  }
}, 90_000);
