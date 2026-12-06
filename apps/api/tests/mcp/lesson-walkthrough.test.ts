import { answerFor } from '@open-academy/engine/internal/simulator/support';
import { eq } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { studySessions } from '../../src/db/schema.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const content = loadContent('content');

afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

test('MCP reads an authored lesson one section at a time and resumes after a browser answer', async () => {
  const app = createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const learner = await connect(app);
  const client = await learner.open();
  try {
    expect(await data(client, 'current_lesson')).toEqual({ stage: 'no_current_lesson' });
    expect(
      await db.select().from(studySessions).where(eq(studySessions.userId, learner.userId)),
    ).toHaveLength(0);

    const started = await data(client, 'study_topic', { topicId: 'positive-definite' });
    expect(started.questionType).toBe('step_check');
    const session = { sessionId: started.sessionId };
    const roadmap = await data(client, 'current_lesson', session);
    expect(roadmap).toMatchObject({
      stage: 'lesson_walkthrough',
      conceptId: 'positive-definite',
      currentStep: 1,
      steps: [
        { number: 1, title: 'Give each vector a score', savedStatus: 'active' },
        { number: 2, title: 'Check the signs of eigenvalues', savedStatus: 'locked' },
        { number: 3, title: 'Find the squares in the score', savedStatus: 'locked' },
      ],
      step: {
        sections: [
          { number: 1, title: 'Check which entries match' },
          { number: 2, title: 'Calculate the score' },
          { number: 3, title: "Why positive diagonal entries don't prove positive definiteness" },
          { number: 4, title: 'Worked example' },
        ],
      },
    });
    expect(roadmap.question).toBeUndefined();
    expect(roadmap.target).toBeUndefined();
    const example = await data(client, 'current_lesson', { ...session, section: 4 });
    expect(example.section).toMatchObject({
      title: 'Worked example',
      markdown: expect.stringContaining('points each occurrence'),
    });
    const eigenvectors = await data(client, 'current_lesson', { ...session, step: 2, section: 1 });
    expect(eigenvectors.section.markdown).toContain('[diagram: Two plots on the same scale.');
    expect(eigenvectors.section.markdown).not.toContain('<svg');
    expect(eigenvectors.section.markdown).not.toContain('The spectral theorem');
    expect((await call(client, 'current_lesson', { ...session, section: 99 })).isError).toBe(true);

    const answer = answerFor(await content, started.question.id);
    const response = await app.request('/api/lessons/positive-definite/run/answer', {
      method: 'POST',
      headers: { cookie: learner.browser, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        activityId: started.activityId,
        problemId: started.target.problemId,
        answer,
      }),
    });
    expect(response.status).toBe(200);
    const conflict = await call(client, 'submit_answer', { target: started.target, answer });
    expect(conflict.isError).toBe(true);
    expect(JSON.parse((conflict.content as { text: string }[])[0].text)).toMatchObject({
      next: 'next_activity',
      guidance: expect.stringContaining('answered in the browser'),
    });
    const after = await data(client, 'next_activity', session);
    expect(after.target.problemId).not.toBe(started.target.problemId);
    expect(after.stepProgress).toMatchObject({ streak: 1 });
  } finally {
    await client.close();
  }
});
