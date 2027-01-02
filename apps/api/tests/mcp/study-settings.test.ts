import { answerFor } from '@open-academy/engine/internal/simulator/support';
import { eq } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { users } from '../../src/db/schema.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const content = loadContent('content');
const server = async () =>
  createApp({ db, content: await content, demo: { ttlHours: 24 }, tutorProvider: null });
afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});
test('course progress, partial settings and saved lessons follow the authorized learner across MCP and web', async () => {
  const app = await server();
  const a = await connect(app);
  const b = await connect(app);
  const x = await a.open(),
    y = await b.open();
  try {
    const catalog = await data(x, 'get_course_progress');
    const courses = catalog.subjects.flatMap(
      (subject: { courses: Record<string, unknown>[] }) => subject.courses,
    );
    expect(new Set(courses.map((course: { id: string }) => course.id))).toEqual(
      new Set((await content).courses.map((c) => c.id)),
    );
    expect(courses[0]).toMatchObject({
      topicsDone: expect.any(Number),
      topicsTotal: expect.any(Number),
    });
    const detail = await data(x, 'get_course_progress', { courseId: courses[0].id });
    expect(detail.units[0].topics.length).toBeGreaterThan(0);
    const topic = (await content).courses.at(-1)?.units[0].concepts[0];
    const selected = await data(x, 'study_topic', { topicId: topic, lessonMode: 'check' });
    expect(selected.conceptId).toBe(topic);
    expect(
      (await data(x, 'get_next_activity', { sessionId: selected.sessionId, lessonMode: 'check' }))
        .target,
    ).toEqual(selected.target);
    const before = await data(x, 'get_study_progress', { view: 'settings' });
    const { nextStep: _nextStep, ...savedSettings } = before;
    const other = await data(y, 'get_study_progress', { view: 'settings' });
    await Promise.all([
      data(x, 'update_study_settings', { dailyMinutes: { monday: 17 } }),
      data(x, 'update_study_settings', { quizTimeMultiplier: 3, dailyMinutes: { tuesday: 29 } }),
    ]);
    const browserSettings = await (
      await app.request('/api/settings', { headers: { cookie: a.browser } })
    ).json();
    expect(browserSettings).toEqual({
      ...savedSettings,
      quizTimeMultiplier: 3,
      dailyMinutes: { ...savedSettings.dailyMinutes, monday: 17, tuesday: 29 },
    });
    expect(await data(y, 'get_study_progress', { view: 'settings' })).toEqual(other);
    for (const args of [{}, { dailyMinutes: {} }]) {
      expect(await call(x, 'update_study_settings', args)).toMatchObject({
        isError: true,
        content: [{ text: expect.stringContaining('update_study_settings {reviewsEnabled}') }],
      });
    }
    expect((await call(x, 'update_study_settings', { dailyMinutes: { monday: 0 } })).isError).toBe(
      true,
    );
    const saved = await data(x, 'save_private_lesson', {
      lesson: {
        title: 'Drawing a scale map',
        objective: 'Read a map scale',
        explanation: 'A scale relates a length on paper to a length on the ground.',
        workedExample: 'At 1:100, one centimetre represents one metre.',
        questions: [
          {
            prompt: 'At 1:100, how far does 2 cm represent?',
            options: ['2 m', '20 m'],
            correctIndex: 0,
            feedback: 'Multiply the map distance by 100.',
          },
          {
            prompt: 'At 1:100, how far does 3 cm represent?',
            options: ['3 m', '30 m'],
            correctIndex: 0,
            feedback: 'Three map centimetres represent three metres.',
          },
          {
            prompt: 'At 1:200, how far does 3 cm represent?',
            options: ['3 m', '6 m'],
            correctIndex: 1,
            feedback: 'One map centimetre represents two metres.',
          },
        ],
      },
    });
    expect((await call(y, 'open_draft', { id: saved.id })).isError).toBe(true);
    const preview = await data(x, 'open_draft', { id: saved.id });
    expect(preview.question.correctIndex).toBeUndefined();
    expect(preview.upNext).toEqual({
      title: 'Drawing a scale map',
      target: { ...saved, attempt: 2 },
      question: {
        prompt: 'At 1:100, how far does 3 cm represent?',
        options: ['3 m', '30 m'],
        choices: [
          { id: 'a', label: 'A', text: '3 m' },
          { id: 'b', label: 'B', text: '30 m' },
        ],
      },
      canPresentWhileSaving: true,
    });
    const answer = { ...saved, attempt: 1, option: 0 };
    const second = await data(x, 'answer_private_lesson', answer);
    expect(second).toMatchObject({
      target: preview.upNext.target,
      question: preview.upNext.question,
      correct: true,
      dueAt: expect.any(String),
      next: 'answer_private_lesson',
      upNext: {
        target: { ...saved, attempt: 3 },
        question: { prompt: 'At 1:200, how far does 3 cm represent?' },
      },
    });
    expect((await call(x, 'answer_private_lesson', answer)).isError).toBe(true);
    expect(await data(x, 'answer_private_lesson', { ...second.target, option: 1 })).toMatchObject({
      target: second.target,
      question: second.question,
      correct: false,
      retry: true,
    });
    expect(await data(x, 'answer_private_lesson', { ...second.target, option: 0 })).toMatchObject({
      target: second.upNext.target,
      question: second.upNext.question,
      correct: true,
    });
    expect(
      await data(x, 'answer_private_lesson', { ...second.upNext.target, option: 1 }),
    ).toMatchObject({
      correct: true,
      passComplete: true,
      next: null,
      question: null,
      upNext: null,
    });
    expect(await data(x, 'open_draft', { id: saved.id })).toMatchObject({
      attempt: 4,
      question: preview.question,
      upNext: { target: { ...saved, attempt: 5 }, question: preview.upNext.question },
    });
    expect(await data(x, 'save_course_draft', { title: 'Map reading', files: {} })).toMatchObject({
      id: expect.any(String),
    });
  } finally {
    await x.close();
    await y.close();
  }
});

