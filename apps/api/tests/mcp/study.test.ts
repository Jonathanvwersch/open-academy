import { answerFor, exerciseFor } from '@open-academy/engine/internal/simulator/support';
import { and, eq, inArray } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { lessonRuns, reviewCards, reviewLogs, studySessions } from '../../src/db/schema.js';
import { payload } from '../../src/features/mcp-apps/widgets/payload.js';
import { classify } from '../../src/features/mcp-apps/widgets/review-data.js';
import { call, connect, data, endpoint, removeTestConnections } from './study-client.js';

async function cardData(...args: Parameters<typeof call>) {
  const result = await call(...args);
  expect(result.isError).not.toBe(true);
  const text = JSON.parse((result.content as { text: string }[])[0].text);
  expect(result.structuredContent).toEqual({ data: text });
  expect(payload({ content: result.content })).toEqual(text);
  return text;
}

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

test('OAuth discovery, consent and PKCE connect an isolated durable learner and synchronize chat study with the browser', async () => {
  clock = new Date('2026-01-08T12:00:00Z');
  const app = await server();
  const denied = await app.request(endpoint, { method: 'POST' });
  expect(denied.status).toBe(401);
  expect(denied.headers.get('set-cookie')).toBeNull();
  await expect(connect(app, 'deny')).rejects.toThrow('Consent denied');
  const a = await connect(app);
  const b = await connect(app);
  const x = await a.open();
  const y = await b.open({ pin: '2026-07-28' });
  try {
    expect((await x.listPrompts()).prompts.map(({ name }) => name)).toContain('get_started');
    expect(x.getInstructions()).toContain('For one-off study teach in chat without saving');
    expect(y.getInstructions()).toContain(
      'For stop reviews call update_study_settings with reviewsEnabled false',
    );
    const starter = await x.getPrompt({ name: 'get_started' });
    expect(starter.messages[0].content).toMatchObject({
      text: expect.stringContaining('Call the get_started tool'),
    });
    const { tools } = await x.listTools();
    expect(
      tools.every(
        (t) =>
          t.title &&
          t.description &&
          t.annotations &&
          (['readOnlyHint', 'destructiveHint', 'idempotentHint', 'openWorldHint'] as const).every(
            (k) => typeof t.annotations?.[k] === 'boolean',
          ),
      ),
    ).toBe(true);
    const [first, duplicate] = await Promise.all([
      cardData(x, 'get_next_activity', { lessonMode: 'check' }),
      data(x, 'get_next_activity', { lessonMode: 'check' }),
    ]);
    expect(first).toMatchObject({
      conceptId: 'what-is-ml',
      stage: 'lesson_question',
      target: duplicate.target,
      sessionId: duplicate.sessionId,
    });
    expect(await data(x, 'get_current_lesson')).toMatchObject({
      sessionId: first.sessionId,
      stage: 'lesson_walkthrough',
    });
    expect((await call(y, 'get_current_lesson', { sessionId: first.sessionId })).isError).toBe(
      true,
    );
    expect(first.question.prompt).toBeTruthy();
    expect(first.tutoring.guidance).toContain('at most one short sentence');
    expect(first.tutoring.guidance).toContain('Only if the learner asks for clarification in chat');
    expect(await cardData(x, 'get_study_progress')).toMatchObject({
      topicsDone: expect.any(Number),
      topicsTotal: expect.any(Number),
      streakDays: expect.any(Number),
    });
    expect(first.question.answer).toBeUndefined();
    expect(
      await db.select().from(studySessions).where(eq(studySessions.userId, a.userId)),
    ).toHaveLength(1);
    expect((await call(y, 'submit_answer', { target: first.target, answer: 'a' })).isError).toBe(
      true,
    );
    expect(first.tutoring.mode).toBe('lesson');
    const help = {
      conceptId: first.conceptId,
      activityId: first.activityId,
      problemId: first.target.problemId,
    };
    expect((await call(y, 'explain_lesson_problem', help)).isError).toBe(true);
    expect(await data(x, 'explain_lesson_problem', help)).toMatchObject({
      assisted: true,
      credit: 0,
      solution: expect.any(String),
    });
    expect((await call(x, 'submit_answer', { target: first.target, answer: 'a' })).isError).toBe(
      true,
    );
    const independent = await data(x, 'get_next_activity', { lessonMode: 'check' });
    expect(independent.question.id).not.toBe(first.question.id);
    const run = (
      await (
        await app.request(
          '/api/lessons/' + first.conceptId + '/run?activityId=' + first.activityId,
          { headers: { cookie: a.browser } },
        )
      ).json()
    ).run;
    expect(run.lastAnsweredProblem).toMatchObject({
      id: first.target.problemId,
      assisted: true,
      correct: null,
    });
    expect(run.pendingProblem.id).toBe(independent.target.problemId);
    const answer = independent.question.options?.[0].id ?? '1';
    await data(x, 'submit_answer', { target: independent.target, answer });
    const next = await data(x, 'get_next_activity', { lessonMode: 'check' });
    expect(next.target.problemId).not.toBe(first.target.problemId);
    const browser = await app.request(`/api/sessions/${first.sessionId}`, {
      headers: { cookie: a.browser },
    });
    expect(browser.status).toBe(200);
    const other = await app.request(`/api/sessions/${first.sessionId}`, {
      headers: { cookie: b.browser },
    });
    expect(other.status).toBe(404);
    expect(JSON.stringify(next)).not.toContain(a.userId);
    expect(await data(x, 'get_study_progress', { view: 'reviews' })).toBeTruthy();
    clock = new Date(+clock + 2 * 86400_000);
    await app.request('/api/auth/demo', { method: 'POST' });
    expect(
      (await app.request('/api/auth/me', { headers: { cookie: a.browser } })).headers.get(
        'set-cookie',
      ),
    ).toBeNull();
    const old = await a.provider.tokens();
    const registration = await a.provider.clientInformation();
    if (!old?.refresh_token || !registration) throw new Error('Missing refresh credentials');
    const clientId = registration.client_id;
    const form = {
      grant_type: 'refresh_token',
      refresh_token: old.refresh_token,
      client_id: clientId,
      resource: endpoint.href,
    };
    expect((await a.exchange({ ...form, resource: 'http://localhost/elsewhere' })).status).toBe(
      400,
    );
    const fresh = await a.exchange(form);
    expect(fresh.status).toBe(200);
    expect((await a.exchange(form)).status).toBe(400);
    await a.provider.saveTokens(await fresh.json());
    const reopened = await a.open();
    try {
      expect(
        (await data(reopened, 'get_study_progress', { view: 'courses' })).subjects.length,
      ).toBeGreaterThan(0);
    } finally {
      await reopened.close();
    }
    const [connection] = await (
      await app.request('/api/mcp/connections', { headers: { cookie: a.browser } })
    ).json();
    await app.request(`/api/mcp/connections/${connection.id}`, {
      method: 'DELETE',
      headers: { cookie: a.browser },
    });
    expect(
      (
        await app.request(endpoint, {
          method: 'POST',
          headers: { Authorization: `Bearer ${(await a.provider.tokens())?.access_token}` },
        })
      ).status,
    ).toBe(401);
  } finally {
    await x.close();
    await y.close();
  }
});
test('a learner can finish the first real lesson, grade its quiz, and complete a scheduled review in chat', async () => {
  clock = new Date('2026-01-08T12:00:00Z');
  const app = await server();
  const learner = await connect(app);
  const x = await learner.open();
  const pack = await content;
  try {
    let a = await data(x, 'get_next_activity', { lessonMode: 'check' });
    const sessionId = a.sessionId;
    const firstTopic = a.conceptId;
    const firstPoint = a.teaching.id;
    let extraPractice = false;
    const stages = new Set<string>();
    for (let turn = 0; turn < 65 && a.conceptId === firstTopic; turn++) {
      if (a.stage === 'lesson_quiz' && !stages.has(a.stage)) {
        const walkthrough = await data(x, 'get_current_lesson', { sessionId });
        expect(walkthrough).toMatchObject({ stage: 'lesson_quiz', next: 'get_next_activity' });
        expect(walkthrough.steps).toBeUndefined();
      }
      if (a.stage === 'explain_it') {
        expect(classify(a).type).toBe('chat');
        expect(a.question.prompt).toBeTruthy();
        expect(a.target.kind).toBe('explain_it');
        expect(a.tutoring.guidance).toContain('Present question.prompt as written in chat');
        expect(a.tutoring.guidance).not.toMatch(/A\/B\/C\/D|at most one short sentence/);
      }
      if (a.stage === 'explain_it_ready') {
        expect(classify(a).type).toBe('chat');
        expect(a.question).toBeUndefined();
        expect(a).toMatchObject({ next: 'advance_activity', action: 'continue' });
        expect(stages.has('lesson_quiz')).toBe(false);
        const earlyQuiz = await call(x, 'start_quiz', {
          quiz: { kind: 'lesson', conceptId: a.conceptId, activityId: a.activityId },
        });
        expect(earlyQuiz.isError).toBe(true);
        expect(earlyQuiz.content[0]).toMatchObject({
          text: expect.stringContaining('Finish Explain it'),
        });
      }
      stages.add(a.stage);
      if (a.next === 'submit_answer') {
        const exercise = exerciseFor(pack, a.question.id);
        if (exercise.type === 'mc') {
          expect(a.question.options).toMatchObject(
            exercise.options.map((_, index) => ({ label: 'ABCD'[index] })),
          );
          for (const { id, text } of exercise.options)
            expect(a.question.options).toContainEqual(expect.objectContaining({ id, text }));
        }
        const answer = answerFor(pack, a.question.id);
        const graded = await cardData(x, 'submit_answer', { target: a.target, answer });
        if (a.stage === 'lesson_quiz') {
          expect(graded).toMatchObject({ saved: true, answersEditable: true });
          if (a.upNext) {
            expect(graded.target).toEqual(a.upNext.target);
            expect(graded.tutoring.guidance).toContain('at most one short sentence');
          } else expect(graded.next).toBe('finish_quiz');
          expect(graded.run).toBeUndefined();
          if (a.questionNumber === 1) {
            const delayed = await call(x, 'submit_answer', { target: a.target, answer });
            expect(delayed.isError).toBe(true);
            const edited = await data(x, 'submit_answer', {
              answer,
              target: graded.savedAnswers[0].target,
            });
            expect(edited).toMatchObject({ saved: true, target: graded.target });
          }
          a = graded;
          continue;
        }
        if (graded.status === 'self_check_required') {
          const saved = await data(x, 'submit_answer', {
            target: a.target,
            answer: {
              text:
                typeof answer === 'object' && answer && 'text' in answer
                  ? answer.text
                  : String(answer),
              metCriteria: graded.rubric.map((item: { id: string }) => item.id),
            },
          });
          if (a.stage === 'explain_it')
            expect(saved).toMatchObject({ explanationContinued: true, next: 'get_next_activity' });
        }
      } else if (a.next === 'advance_activity') {
        const advanced = await data(x, a.next, {
          sessionId,
          activityId: a.activityId,
          action: a.action,
        });
        expect(advanced.next).toBe('get_next_activity');
      } else if (a.next === 'start_quiz' && !extraPractice) {
        const practice = await data(x, 'practice_lesson_step', {
          conceptId: firstTopic,
          activityId: a.activityId,
          pointId: firstPoint,
        });
        expect(practice.run.pendingPracticeProblem.knowledgePointId).toBe(firstPoint);
        extraPractice = true;
      } else if (a.next === 'start_quiz' || a.next === 'finish_quiz') {
        const quiz = await cardData(x, a.next, {
          quiz: { kind: 'lesson', conceptId: firstTopic, activityId: a.activityId },
        });
        if (a.next === 'start_quiz') {
          expect(quiz.tutoring.guidance).toContain('at most one short sentence');
          expect(quiz).toMatchObject({
            question: { prompt: expect.any(String) },
            questionNumber: 1,
            upNext: { questionNumber: 2 },
            answersEditable: true,
          });
          const ref = { conceptId: firstTopic, activityId: a.activityId };
          expect(a.arguments).toEqual({ quiz: { kind: 'lesson', ...ref } });
          expect(await data(x, 'get_quiz_status', a.arguments)).toMatchObject({
            target: quiz.target,
            unanswered: quiz.totalQuestions,
          });
          expect(await data(x, 'start_lesson_quiz', ref)).toMatchObject({ target: quiz.target });
          a = quiz;
          continue;
        }
        expect(quiz).toMatchObject({ activityCompleted: true, next: 'get_next_activity' });
        const reviewed = await data(x, 'review_quiz', {
          quiz: { kind: 'lesson', conceptId: firstTopic, attemptId: quiz.run.quiz.last.attemptId },
        });
        expect(
          await data(x, 'review_lesson_quiz', {
            conceptId: firstTopic,
            attemptId: reviewed.attemptId,
          }),
        ).toEqual(reviewed);
        expect(reviewed.items.length).toBeGreaterThan(0);
        break;
      } else throw new Error(`Unexpected lesson stage ${a.stage}`);
      a = await data(x, 'get_next_activity', { lessonMode: 'check' });
    }
    expect([...stages]).toEqual(
      expect.arrayContaining([
        'lesson_question',
        'explain_it_ready',
        'explain_it',
        'lesson_quiz',
        'lesson_quiz_finished',
      ]),
    );
    const [run] = await db
      .select()
      .from(lessonRuns)
      .where(and(eq(lessonRuns.userId, learner.userId), eq(lessonRuns.conceptId, firstTopic)));
    expect(run.status).toBe('completed');
    expect(extraPractice).toBe(true);
    await data(x, 'end_session', { sessionId });
    const cards = await db.select().from(reviewCards).where(eq(reviewCards.userId, learner.userId));
    expect(cards.length).toBeGreaterThan(0);
    clock = new Date(+clock + 14 * 86400_000);
    const registered = await learner.provider.clientInformation();
    const credential = await learner.provider.tokens();
    if (!credential?.refresh_token || !registered) throw new Error('Missing study connection');
    const refresh = await learner.exchange({
      grant_type: 'refresh_token',
      refresh_token: credential.refresh_token,
      client_id: registered.client_id,
      resource: endpoint.href,
    });
    await learner.provider.saveTokens(await refresh.json());
    const later = await learner.open();
    try {
      const handoff = await data(later, 'get_study_progress', { view: 'reviews' });
      expect(handoff).toMatchObject({
        next: 'get_next_activity',
        arguments: { reviewNow: true, reviewTopicId: firstTopic },
      });
      let next = await data(later, handoff.next, handoff.arguments);
      expect(next).toMatchObject({ stage: 'question', conceptId: firstTopic });
      expect(next).toMatchObject({ kind: 'review', target: { kind: 'exercise', mode: 'review' } });
      const reviewActivity = next.activityId;
      const hint = await data(later, 'get_practice_hint', {
        exerciseId: next.question.id,
        activityId: reviewActivity,
        mode: 'review',
        stuck: true,
      });
      expect(hint.level).toBe(1);
      const cardIds = cards.filter((card) => card.conceptId === firstTopic).map((card) => card.id);
      const history = () => db.select().from(reviewLogs).where(inArray(reviewLogs.cardId, cardIds));
      const before = (await history()).length;
      for (let i = 0; i < 32 && next.activityId === reviewActivity; i++) {
        const raw = answerFor(pack, next.question.id);
        const answer =
          next.question.type === 'explain'
            ? {
                text: typeof raw === 'object' && raw && 'text' in raw ? raw.text : String(raw),
                metCriteria: next.question.rubric.map((criterion: { id: string }) => criterion.id),
              }
            : raw;
        const graded = await data(later, 'submit_answer', { target: next.target, answer });
        expect(graded.status).toBe('graded');
        expect((await call(later, 'submit_answer', { target: next.target, answer })).isError).toBe(
          true,
        );
        next = await data(later, 'get_next_activity', { sessionId: next.sessionId });
      }
      expect(next.activityId).not.toBe(reviewActivity);
      expect((await history()).length).toBeGreaterThan(before);
      const updated = await db.select().from(reviewCards).where(inArray(reviewCards.id, cardIds));
      expect(updated.some((card) => card.lastReviewAt?.getTime() === clock.getTime())).toBe(true);
    } finally {
      await later.close();
    }
  } finally {
    await x.close();
  }
}, 90_000);

