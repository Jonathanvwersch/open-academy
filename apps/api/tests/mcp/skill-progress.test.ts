import { localDateKey } from '@open-academy/engine';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { xpEvents } from '../../src/db/schema.js';
import { firstStep } from '../../src/features/public-lessons/starter-guidance.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const content = loadContent('tests/fixtures/content');
const server = async () =>
  createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });

afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

const skills = [
  { id: 'name', label: 'Name the idea' },
  { id: 'follow', label: 'Follow a step' },
  { id: 'apply', label: 'Apply it' },
  { id: 'edge', label: 'Edge cases' },
];

test('get_study_progress skills returns an empty map or the latest diagnostic when no course is active', async () => {
  const app = await server();
  const learner = await connect(app);
  const client = await learner.open();
  try {
    const empty = await call(client, 'get_study_progress', { view: 'skills' });
    expect(empty.isError).not.toBe(true);
    expect(await data(client, 'get_study_progress', { view: 'skills' })).toMatchObject({
      kind: 'empty',
      skills: [],
      nextStep: firstStep,
    });
    const emptyHttp = await app.request('/api/skills/map', {
      headers: { cookie: learner.browser },
    });
    expect(emptyHttp.status).toBe(200);
    expect(await emptyHttp.json()).toMatchObject({ kind: 'empty', skills: [] });

    const saved = await data(client, 'save_skill_diagnostic', {
      topic: 'Vectors',
      skills,
      probes: [
        { skillIds: ['name'], demonstrates: 1, result: 'unknown', help: 'none' },
        { skillIds: ['follow'], demonstrates: 2, result: 'incorrect', help: 'none' },
        { skillIds: ['edge'], demonstrates: 2, result: 'incorrect', help: 'none' },
      ],
      complete: true,
    });
    const mapped = await data(client, 'get_study_progress', { view: 'skills' });
    expect(mapped).toMatchObject({
      kind: 'diagnostic',
      diagnosticId: saved.diagnosticId,
      topic: 'Vectors',
      complete: true,
    });
    expect(mapped.nextStep).toContain('choose another starting skill');
    expect(mapped.nextStep).not.toContain('worked example');
    expect(mapped.map).toEqual(saved.map);
    expect(saved.map).toContain(
      '0 unaware · 1 heard of it · 2 can follow along · 3 can do with help\n4 can do independently · 5 can teach it / handle edge cases',
    );
    expect(saved.map).toMatch(/Edge cases.*<- current focus/);
    expect(saved.map).toMatch(/Apply it.*not checked/);
    expect(saved.guidance).toContain('choose another starting skill');
    expect(saved.guidance).not.toMatch(/worked example|[:—]/);
    const mappedHttp = await app.request('/api/skills/map', {
      headers: { cookie: learner.browser },
    });
    expect(mappedHttp.status).toBe(200);
    expect(await mappedHttp.json()).toMatchObject({
      kind: 'diagnostic',
      diagnosticId: saved.diagnosticId,
      topic: 'Vectors',
    });

    const missingId = await call(client, 'read_skill_map', {
      diagnosticId: '11111111-1111-4111-8111-111111111111',
    });
    expect(missingId.isError).toBe(true);
    expect(JSON.parse((missingId.content as { text: string }[])[0].text)).toEqual({
      error: 'Skill diagnostic not found.',
    });
    for (const selector of [
      { topic: 'ROS 2' },
      { courseId: 'fixture-course' },
      { courseId: 'nonexistent-course-xyz' },
    ]) {
      const empty = await data(client, 'read_skill_map', selector);
      expect(empty).toMatchObject({
        ...selector,
        kind: 'empty',
        map: '',
        skills: [],
        teachFirst: [],
        guidance: expect.stringContaining('save_skill_diagnostic'),
      });
    }
    const missingCourse = await app.request('/api/skills/map?courseId=nonexistent-course-xyz', {
      headers: { cookie: learner.browser },
    });
    expect(missingCourse.status).toBe(400);
    expect(await missingCourse.json()).toEqual({
      error: 'Course not found. Use list_courses to find a course ID.',
    });
  } finally {
    await client.close();
  }
});

