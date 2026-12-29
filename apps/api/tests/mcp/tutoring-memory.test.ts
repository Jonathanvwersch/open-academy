import { and, eq } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { lessonRuns, sessionActivities, studySessions } from '../../src/db/schema.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const content = loadContent('content');
const memoryPath = '/api/settings/tutoring-memory';
const topic = 'Positive definite matrices';

async function workspace() {
  let now = new Date('2026-03-09T06:58:00Z'); // 23:58 in Los Angeles on the spring DST transition day.
  const app = createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    authClock: () => now,
    tutorProvider: null,
  });
  const owner = await connect(app);
  const browser = (cookie: string, path: string, method: string, body?: unknown) =>
    app.request(path, {
      method,
      headers: {
        cookie,
        'Content-Type': 'application/json',
        'X-Now': now.toISOString(),
        'X-Time-Zone': 'America/Los_Angeles',
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  expect((await browser(owner.browser, '/api/settings', 'GET')).status).toBe(200);
  return {
    app,
    owner,
    browser,
    setTime: (time: string) => {
      now = new Date(time);
    },
  };
}

afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

test('settings loads learner memory through the Vercel API rewrite', async () => {
  const { owner, browser } = await workspace();
  const path = `${memoryPath}?path=settings%2Ftutoring-memory`;
  const response = await browser(owner.browser, path, 'GET');
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ preferences: {}, memories: [] });

  const invalid = await browser(owner.browser, `${path}&kind=invalid`, 'GET');
  expect(invalid.status).toBe(400);
});

test('a second OAuth app resumes a browser handoff the next day after a one-night review pause expires', async () => {
  const { app, owner, browser, setTime } = await workspace();
  const secondApp = await connect(app, 'allow', owner.browser);
  const chat = await owner.open();
  const resumed = await secondApp.open();
  try {
    for (const client of [chat, resumed]) {
      expect(client.getInstructions()).toContain(
        'When the learner repeatedly chooses a teaching style, save that preference with update_tutoring_memory so later study sessions can follow it.',
      );
      expect(client.getInstructions()).not.toContain(
        'without waiting for a request to remember it or asking for confirmation',
      );
    }
    const starter = await chat.getPrompt({ name: 'get_started' });
    expect(starter.messages[0].content).toMatchObject({
      text: expect.stringContaining('Call the get_started tool'),
    });
    const { tools } = await chat.listTools();
    expect(tools.find(({ name }) => name === 'update_tutoring_memory')?.description).toContain(
      'Apply one-off or ambiguous signals to the current conversation only.',
    );
    const question = await data(chat, 'study_topic', {
      topicId: 'positive-definite',
      lessonMode: 'check',
    });
    const { sessionId } = question;
    const webSession = await browser(owner.browser, `/api/sessions/${sessionId}`, 'GET');
    expect(webSession.status).toBe(200);
    const handoff = {
      kind: 'handoff',
      topic,
      sessionId,
      summary: 'We checked symmetry.',
      nextStep: 'Resume the quadratic form example.',
    };
    const saved = await browser(owner.browser, memoryPath, 'PUT', {
      action: 'save_memory',
      memory: handoff,
    });
    expect(saved.status).toBe(201);
    const id = (await saved.json()).memory.id;
    const retry = await data(chat, 'update_tutoring_memory', {
      change: { action: 'save_memory', memory: handoff },
    });
    expect(retry.memory).toMatchObject({ id, createdVia: 'web' });
    await data(chat, 'update_tutoring_memory', {
      change: { action: 'set_preferences', preferences: { hintStyle: 'one_nudge' } },
    });
    await data(chat, 'update_tutoring_memory', {
      change: { action: 'set_preferences', preferences: { exampleOrder: 'quiz_first' } },
    });
    await data(chat, 'update_tutoring_memory', {
      change: { action: 'pause_reviews', until: 'tonight' },
    });
    const tonight = await browser(
      owner.browser,
      `${memoryPath}?${new URLSearchParams({ topic, path: 'settings/tutoring-memory' })}`,
      'GET',
    );
    expect(await tonight.json()).toMatchObject({
      timeZone: 'America/Los_Angeles',
      reviewsPaused: true,
      reviewsPausedUntil: '2026-03-09T07:00:00.000Z',
      preferences: { hintStyle: 'one_nudge', exampleOrder: 'quiz_first' },
      memories: [{ ...handoff, id, createdVia: 'web' }],
    });
    setTime('2026-03-09T07:00:00Z');
    const tomorrow = await data(resumed, 'read_tutoring_memory', {
      query: 'quadratic example',
      topic: topic.toUpperCase(),
    });
    expect(tomorrow).toMatchObject({
      reviewsPaused: false,
      reviewsPausedUntil: null,
      preferences: { hintStyle: 'one_nudge', exampleOrder: 'quiz_first' },
      memories: [{ ...handoff, id, createdVia: 'web' }],
    });
    expect(
      await data(resumed, 'get_next_activity', {
        sessionId: tomorrow.memories[0].sessionId,
        lessonMode: 'check',
      }),
    ).toMatchObject({ target: question.target });
    expect(
      (await data(resumed, 'read_tutoring_memory', { topic: 'Macroeconomics' })).memories,
    ).toEqual([]);
  } finally {
    await chat.close();
    await resumed.close();
  }
});

