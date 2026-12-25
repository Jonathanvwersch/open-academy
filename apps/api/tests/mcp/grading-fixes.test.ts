import {
  activityRow,
  sessionRow,
} from '@open-academy/engine/internal/store/learner-store.contract';
import { eq } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { attempts, sessionActivities, studySessions } from '../../src/db/schema.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const content = loadContent('tests/fixtures/content');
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

function textOf(result: { content: unknown }) {
  const content = result.content as { text?: string }[];
  return content[0]?.text ?? '';
}

test('skill evidence accepts on, spaced and phase, and a later local day can raise a level', async () => {
  let now = new Date('2026-06-01T22:40:00Z');
  const app = createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
    authClock: () => now,
  });
  const client = await (await connect(app)).open();
  try {
    const rejected = await call(client, 'save_skill_diagnostic', {
      topic: 'Vectors',
      skills: [{ id: 'Edge cases', label: 'Edge' }, ...skills.slice(1)],
    });
    expect(rejected.isError).toBe(true);
    expect(textOf(rejected)).toMatch(/kebab-case/i);

    const partial = await data(client, 'save_skill_diagnostic', {
      topic: 'Vectors',
      skills,
      probes: [{ skillIds: ['name'], demonstrates: 1, result: 'correct', help: 'none' }],
    });
    const early = await call(client, 'update_skill_evidence', {
      diagnosticId: partial.diagnosticId,
      probes: [
        { skillIds: ['edge'], demonstrates: 4, result: 'correct', help: 'none', on: '2026-06-02' },
      ],
    });
    expect(early.isError).toBe(true);
    expect(textOf(early)).toContain('Partial skill map');
    expect(textOf(early)).toContain('name');

    const saved = await data(client, 'save_skill_diagnostic', {
      topic: 'Vectors',
      diagnosticId: partial.diagnosticId,
      probes: [
        { skillIds: ['name'], demonstrates: 1, result: 'correct', help: 'none' },
        { skillIds: ['follow'], demonstrates: 2, result: 'incorrect', help: 'none' },
        { skillIds: ['edge'], demonstrates: 2, result: 'incorrect', help: 'none' },
      ],
      complete: true,
    });
    const first = await data(client, 'update_skill_evidence', {
      diagnosticId: saved.diagnosticId,
      probes: [{ skillIds: ['edge'], demonstrates: 4, result: 'correct', help: 'none' }],
    });
    expect(first.skills.find((skill: { id: string }) => skill.id === 'edge').level).toBe(1);
    now = new Date('2026-06-01T23:20:00Z');
    const raised = await data(client, 'update_skill_evidence', {
      diagnosticId: saved.diagnosticId,
      probes: [
        {
          skillIds: ['edge'],
          demonstrates: 4,
          result: 'correct',
          help: 'none',
          phase: 'review',
          spaced: true,
        },
      ],
    });
    expect(raised.skills.find((skill: { id: string }) => skill.id === 'edge').level).toBe(4);
  } finally {
    await client.close();
  }
});