test('placement answers and unknowns return the adaptive next question', async () => {
  const learner = await connect(await server());
  const client = await learner.open();
  try {
    const plan = await data(client, 'get_study_progress', { view: 'plan' });
    expect(plan.activeSessionId).toBeNull();
    const { id: placementId } = await data(client, 'start_placement', { courseId: 'maths-for-ml' });
    const question = await data(client, 'get_placement_question', { placementId });
    expect(question.exercise.prompt).toBeTruthy();
    expect(question.tutoring.mode).toBe('placement');
    const nextPlacement = await data(client, 'submit_answer', {
      target: question.target,
      answer: answerFor(await content, question.exercise.id),
    });
    expect(nextPlacement.questionNumber).toBe(2);
    expect(nextPlacement.exercise.id).not.toBe(question.exercise.id);
    expect(nextPlacement.exercise.answer).toBeUndefined();
    expect(nextPlacement).toEqual(await data(client, 'get_placement_question', { placementId }));
    const afterUnknown = await data(client, 'placement_unknown', {
      placementId,
      exerciseId: nextPlacement.exercise.id,
    });
    if (afterUnknown.complete) expect(afterUnknown.exercise).toBeUndefined();
    else
      expect(afterUnknown).toEqual(await data(client, 'get_placement_question', { placementId }));
  } finally {
    await client.close();
  }
});

test('study settings resolve day aliases before saving and reject conflicting days', async () => {
  const learner = await connect(await server());
  const client = await learner.open();
  const name = 'update_study_settings';
  try {
    const saved = await data(client, name, {
      dailyMinutes: { mon: 20, tue: 21, wed: 22, thu: 23, fri: 24, sat: 15, sun: 16 },
      reviewsEnabled: true,
    });
    const week = {
      monday: 20,
      tuesday: 21,
      wednesday: 22,
      thursday: 23,
      friday: 24,
      saturday: 15,
      sunday: 16,
    };
    expect(saved.dailyMinutes).toEqual(week);
    const updated = await data(client, name, { dailyMinutes: { TuEs: 30, WEDS: 31, Thurs: 32 } });
    expect(updated.dailyMinutes).toEqual({ ...week, tuesday: 30, wednesday: 31, thursday: 32 });
    await data(client, name, { dailyMinutes: { THUR: 33, MoN: 34 } });
    for (const dailyMinutes of [
      { monday: 11, mon: 11 },
      { THU: 12, thurs: 13 },
      { tue: 14, TUE: 15 },
    ]) {
      expect(await call(client, name, { dailyMinutes })).toMatchObject({
        isError: true,
        content: [{ text: expect.stringContaining('Multiple keys refer to the same day') }],
      });
    }
    for (const dailyMinutes of [
      { holiday: 20 },
      { mon: 20, ['__proto__']: 25 },
      { mon: 4 },
      { sat: 601 },
      { sun: 9.5 },
      { fri: '20' },
    ]) {
      expect(await call(client, name, { dailyMinutes })).toMatchObject({
        isError: true,
        content: [
          {
            text: expect.stringContaining(
              'monday, tuesday, wednesday, thursday, friday, saturday, sunday or mon, tue, wed, thu, fri, sat, sun, tues, weds, thur, thurs',
            ),
          },
        ],
      });
    }
    const [row] = await db
      .select({ prefs: users.prefs })
      .from(users)
      .where(eq(users.id, learner.userId));
    expect(row.prefs).toHaveProperty('dailyMinutes', {
      ...week,
      monday: 34,
      tuesday: 30,
      wednesday: 31,
      thursday: 33,
    });
  } finally {
    await client.close();
  }
});