test('a learner can correct or forget their memory while other learners cannot retrieve or change it', async () => {
  const { app, owner, browser } = await workspace();
  const outsider = await connect(app);
  const chat = await owner.open();
  const other = await outsider.open();
  try {
    const memory = {
      kind: 'misconception',
      topic,
      summary: 'Distinguish nonnegative from positive eigenvalues.',
    };
    const { memory: first } = await data(chat, 'update_tutoring_memory', {
      change: { action: 'save_memory', memory },
    });
    expect((await data(other, 'read_tutoring_memory', { query: 'eigenvalues' })).memories).toEqual(
      [],
    );
    const rejected = await browser(outsider.browser, memoryPath, 'PUT', {
      action: 'save_memory',
      id: first.id,
      memory,
    });
    expect(rejected.status).toBe(404);
    const { sessionId } = await data(chat, 'study_topic', { topicId: 'positive-definite' });
    expect(
      (
        await call(other, 'update_tutoring_memory', {
          change: {
            action: 'save_memory',
            memory: { ...memory, kind: 'handoff', nextStep: 'Continue.', sessionId },
          },
        })
      ).isError,
    ).toBe(true);
    await data(other, 'update_tutoring_memory', {
      change: { action: 'forget_memory', id: first.id },
    });
    await data(chat, 'update_study_settings', { quizTimeMultiplier: 3 });
    await data(chat, 'update_tutoring_memory', {
      change: { action: 'set_preferences', preferences: { hintStyle: 'worked_steps' } },
    });
    const corrected = { ...memory, summary: 'Distinguish symmetric from diagonal matrices.' };
    const edit = await browser(owner.browser, memoryPath, 'PUT', {
      action: 'save_memory',
      id: first.id,
      memory: corrected,
    });
    expect(edit.status).toBe(200);
    expect((await data(chat, 'read_tutoring_memory', { query: 'eigenvalues' })).memories).toEqual(
      [],
    );
    const updated = await data(chat, 'read_tutoring_memory', { query: 'symmetric diagonal' });
    expect(updated.memories).toMatchObject([{ ...corrected, id: first.id, createdVia: 'mcp' }]);
    await data(chat, 'update_tutoring_memory', {
      change: { action: 'forget_memory', id: first.id },
    });
    expect((await data(chat, 'read_tutoring_memory')).memories).toEqual([]);
    await data(chat, 'update_tutoring_memory', { change: { action: 'save_memory', memory } });
    await data(other, 'update_tutoring_memory', {
      change: { action: 'save_memory', memory: corrected },
    });
    await data(chat, 'update_tutoring_memory', {
      change: { action: 'pause_reviews', until: 'tonight' },
    });
    const clear = await browser(owner.browser, memoryPath, 'PUT', { action: 'clear_memory' });
    expect(clear.status).toBe(200);
    expect(await data(chat, 'read_tutoring_memory')).toMatchObject({
      preferences: {},
      reviewsPaused: false,
      memories: [],
    });
    expect(await data(chat, 'get_study_progress', { view: 'settings' })).toMatchObject({
      quizTimeMultiplier: 3,
    });
    expect((await data(other, 'read_tutoring_memory')).memories).toMatchObject([corrected]);
    expect((await browser(owner.browser, `/api/sessions/${sessionId}`, 'GET')).status).toBe(200);
  } finally {
    await chat.close();
    await other.close();
  }
});

