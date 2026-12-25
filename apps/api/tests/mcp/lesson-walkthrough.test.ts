import { onScreenOptions } from '@open-academy/engine/api';
import { answerFor } from '@open-academy/engine/internal/simulator/support';
import { eq } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { lessonProblems, studySessions } from '../../src/db/schema.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const content = loadContent('content');

afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

async function problem(problemId: string) {
  const [row] = await db.select().from(lessonProblems).where(eq(lessonProblems.id, problemId));
  if (!row) throw new Error('Expected a saved lesson problem');
  return row;
}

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
    expect(await data(client, 'get_current_lesson')).toEqual({ stage: 'no_current_lesson' });
    expect(
      await db.select().from(studySessions).where(eq(studySessions.userId, learner.userId)),
    ).toHaveLength(0);

    const started = await data(client, 'study_topic', { topicId: 'positive-definite' });
    expect(started).toMatchObject({ stage: 'lesson_walkthrough', next: 'get_current_lesson' });
    expect(started.question).toBeUndefined();
    expect(started.target).toBeUndefined();
    const session = { sessionId: started.sessionId };
    const roadmap = await data(client, 'get_current_lesson', session);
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
    const example = await data(client, 'get_current_lesson', { ...session, section: 4 });
    expect(example.section).toMatchObject({
      title: 'Worked example',
      markdown: expect.stringContaining('points each occurrence'),
    });
    const eigenvectors = await data(client, 'get_current_lesson', {
      ...session,
      step: 2,
      section: 1,
    });
    expect(eigenvectors.section.markdown).toContain('[diagram: Two plots on the same scale.');
    expect(eigenvectors.section.markdown).not.toContain('<svg');
    expect(eigenvectors.section.markdown).not.toContain('The spectral theorem');
    expect((await call(client, 'get_current_lesson', { ...session, section: 99 })).isError).toBe(
      true,
    );

    const question = await data(client, 'get_next_activity', { ...session, lessonMode: 'check' });
    expect(question).toMatchObject({ questionType: 'step_check' });
    const { conceptId, activityId, problemId } = question.target;
    const target = { conceptId, activityId, problemId };
    const browserRun = await app.request(`/api/lessons/${conceptId}/run?activityId=${activityId}`, {
      headers: { cookie: learner.browser },
    });
    expect(browserRun.ok).toBe(true);
    const browserQuestion = (await browserRun.json()).run.pendingProblem.exercise;
    const expectedOptions = onScreenOptions<{ id: string; text: string }>(
      browserQuestion.options,
      browserQuestion.id,
    );
    expect(expectedOptions.length).toBeGreaterThan(1);
    expect(question.question.options).toEqual(
      expectedOptions.map((option, index) => ({
        ...option,
        label: String.fromCharCode(65 + index),
      })),
    );
    expect(question.tutoring.guidance).toContain('built-in choice controls');
    expect(await data(client, 'hold_lesson_answer', target)).toEqual({ submissionHeld: true });
    const reopened = await learner.open();
    try {
      expect(
        await data(reopened, 'get_next_activity', { ...session, lessonMode: 'check' }),
      ).toMatchObject({ submissionHeld: true, target: question.target });
      const rejected = await call(reopened, 'submit_answer', {
        target: question.target,
        answer: '1',
      });
      expect(rejected.isError).toBe(true);
      expect(rejected.content[0]).toMatchObject({
        text: expect.stringContaining('confirmation_required'),
      });
      expect((await call(reopened, 'explain_lesson_problem', target)).isError).toBe(true);
      expect(await problem(problemId)).toMatchObject({ answeredAt: null, attemptId: null });
      expect(
        await data(reopened, 'explain_lesson_problem', {
          ...target,
          confirmed: true,
          showSolution: false,
        }),
      ).toEqual({ assisted: true, credit: 0, next: 'get_next_activity' });
    } finally {
      await reopened.close();
    }
    const independent = await data(client, 'get_next_activity', {
      ...session,
      lessonMode: 'check',
    });
    expect(independent.target.problemId).not.toBe(problemId);
    expect(independent.stepProgress).toMatchObject({ streak: 0 });
    expect(independent.submissionHeld).toBe(false);
    const answer = answerFor(
      await content,
      independent.question.id,
      (await problem(independent.target.problemId)).seed ?? 0,
    );
    const response = await app.request('/api/lessons/positive-definite/run/answer', {
      method: 'POST',
      headers: { cookie: learner.browser, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        activityId: independent.activityId,
        problemId: independent.target.problemId,
        answer,
      }),
    });
    expect(response.status).toBe(200);
    const conflict = await call(client, 'submit_answer', { target: independent.target, answer });
    expect(conflict.isError).toBe(true);
    expect(JSON.parse((conflict.content as { text: string }[])[0].text)).toMatchObject({
      next: 'get_next_activity',
      guidance: expect.stringContaining('answered in the browser'),
    });
    const after = await data(client, 'get_next_activity', { ...session, lessonMode: 'check' });
    expect(after.target.problemId).not.toBe(independent.target.problemId);
    expect(after.stepProgress).toMatchObject({ streak: 1 });
    await data(client, 'hold_lesson_answer', {
      conceptId: after.target.conceptId,
      activityId: after.target.activityId,
      problemId: after.target.problemId,
    });
    const committed = await data(client, 'submit_answer', {
      target: after.target,
      answer: answerFor(
        await content,
        after.question.id,
        (await problem(after.target.problemId)).seed ?? 0,
      ),
      confirmed: true,
    });
    expect(committed).toMatchObject({ correct: 1, next: 'get_next_activity' });
    expect(committed.state).toBeUndefined();
  } finally {
    await client.close();
  }
});

test('a saved lesson check returns the next check on the same step and pauses to teach a new step', async () => {
  const pack = await content;
  const app = createApp({ db, content: pack, demo: { ttlHours: 24 }, tutorProvider: null });
  const learner = await connect(app);
  const client = await learner.open();
  try {
    const started = await data(client, 'study_topic', { topicId: 'positive-definite' });
    const session = { sessionId: started.sessionId };
    const first = await data(client, 'get_next_activity', { ...session, lessonMode: 'check' });
    const firstProblem = await problem(first.target.problemId);
    const second = await data(client, 'submit_answer', {
      target: first.target,
      answer: answerFor(pack, first.question.id, firstProblem.seed ?? 0),
    });
    expect(second).toMatchObject({
      correct: 1,
      stage: 'lesson_question',
      next: 'submit_answer',
      stepProgress: { id: first.stepProgress.id, streak: 1 },
      target: { activityId: first.activityId, conceptId: first.conceptId, kind: 'lesson' },
      submissionHeld: false,
    });
    expect(second.target.problemId).not.toBe(first.target.problemId);
    const secondProblem = await problem(second.target.problemId);
    expect(secondProblem).toMatchObject({
      answeredAt: null,
      knowledgePointId: first.stepProgress.id,
    });
    expect(second.question).not.toHaveProperty('solution');
    expect(second).not.toHaveProperty('state');
    const passed = await data(client, 'submit_answer', {
      target: second.target,
      answer: answerFor(pack, second.question.id, secondProblem.seed ?? 0),
    });
    expect(passed).toMatchObject({ correct: 1, next: 'get_next_activity' });
    expect(passed).not.toHaveProperty('question');
    expect(await data(client, 'get_next_activity', session)).toMatchObject({
      stage: 'lesson_walkthrough',
      next: 'get_current_lesson',
    });
  } finally {
    await client.close();
  }
});