test('the connector handles paper notes and local project evidence', async () => {
  clock = new Date('2026-01-08T12:00:00Z');
  const app = await server();
  const learner = await connect(app);
  const client = await learner.open();
  try {
    await data(client, 'start_course', { courseId: 'ml-foundations' });
    const papers = await data(client, 'read_paper');
    const paperId = papers.units.flatMap((unit: { papers: { id: string }[] }) => unit.papers)[0].id;
    const paper = await data(client, 'read_paper', { paperId });
    const key = paper.paper.questions[0].id;
    await data(client, 'save_paper_notes', {
      paperId,
      lastPage: 1,
      notes: { [key]: 'Question for my next review.' },
    });
    expect((await data(client, 'read_paper', { paperId })).progress.notes[key]).toBe(
      'Question for my next review.',
    );
    const saved = await data(client, 'submit_paper_summary', {
      paperId,
      summary: 'My reading notes on the first paper.',
    });
    expect(saved.completedAt).toBeTruthy();
    const [project] = await data(client, 'read_project');
    expect((await data(client, 'read_project', { projectId: project.id })).project.id).toBe(
      project.id,
    );
    const result = await data(client, 'submit_project', {
      project: project.id,
      version: 1,
      tests: [],
      metrics: {},
      generated_at: clock.toISOString(),
    });
    expect(result.status).toBe('in_progress');
  } finally {
    await client.close();
  }
});