test('approach suggestions require feedback on distinct local days and respect corrections and topic boundaries', async () => {
  const { app, owner, setTime } = await workspace();
  const chat = await owner.open();
  try {
    const record = async (summary: string) => {
      const { memory } = await data(chat, 'update_tutoring_memory', {
        change: {
          action: 'save_memory',
          memory: { kind: 'approach', topic, summary, approach: 'worked_example' },
        },
      });
      const { memory: rated } = await data(chat, 'update_tutoring_memory', {
        change: {
          action: 'rate_memory',
          id: memory.id,
          expectedUpdatedAt: memory.updatedAt,
          feedback: 'helpful',
        },
      });
      return rated;
    };
    await record('A worked example helped with eigenvalues.');
    await record('A second example helped with signs.');
    expect((await data(chat, 'read_tutoring_memory', { topic })).suggestedApproaches).toEqual([]);
    setTime('2026-03-09T07:01:00Z');
    const third = await record('Another example clarified the quadratic form.');
    const suggested = await data(chat, 'read_tutoring_memory', { topic });
    expect(suggested.suggestedApproaches).toEqual(['worked_example']);
    expect(suggested.approachEvidence).toMatchObject([
      { approach: 'worked_example', helpfulDays: 2, memoryIds: expect.arrayContaining([third.id]) },
    ]);
    // Advance the study clock independently of the demo account's access token.
    const future = await app.request(`${memoryPath}?${new URLSearchParams({ topic })}`, {
      headers: {
        cookie: owner.browser,
        'X-Now': '2026-06-09T07:01:00Z',
        'X-Time-Zone': 'America/Los_Angeles',
      },
    });
    expect(future.status).toBe(200);
    const expiredEvidence = await future.json();
    expect(expiredEvidence.suggestedApproaches).toEqual([]);
    expect(expiredEvidence.memories).toHaveLength(3);
    expect(
      (await data(chat, 'read_tutoring_memory', { topic: 'Macroeconomics' })).suggestedApproaches,
    ).toEqual([]);
    await data(chat, 'update_tutoring_memory', {
      change: {
        action: 'rate_memory',
        id: third.id,
        expectedUpdatedAt: third.updatedAt,
        feedback: 'unhelpful',
      },
    });
    expect((await data(chat, 'read_tutoring_memory', { topic })).suggestedApproaches).toEqual([]);
    await data(chat, 'update_tutoring_memory', {
      change: { action: 'forget_memory', id: third.id },
    });
    expect((await data(chat, 'read_tutoring_memory', { topic })).suggestedApproaches).toEqual([]);
  } finally {
    await chat.close();
  }
});

test('a teaching request for this session takes precedence only while that session is active', async () => {
  const { owner, browser } = await workspace();
  const chat = await owner.open();
  try {
    const { sessionId } = await data(chat, 'study_topic', { topicId: 'positive-definite' });
    const set = await browser(owner.browser, memoryPath, 'PUT', {
      action: 'set_preferences',
      preferences: { hintStyle: 'one_nudge', teachingNotes: 'Use a numerical example.' },
    });
    expect(set.status).toBe(200);
    const scoped = {
      action: 'set_override',
      until: 'session',
      sessionId,
      preferences: { hintStyle: 'worked_steps', exampleOrder: 'example_first' },
    };
    const first = await data(chat, 'update_tutoring_memory', { change: scoped });
    const retry = await browser(owner.browser, memoryPath, 'PUT', scoped);
    expect((await retry.json()).override.id).toBe(first.override.id);
    expect(await data(chat, 'read_tutoring_memory', { sessionId })).toMatchObject({
      preferences: { hintStyle: 'one_nudge' },
      effectivePreferences: {
        hintStyle: 'worked_steps',
        teachingNotes: 'Use a numerical example.',
      },
    });
    const global = await browser(owner.browser, memoryPath, 'GET');
    expect(await global.json()).toMatchObject({ effectivePreferences: { hintStyle: 'one_nudge' } });
    await data(chat, 'end_session', { sessionId });
    const after = await browser(
      owner.browser,
      `${memoryPath}?${new URLSearchParams({ sessionId })}`,
      'GET',
    );
    expect(await after.json()).toMatchObject({
      effectivePreferences: { hintStyle: 'one_nudge' },
      overrides: [],
    });
  } finally {
    await chat.close();
  }
});

test('a quiet queue waits for an explicit review request through MCP', async () => {
  const { owner, browser } = await workspace();
  const exercise = (await content).exercises.find(
    (row) => row.concept === 'what-is-ml' && row.role === 'recall',
  );
  if (!exercise) throw new Error('Missing review exercise fixture');
  const [session] = await db
    .insert(studySessions)
    .values({
      userId: owner.userId,
      status: 'active',
      plannedMinutes: 10,
      startedAt: new Date('2026-03-09T06:58:00Z'),
    })
    .returning();
  const [queued] = await db
    .insert(sessionActivities)
    .values({
      sessionId: session.id,
      idx: 0,
      kind: 'review',
      status: 'planned',
      conceptId: exercise.concept,
      exerciseIds: [exercise.id],
      plannedMinutes: 10,
    })
    .returning();
  const chat = await owner.open();
  try {
    await data(chat, 'update_tutoring_memory', {
      change: { action: 'pause_reviews', until: 'tonight' },
    });
    expect(await data(chat, 'get_next_activity', { sessionId: session.id })).toMatchObject({
      stage: 'reviews_paused',
      sessionId: session.id,
    });
    const manual = await data(chat, 'get_next_activity', {
      sessionId: session.id,
      reviewNow: true,
    });
    expect(manual).toMatchObject({
      stage: 'question',
      activityId: queued.id,
      target: { kind: 'exercise', mode: 'review', exerciseId: exercise.id },
    });
    expect(await (await browser(owner.browser, memoryPath, 'GET')).json()).toMatchObject({
      reviewsPaused: true,
    });
  } finally {
    await chat.close();
  }
});