test('skill answers contribute local days and follow-up reviews only for their learner', async () => {
  const app = await server();
  const learner = await connect(app);
  const client = await learner.open();
  const other = await (await connect(app)).open();
  const progress = (view: string) => data(client, 'get_study_progress', { view });
  const today = localDateKey(new Date(), 'Europe/London');
  function day(offset: number) {
    return new Date(Date.parse(today) + offset * 86400000).toISOString().slice(0, 10);
  }
  const probe = { skillIds: ['name'], demonstrates: 1, result: 'correct', help: 'none' };
  try {
    const { diagnosticId } = await data(client, 'save_skill_diagnostic', {
      topic: 'Vectors',
      skills,
      complete: true,
      probes: skills.slice(0, 3).map(({ id }) => ({ ...probe, skillIds: [id] })),
    });
    await data(client, 'update_skill_evidence', {
      diagnosticId,
      probes: [
        { ...probe, on: day(-2) },
        { ...probe, on: day(-1) },
      ],
    });
    expect(await progress('progress')).toMatchObject({
      streakDays: 3,
      streak: { current: 3, longest: 3, todayComplete: true },
      studyTimeHours: 0,
    });
    expect(await progress('plan')).toMatchObject({ dueReviews: 1 });
    expect(await progress('reviews')).toMatchObject({
      dueNow: 1,
      next: 'read_skill_map',
      arguments: { diagnosticId },
      nextStep: expect.stringContaining('skill name'),
      skillReviews: {
        practiced: 2,
        completed: 1,
        dueNow: 1,
        queue: [
          { diagnosticId, skillId: 'name', title: 'Name the idea', dueOn: today, due: true },
          { diagnosticId, skillId: 'apply', dueOn: day(1), due: false },
        ],
      },
    });
    expect(await data(other, 'get_study_progress', { view: 'progress' })).toMatchObject({
      streakDays: 0,
    });
    const isolated = await data(other, 'get_study_progress', { view: 'reviews' });
    expect(isolated.dueNow).toBe(0);
    expect(isolated.skillReviews).toBeUndefined();

    await data(client, 'update_skill_evidence', {
      diagnosticId,
      probes: [
        { ...probe, phase: 'review' },
        { ...probe, skillIds: ['apply'] },
      ],
    });
    expect(await progress('reviews')).toMatchObject({
      dueNow: 0,
      skillReviews: { completed: 2, queue: [{ skillId: 'apply', dueOn: day(1), due: false }] },
      upcoming: expect.arrayContaining([{ date: day(1), count: 1 }]),
    });
    expect(await progress('plan')).toMatchObject({ dueReviews: 0 });
    for (const localDate of [day(-3), day(-1)]) {
      await db.insert(xpEvents).values({
        userId: learner.userId,
        kind: 'activity',
        sourceKey: localDate,
        amount: 15,
        localDate,
      });
    }
    const mixed = await progress('progress');
    expect(mixed).toMatchObject({
      streakDays: 4,
      streak: { longest: 4, activeDays: 4, lastActiveDate: today },
      studyTimeHours: 0.5,
    });
    expect(mixed.streak.days.filter((d: { complete: boolean }) => d.complete)).toHaveLength(4);
  } finally {
    await Promise.all([client.close(), other.close()]);
  }
});

test('resuming a topic in two chats cannot replace an acknowledged diagnostic answer', async () => {
  const learner = await connect(await server());
  const first = await learner.open();
  const second = await learner.open();
  try {
    const topic = 'Vectors';
    const probe = { skillIds: ['name'], demonstrates: 1, result: 'correct', help: 'none' };
    const { diagnosticId } = await data(first, 'save_skill_diagnostic', {
      topic,
      skills,
      probes: [probe],
    });
    const snapshot = await data(second, 'read_skill_map', { topic });
    const accepted = [probe, { ...probe, skillIds: ['follow'] }];
    const save = { topic, diagnosticId, probes: accepted };
    await data(first, 'save_skill_diagnostic', save);
    const next = { ...probe, skillIds: ['apply'] };
    for (const probes of [snapshot.probes, [...snapshot.probes, next]]) {
      const stale = await call(second, 'save_skill_diagnostic', { topic, diagnosticId, probes });
      expect(stale.isError).toBe(true);
      expect(stale.content).toMatchObject([{ text: expect.stringContaining('read_skill_map') }]);
    }
    const current = await data(second, 'read_skill_map', { topic });
    expect(current.probes).toEqual(accepted);
    const resumed = await data(second, 'save_skill_diagnostic', {
      topic,
      diagnosticId,
      probes: [...current.probes, next],
    });
    expect(resumed.probes).toEqual([...accepted, next]);
  } finally {
    await Promise.all([first.close(), second.close()]);
  }
});

test('paused evidence preserves existing dates and does not create new skill reviews', async () => {
  const client = await (await connect(await server())).open();
  const probe = { skillIds: ['name'], demonstrates: 1, result: 'correct', help: 'none' };
  const reviews = () => data(client, 'get_study_progress', { view: 'reviews' });
  try {
    const { diagnosticId } = await data(client, 'save_skill_diagnostic', {
      topic: 'Vectors',
      skills,
      complete: true,
      probes: skills.slice(0, 3).map(({ id }) => ({ ...probe, skillIds: [id] })),
    });
    const pending = (await reviews()).skillReviews.queue;
    expect(pending).toMatchObject([{ skillId: 'apply' }]);
    await data(client, 'update_study_settings', { reviewsEnabled: false });
    await data(client, 'update_skill_evidence', { diagnosticId, probes: [probe] });
    expect((await reviews()).skillReviews).toBeUndefined();
    await data(client, 'update_study_settings', { reviewsEnabled: true });
    expect((await reviews()).skillReviews.queue).toEqual(pending);
    await data(client, 'update_skill_evidence', {
      diagnosticId,
      probes: [{ ...probe, skillIds: ['edge'] }],
    });
    expect(
      (await reviews()).skillReviews.queue.map((item: { skillId: string }) => item.skillId).sort(),
    ).toEqual(['apply', 'edge']);
  } finally {
    await client.close();
  }
});
