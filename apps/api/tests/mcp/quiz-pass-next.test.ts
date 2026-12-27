import { newReviewCard } from '@open-academy/engine/internal/memory/fsrs';
import { afterAll, expect, test, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { reviewCards } from '../../src/db/schema.js';
import * as privateReviews from '../../src/features/drafts/private-lesson-review.js';
import { passLessonQuiz } from './pass-lesson-quiz.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const content = loadContent('tests/fixtures/content');

afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

const series = { id: 'reading-maps', title: 'Reading maps' };

function privateLesson(title: string, position: number) {
  return {
    series: { ...series, position },
    title,
    objective: `Learn ${title}`,
    explanation: `${title} explains the idea with a short example.`,
    workedExample: 'One centimetre represents one metre.',
    questions: [
      {
        prompt: `Which option belongs to ${title}?`,
        options: ['The matching choice', 'The other choice'],
        correctIndex: 0,
        feedback: 'The first option is correct.',
      },
    ],
  };
}

async function completePrivatePass(
  client: Awaited<ReturnType<Awaited<ReturnType<typeof connect>>['open']>>,
  id: string,
) {
  const opened = await data(client, 'open_draft', { id });
  return data(client, 'answer_private_lesson', {
    id,
    revision: opened.revision,
    attempt: opened.attempt,
    option: 0,
  });
}

test('passing episode 2 of a private series points back to unfinished episode 1', async () => {
  const app = createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const learner = await connect(app);
  const client = await learner.open();
  try {
    const { tools } = await client.listTools();
    expect(tools.find((tool) => tool.name === 'save_private_lesson')?.description).toContain(
      'Build a private lesson or series on any topic',
    );
    expect(tools.find((tool) => tool.name === 'save_course_draft')?.description).toContain(
      'save_private_lesson',
    );
    expect(tools.find((tool) => tool.name === 'list_courses')?.description).toContain(
      'Browse the public catalog',
    );
    expect(client.getInstructions()).toContain('For a requested private lesson or series');
    const first = await data(client, 'save_private_lesson', {
      lesson: privateLesson('Episode 1', 1),
    });
    const second = await data(client, 'save_private_lesson', {
      lesson: privateLesson('Episode 2', 2),
    });
    const passedSecond = await completePrivatePass(client, second.id);
    expect(passedSecond).toMatchObject({
      passComplete: true,
      next: 'open_draft',
      arguments: { id: first.id },
      nextLesson: { id: first.id, title: 'Episode 1', seriesId: series.id, position: 1 },
    });
    expect(passedSecond.nextStep).toContain('Episode 1');
    expect(passedSecond.nextStep).toContain(first.id);
    expect(passedSecond.nextStep).not.toMatch(/[:—–]/);

    const passedFirst = await completePrivatePass(client, first.id);
    expect(passedFirst).toMatchObject({
      passComplete: true,
      next: null,
      nextStep: 'You finished Reading maps.',
    });
    expect(passedFirst.nextLesson).toBeUndefined();
    expect(passedFirst.nextStep).not.toMatch(/[:—–]/);
  } finally {
    await client.close();
  }
});

test('passing a catalog lesson quiz names the next uncompleted lesson', async () => {
  const pack = await content;
  const app = createApp({
    db,
    content: pack,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const learner = await connect(app);
  const client = await learner.open();
  try {
    await data(client, 'start_course', { courseId: 'fixture-course' });
    const next = await data(client, 'get_next_activity', { lessonMode: 'check' });
    const { conceptId, activityId } = next;
    expect(conceptId).toBe('vectors');
    const completed = await passLessonQuiz(db, client, pack, next);
    expect(completed.activityCompleted).toBe(true);
    expect(completed.nextLesson).toMatchObject({
      conceptId: 'derivatives',
      courseId: 'fixture-course',
    });
    expect(completed.nextLesson.title).toBeTruthy();
    expect(completed.nextStep).toContain(completed.nextLesson.title);
    expect(completed.next).toBe('get_next_activity');
    expect(completed.nextStep).not.toMatch(/[:—–]/);
    expect((await call(client, 'finish_lesson_quiz', { conceptId, activityId })).isError).not.toBe(
      true,
    );
  } finally {
    await client.close();
  }
});

test('a forgotten final answer keeps the current review ahead of the next series lesson', async () => {
  const app = createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const client = await (await connect(app)).open();
  try {
    const first = await data(client, 'save_private_lesson', {
      lesson: privateLesson('Episode 1', 1),
    });
    await data(client, 'save_private_lesson', {
      lesson: privateLesson('Episode 2', 2),
    });
    await completePrivatePass(client, first.id);
    const result = await data(client, 'answer_private_lesson', {
      ...first,
      attempt: 2,
      dontRemember: true,
    });
    expect(result).toMatchObject({
      correct: false,
      retry: false,
      passComplete: true,
      question: null,
      correctAnswer: 'The matching choice',
      feedback: 'The first option is correct.',
      next: 'open_draft',
      arguments: { id: first.id },
    });
    expect(result.nextStep).toContain('Episode 1');
    expect(result.nextStep).not.toMatch(/pass|[:—–]/i);
  } finally {
    await client.close();
  }
});

test('private passes choose the oldest due work ahead of saved series lessons', async () => {
  let now = new Date('2026-06-01T22:40:00Z');
  const app = createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
    authClock: () => now,
  });
  const learner = await connect(app);
  const client = await learner.open();
  try {
    const save = (position: number) =>
      data(client, 'save_private_lesson', {
        lesson: privateLesson(`Episode ${position}`, position),
      });
    const first = await save(1);
    await completePrivatePass(client, first.id);
    const second = await save(2);
    const third = await save(3);
    const saved = await save(4);
    now = new Date('2026-06-01T23:20:00Z');
    const privateReview = await completePrivatePass(client, second.id);
    expect(privateReview).toMatchObject({
      passComplete: true,
      next: 'open_draft',
      arguments: { id: first.id },
    });
    expect(privateReview.nextStep).toContain('Episode 1');
    expect(privateReview.nextStep).toContain(first.id);
    expect(privateReview.nextStep).toContain('open_draft');
    expect(privateReview.nextStep).not.toContain(third.id);
    const dueAt = new Date('2026-05-30T12:00:00Z');
    await db.insert(reviewCards).values({
      userId: learner.userId,
      conceptId: 'vectors',
      dimension: 'conceptual',
      fsrs: newReviewCard(dueAt),
      dueAt,
    });
    const topicReview = await completePrivatePass(client, third.id);
    expect(topicReview).toMatchObject({
      passComplete: true,
      next: 'get_next_activity',
      arguments: { reviewNow: true, reviewTopicId: 'vectors' },
    });
    expect(topicReview.nextStep).toContain('get_next_activity');
    const turn = await data(client, topicReview.next, topicReview.arguments);
    expect(turn).toMatchObject({
      stage: 'question',
      conceptId: 'vectors',
      target: { mode: 'review' },
    });
    expect(topicReview.nextStep).not.toContain(saved.id);
    expect(topicReview.nextStep).not.toMatch(/[:—]/);
  } finally {
    await client.close();
  }
});

test('a failed private review read preserves the saved pass and series guidance', async () => {
  const app = createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const client = await (await connect(app)).open();
  const lookup = vi.spyOn(privateReviews, 'duePrivateLessons');
  try {
    const save = (position: number) =>
      data(client, 'save_private_lesson', {
        lesson: privateLesson(`Episode ${position}`, position),
      });
    const first = await save(1);
    const second = await save(2);
    lookup.mockRejectedValueOnce(new Error('Review lookup failed'));
    expect(await completePrivatePass(client, first.id)).toMatchObject({
      passComplete: true,
      correct: true,
      next: 'open_draft',
      arguments: { id: second.id },
    });
    expect(lookup).toHaveBeenCalledOnce();
    expect(await data(client, 'open_draft', { id: first.id })).toMatchObject({ attempt: 2 });
    const standalone = await data(client, 'save_private_lesson', {
      lesson: { ...privateLesson('Standalone', 3), series: undefined },
    });
    lookup.mockRejectedValueOnce(new Error('Review lookup failed'));
    expect(await completePrivatePass(client, standalone.id)).toMatchObject({
      passComplete: true,
      correct: true,
      next: null,
    });
  } finally {
    lookup.mockRestore();
    await client.close();
  }
});

test('a private pass names the due skill within its diagnostic', async () => {
  const app = createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
    authClock: () => new Date('2026-06-03T12:00:00Z'),
  });
  const client = await (await connect(app)).open();
  try {
    const skills = ['name', 'follow', 'read-scale', 'apply'].map((id) => ({ id, label: id }));
    const probe = { demonstrates: 1, result: 'correct', help: 'none' };
    const { diagnosticId } = await data(client, 'save_skill_diagnostic', {
      topic: 'Maps',
      skills,
      complete: true,
      probes: skills.slice(0, 3).map(({ id }) => ({ ...probe, skillIds: [id] })),
    });
    await data(client, 'update_skill_evidence', {
      diagnosticId,
      probes: [{ ...probe, skillIds: ['read-scale'], on: '2026-06-02' }],
    });
    const saved = await data(client, 'save_private_lesson', { lesson: privateLesson('Maps', 1) });
    expect(await completePrivatePass(client, saved.id)).toMatchObject({
      passComplete: true,
      next: 'read_skill_map',
      arguments: { diagnosticId },
      nextStep: expect.stringContaining('skill read-scale'),
    });
  } finally {
    await client.close();
  }
});
