import { eq, inArray } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import {
  courseDrafts,
  reviewCards,
  sessionActivities,
  studySessions,
  users,
} from '../../src/db/schema.js';
import { createTestGoogle, signInWithTestGoogle } from '../auth/google-fixture.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const google = await createTestGoogle();
const content = await loadContent('tests/fixtures/content');
const subjects: string[] = [];
afterAll(async () => {
  await removeTestConnections(db);
  await db.delete(users).where(inArray(users.googleSubject, subjects));
  await db.$client.end();
});
const lesson = {
  title: 'Map scales',
  objective: 'Read scales',
  explanation: 'Compare distances.',
  workedExample: 'One centimetre represents one metre.',
  questions: [
    {
      prompt: 'What does two represent?',
      options: ['Two metres', 'Ten metres'],
      correctIndex: 0,
      feedback: 'Use the ratio.',
    },
  ],
};
function setup(utc = false) {
  let now = new Date(utc ? '2026-06-01T23:59:00Z' : '2026-06-01T22:59:00Z');
  const app = createApp({
    db,
    content,
    auth: google.auth,
    authClock: () => now,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const subject = crypto.randomUUID();
  subjects.push(subject);
  return {
    app,
    login: (cookie = '') => signInWithTestGoogle(app, google, subject, cookie),
    subject,
    clock: () => now,
    advance: (minutes: number) => {
      now = new Date(+now + minutes * 60_000);
    },
    tomorrow: () => {
      now = new Date(+now + 120000);
    },
  };
}

test.each([false, true])(
  'private review survives reconnect at local midnight with Google %s',
  async (signedIn) => {
    const { app, login, tomorrow } = setup(signedIn);
    const connection = await connect(app, 'allow', signedIn ? await login() : '');
    const client = await connection.open();
    try {
      const saved = await data(client, 'save_private_lesson', { lesson });
      expect((await data(client, 'end_session')).reviewSummary.count).toBe(0);
      const answer = await data(client, 'answer_private_lesson', {
        ...saved,
        attempt: 1,
        option: 'A',
      });
      expect(answer).toMatchObject({
        passComplete: true,
        reviewDisclosure: expect.stringContaining('stop reviews'),
        reviewInstruction: expect.stringContaining('Tell the learner'),
        reviewSummary: {
          count: 1,
          due: false,
          topic: lesson.title,
          dueAt: signedIn ? '2026-06-02T00:00:00.000Z' : '2026-06-01T23:00:00.000Z',
          localTime: expect.stringContaining(signedIn ? 'UTC' : 'Europe/London'),
        },
      });
      expect((await data(client, 'end_session')).reviewSummary).toEqual(answer.reviewSummary);
      const retry = await call(client, 'answer_private_lesson', {
        ...saved,
        attempt: 1,
        option: 'A',
      });
      expect(retry.isError).toBe(true);
      await data(client, 'study_topic', { topicId: 'supervised-learning' });
      tomorrow();
      const back = await connection.open(signedIn ? 'legacy' : { pin: '2026-07-28' });
      try {
        if (signedIn) expect(back.getInstructions()).toContain('1 review due now');
        else expect(back.getInstructions()).not.toContain('1 review due now');
        for (const name of ['get_started', 'get_study_progress', 'list_courses']) {
          const result = await call(back, name);
          const body =
            name === 'get_study_progress'
              ? (result.structuredContent as { data: unknown }).data
              : result.structuredContent;
          expect(body).toMatchObject({
            next: 'open_draft',
            arguments: { id: saved.id },
            reviewSummary: {
              due: true,
              topic: lesson.title,
              resume: { next: 'get_next_activity' },
            },
          });
        }
        expect(
          (await call(back, 'get_started', { topic: 'French' })).structuredContent,
        ).not.toHaveProperty('reviewSummary');
        const again = await data(back, 'answer_private_lesson', {
          ...saved,
          attempt: 2,
          option: 'A',
        });
        expect(again.reviewDisclosure).toBeUndefined();
      } finally {
        await back.close();
      }
    } finally {
      await client.close();
    }
  },
);
test('stop reviews persists through guest sign-up and keeps lesson study unscheduled', async () => {
  const { app, login } = setup();
  const guest = await connect(app);
  const client = await guest.open();
  const saved = await data(client, 'save_private_lesson', { lesson });
  expect(await data(client, 'update_study_settings', { reviewsEnabled: false })).toMatchObject({
    reviewsEnabled: false,
  });
  await client.close();
  const account = await (await connect(app, 'allow', await login(guest.browser))).open();
  try {
    const result = await data(account, 'answer_private_lesson', {
      ...saved,
      attempt: 1,
      option: 'A',
    });
    expect(result).toMatchObject({ dueAt: null, reviewSummary: { paused: true, count: 0 } });
    expect(result.reviewDisclosure).toBeUndefined();
    const [row] = await db.select().from(courseDrafts).where(eq(courseDrafts.id, saved.id));
    expect(row.dueAt).toBeNull();
  } finally {
    await account.close();
  }
});
test('a diagnostic answer alone schedules the quick topic and review evidence renews it', async () => {
  const { app, tomorrow } = setup();
  const client = await (await connect(app)).open();
  try {
    const probe = { skillIds: ['name'], demonstrates: 1, result: 'incorrect', help: 'none' };
    const diagnostic = {
      topic: 'Vectors',
      skills: ['name', 'follow', 'apply', 'edge'].map((id) => ({ id, label: id })),
      probes: [probe],
    };
    const saved = await data(client, 'save_skill_diagnostic', diagnostic);
    const retry = await data(client, 'save_skill_diagnostic', diagnostic);
    expect(retry.diagnosticId).toBe(saved.diagnosticId);
    expect(retry.reviewDisclosure).toBeUndefined();
    expect(saved.reviewSummary).toMatchObject({ count: 1, topic: 'Vectors', due: false });
    expect((await data(client, 'end_session')).reviewInstruction).toContain('Tell the learner');
    tomorrow();
    const progress = await data(client, 'get_study_progress');
    expect(progress).toMatchObject({
      next: 'read_skill_map',
      arguments: { diagnosticId: saved.diagnosticId },
    });
    const update = await data(client, 'update_skill_evidence', {
      diagnosticId: saved.diagnosticId,
      probes: [{ ...probe, phase: 'review' }],
    });
    expect(update.reviewSummary).toMatchObject({ count: 1, due: false });
    expect(update.reviewDisclosure).toBeUndefined();
  } finally {
    await client.close();
  }
});

test('an unfinished standalone lesson has a usable review before session closure', async () => {
  const { app, tomorrow } = setup();
  const owner = await connect(app);
  const client = await owner.open();
  try {
    const first = await data(client, 'study_topic', {
      topicId: 'supervised-learning',
      lessonMode: 'check',
    });
    const args = { target: first.target, answer: 'a' };
    const answer = await data(client, 'submit_answer', args);
    expect(answer.reviewSummary).toMatchObject({
      due: false,
      count: 1,
      dueAt: '2026-06-01T23:00:00.000Z',
    });
    await call(client, 'submit_answer', args);
    const rows = await db.select().from(reviewCards).where(eq(reviewCards.userId, owner.userId));
    expect(rows).toHaveLength(1);
    tomorrow();
    const back = await data(client, 'get_study_progress');
    expect(back).toMatchObject({
      next: 'get_next_activity',
      arguments: { reviewNow: true, reviewTopicId: 'supervised-learning' },
    });
    const turn = await data(client, back.next, back.arguments);
    expect(turn.kind).toBe('review');
    await db
      .update(sessionActivities)
      .set({ status: 'completed' })
      .where(eq(sessionActivities.sessionId, turn.sessionId));
    const done = await data(client, 'get_next_activity', { sessionId: turn.sessionId });
    expect(done).toMatchObject({
      stage: 'session_complete',
      reviewSummary: { count: 1 },
      reviewInstruction: expect.stringContaining('Tell the learner'),
    });
  } finally {
    await client.close();
  }
});

test('browser lesson answers honor a pause saved through MCP', async () => {
  const { app } = setup();
  const owner = await connect(app);
  const client = await owner.open();
  try {
    const saved = await data(client, 'save_private_lesson', { lesson });
    await data(client, 'update_study_settings', { reviewsEnabled: false });
    const response = await app.request(`/api/drafts/${saved.id}/answers`, {
      method: 'POST',
      headers: { cookie: owner.browser, 'content-type': 'application/json' },
      body: JSON.stringify({ revision: saved.revision, attempt: 1, option: 'A' }),
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ passComplete: true, dueAt: null });
  } finally {
    await client.close();
  }
});

async function finishPlan(client: Parameters<typeof data>[0], completedAt?: Date) {
  await data(client, 'start_course', { courseId: 'fixture-course' });
  const first = await data(client, 'get_next_activity');
  await db
    .update(sessionActivities)
    .set({ status: 'completed', completedAt })
    .where(eq(sessionActivities.sessionId, first.sessionId));
  return first.sessionId;
}

test.each(['missing timestamp', 'later today', 'after midnight'])(
  'resume finished course work on reconnect (%s)',
  async (when) => {
    const { app, tomorrow, clock, advance } = setup();
    if (when === 'later today') advance(-30);
    const owner = await connect(app);
    const client = await owner.open();
    const sessionId = await finishPlan(client, when === 'missing timestamp' ? undefined : clock());
    await client.close();
    if (when === 'after midnight') tomorrow();
    if (when === 'later today') advance(30);
    const back = await owner.open();
    try {
      await data(back, 'list_courses');
      const turn = await data(back, 'get_next_activity', {});
      expect(turn).toMatchObject({
        stage: 'lesson_walkthrough',
        sessionId: expect.any(String),
        reviewInstruction: expect.stringContaining('Tell the learner'),
      });
      expect(turn.sessionId).not.toBe(sessionId);
      const [previous] = await db
        .select()
        .from(studySessions)
        .where(eq(studySessions.id, sessionId));
      expect(previous.status).toBe('completed');
      expect(previous.activeSeconds).toBe(0);
    } finally {
      await back.close();
    }
  },
);

test('a fresh completion is shown once even without end_session', async () => {
  const { app, clock } = setup();
  const client = await (await connect(app)).open();
  try {
    const sessionId = await finishPlan(client, clock());
    expect(await data(client, 'get_next_activity')).toMatchObject({
      stage: 'session_complete',
      sessionId,
      next: 'end_session',
      reviewSummary: { count: 0 },
      reviewInstruction: expect.stringContaining('Tell the learner'),
    });
    const next = await data(client, 'get_next_activity');
    expect(next.stage).toBe('lesson_walkthrough');
    expect(next.sessionId).not.toBe(sessionId);
  } finally {
    await client.close();
  }
});

test.each(['enabled', 'paused', 'disabled'])(
  'returning learners get the due card or course with reviews %s',
  async (mode) => {
    const { app, tomorrow, clock } = setup();
    const owner = await connect(app);
    const client = await owner.open();
    const sessionId = await finishPlan(client, clock());
    await data(client, 'save_review_items', { items: [{ prompt: 'Two plus three', answer: '5' }] });
    if (mode === 'disabled') await data(client, 'update_study_settings', { reviewsEnabled: false });
    await client.close();
    tomorrow();
    const back = await owner.open();
    try {
      if (mode === 'paused')
        await data(back, 'update_tutoring_memory', {
          change: { action: 'pause_reviews', until: 'tonight' },
        });
      await data(back, 'list_courses');
      const turn = await data(back, 'get_next_activity');
      expect(turn.sessionId).not.toBe(sessionId);
      expect(turn).toMatchObject(
        mode === 'enabled'
          ? {
              kind: 'review',
              question: { prompt: 'Two plus three' },
              reviewSummary: { due: true },
            }
          : { stage: 'lesson_walkthrough', reviewSummary: { paused: true } },
      );
    } finally {
      await back.close();
    }
  },
);

test('no available work asks for a topic without writing empty sessions', async () => {
  const { app, login, subject } = setup(true);
  const owner = await connect(app, 'allow', await login());
  const client = await owner.open();
  try {
    await data(client, 'list_courses');
    expect(await data(client, 'get_next_activity')).toMatchObject({
      next: 'get_started',
      nextStep: expect.stringContaining('What would you like to learn?'),
    });
    expect(
      await db
        .select()
        .from(studySessions)
        .innerJoin(users, eq(users.id, studySessions.userId))
        .where(eq(users.googleSubject, subject)),
    ).toHaveLength(0);
  } finally {
    await client.close();
  }
});

test('a due lesson review opens before the enrolled course after reconnect', async () => {
  const { app, tomorrow, clock } = setup();
  const owner = await connect(app);
  const client = await owner.open();
  await data(client, 'start_course', { courseId: 'fixture-course' });
  const lesson = await data(client, 'study_topic', {
    topicId: 'supervised-learning',
    lessonMode: 'check',
  });
  await data(client, 'submit_answer', { target: lesson.target, answer: 'a' });
  await db
    .update(sessionActivities)
    .set({ status: 'completed', completedAt: clock() })
    .where(eq(sessionActivities.sessionId, lesson.sessionId));
  await client.close();
  tomorrow();
  const back = await owner.open();
  try {
    await data(back, 'list_courses');
    const turn = await data(back, 'get_next_activity');
    expect(turn).toMatchObject({ kind: 'review', stage: 'question', reviewSummary: { due: true } });
    expect(turn.sessionId).not.toBe(lesson.sessionId);
  } finally {
    await back.close();
  }
});

test('a finished standalone session gives way to unseen deck practice without an enrollment', async () => {
  const { app, login } = setup(true);
  const owner = await connect(app, 'allow', await login());
  const client = await owner.open();
  await data(client, 'get_study_progress', { view: 'plan' });
  const { sessionId } = await data(client, 'study_topic', { topicId: 'supervised-learning' });
  await db
    .update(sessionActivities)
    .set({ status: 'completed' })
    .where(eq(sessionActivities.sessionId, sessionId));
  await data(client, 'save_review_items', {
    deckTitle: 'Practice',
    items: [{ prompt: 'Two plus three', answer: '5' }],
  });
  await client.close();
  const back = await owner.open();
  try {
    await data(back, 'list_courses');
    expect(await data(back, 'get_next_activity')).toMatchObject({
      kind: 'review',
      question: { prompt: 'Two plus three' },
      reviewSummary: { due: false },
    });
  } finally {
    await back.close();
  }
});

test('an unfinished standalone lesson resumes after midnight without creating an empty plan', async () => {
  const { app, login, tomorrow } = setup(true);
  const owner = await connect(app, 'allow', await login());
  const client = await owner.open();
  await data(client, 'get_study_progress', { view: 'plan' });
  const { sessionId } = await data(client, 'study_topic', { topicId: 'supervised-learning' });
  await client.close();
  tomorrow();
  const back = await owner.open();
  try {
    await data(back, 'list_courses');
    expect(await data(back, 'get_next_activity')).toMatchObject({
      sessionId,
      stage: 'lesson_walkthrough',
      resumeMessage: 'Picking up your unfinished session from yesterday.',
    });
    expect(await data(back, 'get_next_activity', { sessionId })).toMatchObject({
      sessionId,
      stage: 'lesson_walkthrough',
    });
  } finally {
    await back.close();
  }
});