test('a handoff from a closed session points to live lesson progress without reopening a finished topic', async () => {
  const { owner, browser } = await workspace();
  const client = await owner.open();
  const topicId = 'positive-definite';
  try {
    const question = await data(client, 'study_topic', { topicId, lessonMode: 'check' });
    const sessionId = question.sessionId;
    await data(client, 'update_tutoring_memory', {
      change: {
        action: 'save_memory',
        memory: {
          kind: 'handoff',
          topic,
          conceptId: topicId,
          sessionId,
          summary: 'We paused during the first step.',
          nextStep: 'Finish the symmetry check.',
        },
      },
    });
    const handoff = async () =>
      (await data(client, 'read_tutoring_memory', { kind: 'handoff' })).memories[0];
    expect((await handoff()).sessionResumable).toBe(true);
    await data(client, 'end_session', { sessionId });
    expect((await handoff()).sessionResumable).toBe(false);
    const browserSession = async () =>
      (await browser(owner.browser, `/api/sessions/${sessionId}`, 'GET')).json();
    const before = await browserSession();
    expect(before).toMatchObject({ status: 'completed', resumeTopicId: topicId });
    const advice = await data(client, 'get_current_lesson', { sessionId });
    expect(advice).toMatchObject({
      stage: 'session_ended',
      next: 'study_topic',
      arguments: { topicId },
    });
    expect(await data(client, 'get_next_activity', { sessionId })).toEqual({
      ...advice,
      reviewSummary: expect.objectContaining({ count: 0, due: false, paused: false }),
      reviewInstruction: expect.stringContaining('Tell the learner'),
    });
    const sessions = () =>
      db
        .select({ id: studySessions.id })
        .from(studySessions)
        .where(eq(studySessions.userId, owner.userId));
    expect(await sessions()).toEqual([{ id: sessionId }]);
    expect(await browserSession()).toEqual(before);
    const resumed = await data(client, advice.next, { ...advice.arguments, lessonMode: 'check' });
    expect(resumed.sessionId).not.toBe(sessionId);
    expect(resumed.target.problemId).toBe(question.target.problemId);
    // The learner finished the topic elsewhere after the handoff had been saved.
    await db
      .update(lessonRuns)
      .set({ status: 'completed' })
      .where(and(eq(lessonRuns.userId, owner.userId), eq(lessonRuns.conceptId, topicId)));
    const finished = await data(client, 'get_next_activity', { sessionId });
    expect(finished).toMatchObject({
      stage: 'session_ended',
      status: 'completed',
      next: 'get_next_activity',
      arguments: {},
    });
    expect((await browserSession()).resumeTopicId).toBeUndefined();
    expect(await sessions()).toHaveLength(2);
  } finally {
    await client.close();
  }
});

test('the lesson overview recalls preferences and only relevant notes without requiring a second lookup', async () => {
  const { owner } = await workspace();
  const chat = await owner.open();
  try {
    const { sessionId } = await data(chat, 'study_topic', { topicId: 'positive-definite' });
    await data(chat, 'update_tutoring_memory', {
      change: { action: 'set_preferences', preferences: { hintStyle: 'one_nudge' } },
    });
    const handoff = {
      kind: 'handoff',
      topic: 'Cholesky',
      conceptId: 'positive-definite',
      summary: 'We multiplied L by its transpose.',
      nextStep: 'Derive the lower-right entry.',
    };
    const writes = [
      handoff,
      { kind: 'misconception', topic: 'Macroeconomics', summary: 'Inflation and rates.' },
    ];
    for (const memory of writes) {
      await data(chat, 'update_tutoring_memory', { change: { action: 'save_memory', memory } });
    }
    const overview = await data(chat, 'get_current_lesson', { sessionId });
    expect(overview.learnerContext).toMatchObject({
      preferences: { hintStyle: 'one_nudge' },
      notes: [{ summary: handoff.summary, nextStep: handoff.nextStep }],
    });
    const check = await data(chat, 'get_next_activity', { sessionId, lessonMode: 'check' });
    expect(check).not.toHaveProperty('learnerContext');
  } finally {
    await chat.close();
  }
});