test('submit_answer rejects a display label and grades the option id', async () => {
  const app = createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const learner = await connect(app);
  const [session] = await db
    .insert(studySessions)
    .values({ ...sessionRow(new Date()), userId: learner.userId })
    .returning();
  const [activity] = await db
    .insert(sessionActivities)
    .values({
      ...activityRow(0, {
        kind: 'review',
        reason: {},
        conceptId: null,
        status: 'in_progress',
        exerciseIds: ['sl-check-target'],
      }),
      sessionId: session.id,
    })
    .returning();
  const client = await learner.open();
  try {
    const review = await data(client, 'get_next_activity', { sessionId: session.id });
    const label = await call(client, 'submit_answer', { target: review.target, answer: 'A' });
    expect(label.isError).toBe(true);
    expect(textOf(label)).toContain('Valid option ids:');
    expect(textOf(label)).toContain('Pass each option');
    const shown = await call(client, 'submit_answer', { target: review.target, answer: '1' });
    expect(shown.isError).toBe(true);
    expect(textOf(shown)).toContain('display label');
    expect(
      await db.select().from(attempts).where(eq(attempts.activityId, activity.id)),
    ).toHaveLength(0);
    const graded = await data(client, 'submit_answer', { target: review.target, answer: 'a' });
    expect(graded.status).toBe('graded');

    const lesson = await data(client, 'study_topic', { topicId: 'vectors', lessonMode: 'check' });
    const lessonLabel = await call(client, 'submit_answer', {
      target: lesson.target,
      answer: lesson.question.options[0].label,
    });
    expect(lessonLabel.isError).toBe(true);
    expect(textOf(lessonLabel)).toContain(lesson.question.options[0].id);
    const lessonId = await data(client, 'submit_answer', {
      target: lesson.target,
      answer: lesson.question.options[0].id,
    });
    expect(lessonId.correct === 0 || lessonId.correct === 1).toBe(true);
  } finally {
    await client.close();
  }
});

const lessonBody = {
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
  ],
};

test('private lessons accept letters, keep review progress, and show due reviews', async () => {
  let now = new Date('2026-06-01T22:40:00Z');
  const app = createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
    authClock: () => now,
  });
  const client = await (await connect(app)).open();
  try {
    const saved = await data(client, 'save_private_lesson', { lesson: lessonBody });
    const invalid = await call(client, 'answer_private_lesson', {
      ...saved,
      attempt: 1,
      option: 'E',
    });
    expect(invalid.isError).toBe(true);
    expect(textOf(invalid)).toContain('id (a, b)');
    const right = await data(client, 'answer_private_lesson', {
      ...saved,
      attempt: 1,
      option: 'A',
    });
    expect(right.correct).toBe(true);
    const wrong = await data(client, 'answer_private_lesson', { ...right.target, option: 'b' });
    expect(wrong).toMatchObject({
      correct: false,
      retry: true,
      dueAt: expect.any(String),
      feedback: expect.stringContaining('try again'),
    });
    expect(wrong.target).toEqual(right.target);

    const revised = await data(client, 'save_private_lesson', {
      existing: saved,
      lesson: { ...lessonBody, title: 'Drawing a revised scale map' },
    });
    const reopened = await data(client, 'open_draft', { id: revised.id });
    expect(reopened).toMatchObject({
      title: 'Drawing a revised scale map',
      attempt: 2,
      dueAt: wrong.dueAt,
      revision: revised.revision,
    });

    const reviews = await data(client, 'get_study_progress', { view: 'reviews' });
    expect(reviews.privateLessons).toEqual([
      expect.objectContaining({
        id: saved.id,
        title: 'Drawing a revised scale map',
        overdue: false,
      }),
    ]);
    expect(reviews.dueNow).toBeGreaterThanOrEqual(1);
    expect(reviews.nextStep).not.toContain('Nothing is due for review');
    expect(reviews.nextStep).toContain('open_draft');
    now = new Date('2026-06-01T23:20:00Z');
    const plan = await data(client, 'get_study_progress', { view: 'plan' });
    expect(plan.privateLessons).toEqual([
      expect.objectContaining({ id: saved.id, overdue: true, next: 'open_draft' }),
    ]);
    expect(plan.dueReviews).toBeGreaterThanOrEqual(1);
    expect(plan.nextStep).toContain('open_draft');

    const later = await data(client, 'save_private_lesson', {
      lesson: { ...lessonBody, title: 'A later map review' },
    });
    const held = await data(client, 'answer_private_lesson', { ...later, attempt: 1, option: 'A' });
    expect(held.correct).toBe(true);
    const still = await data(client, 'get_study_progress', { view: 'reviews' });
    expect(still.privateLessons.map((lesson: { id: string }) => lesson.id)).toEqual([saved.id]);
  } finally {
    await client.close();
  }
});
