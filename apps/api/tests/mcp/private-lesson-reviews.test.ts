import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const content = loadContent('tests/fixtures/content');
afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

const lessonBody = {
  title: 'Episode 1',
  objective: 'Read a map scale',
  explanation: 'A scale relates a length on paper to a length on the ground.',
  workedExample: 'At 1:100, one centimetre represents one metre.',
  questions: [
    {
      prompt: 'At 1:100, how far does 2 cm represent?',
      options: ['2 m', '20 m', '200 m', '2 km'],
      correctIndex: 0,
      feedback: 'Multiply the map distance by 100.',
    },
  ],
};

function textOf(result: { content: unknown }) {
  const content = result.content as { text?: string }[];
  return content[0]?.text ?? '';
}

test('invalid option indexes and skill IDs retain their corrections', async () => {
  const app = createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const client = await (await connect(app)).open();
  try {
    const invalidLesson = await call(client, 'save_private_lesson', {
      lesson: {
        ...lessonBody,
        title: 'x'.repeat(161),
        questions: [
          { ...lessonBody.questions[0], correctIndex: 4 },
          { ...lessonBody.questions[0], feedback: undefined },
        ],
        'secret:field—name': 'sensitive-value',
      },
    });
    expect(invalidLesson.isError).toBe(true);
    expect(textOf(invalidLesson)).toMatch(/lesson.title.*160 characters/);
    expect(textOf(invalidLesson)).toContain('lesson.questions.1.feedback');
    expect(textOf(invalidLesson)).not.toMatch(
      /secret|private$|[:—]|Invalid input|validation error/,
    );
    expect(textOf(invalidLesson)).toMatch(/correctIndex.*zero.*save_private_lesson/);
    const invalidLink = await call(client, 'save_private_lesson', {
      lesson: { ...lessonBody, diagnosticId: 'secret:diagnostic' },
    });
    expect(invalidLink.isError).toBe(true);
    expect(textOf(invalidLink)).toMatch(/Check lesson.diagnosticId.*UUID.*save_private_lesson/);
    expect(textOf(invalidLink)).not.toMatch(/secret|[:—]/);
    const invalidProbe = await call(client, 'update_skill_evidence', {
      diagnosticId: crypto.randomUUID(),
      probes: [{ skillIds: ['Bad ID'], demonstrates: 1, result: 'correct', help: 'none' }],
    });
    expect(invalidProbe.isError).toBe(true);
    expect(textOf(invalidProbe)).toMatch(/kebab-case.*skillIds.*update_skill_evidence/);
  } finally {
    await client.close();
  }
});

test('missed private lesson answers stay on the question and are due the next morning', async () => {
  let now = new Date('2026-06-01T22:40:00Z');
  const app = createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
    authClock: () => now,
  });
  const owner = await connect(app);
  const other = await connect(app);
  const client = await owner.open();
  const stranger = await other.open();
  try {
    const saved = await data(client, 'save_private_lesson', { lesson: lessonBody });
    const result = await call(client, 'answer_private_lesson', {
      ...saved,
      attempt: 1,
      option: 'B',
    });
    const explanation = lessonBody.questions[0].feedback;
    expect(JSON.stringify(result)).not.toContain(explanation);
    expect(JSON.stringify(result)).not.toContain('correctIndex');
    const firstMiss = JSON.parse(textOf(result));
    expect(firstMiss).toMatchObject({
      title: lessonBody.title,
      correct: false,
      retry: true,
      attempt: 1,
    });
    expect(firstMiss.feedback).toContain('try again');
    expect(firstMiss.question.prompt).toBe(lessonBody.questions[0].prompt);

    now = new Date('2026-06-01T22:40:05Z');
    const secondMiss = await data(client, 'answer_private_lesson', {
      ...saved,
      attempt: 1,
      option: 'C',
    });
    expect(JSON.stringify(secondMiss)).not.toContain(explanation);
    expect(secondMiss).toMatchObject({ correct: false, retry: true, attempt: 1 });

    now = new Date('2026-06-01T22:40:10Z');
    const thirdMiss = await data(client, 'answer_private_lesson', {
      ...saved,
      attempt: 1,
      option: 'D',
    });
    expect(JSON.stringify(thirdMiss)).not.toContain(explanation);
    expect(thirdMiss).toMatchObject({ correct: false, retry: true, attempt: 1 });

    now = new Date('2026-06-01T22:40:15Z');
    const recovered = await data(client, 'answer_private_lesson', {
      ...saved,
      attempt: 1,
      option: 'A',
    });
    expect(recovered).toMatchObject({
      title: lessonBody.title,
      correct: true,
      passComplete: true,
      feedback: explanation,
    });
    expect(new Date(recovered.dueAt).getTime()).toBeGreaterThan(now.getTime());

    const sameEvening = await data(client, 'get_study_progress', { view: 'plan' });
    expect(sameEvening.privateLessons ?? []).toEqual([]);

    now = new Date('2026-06-01T23:20:00Z');
    const nextMorning = await data(client, 'get_study_progress', { view: 'plan' });
    expect(nextMorning.privateLessons).toEqual([
      expect.objectContaining({ id: saved.id, title: 'Episode 1', next: 'open_draft' }),
    ]);
    expect(nextMorning.dueReviews).toBeGreaterThanOrEqual(1);

    expect((await call(stranger, 'open_draft', { id: saved.id })).isError).toBe(true);
    expect(
      (
        await call(stranger, 'answer_private_lesson', {
          ...saved,
          attempt: 2,
          option: 'A',
        })
      ).isError,
    ).toBe(true);
    const strangerPlan = await data(stranger, 'get_study_progress', { view: 'plan' });
    expect(strangerPlan.privateLessons ?? []).toEqual([]);
  } finally {
    await client.close();
    await stranger.close();
  }
});

test('save_skill_diagnostic returns field-level errors for invalid input', async () => {
  const app = createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const client = await (await connect(app)).open();
  try {
    const missing = await call(client, 'save_skill_diagnostic', {});
    expect(missing.isError).toBe(true);
    expect(textOf(missing)).toContain('topic is required');
    expect(textOf(missing)).not.toContain('Each answer needs help');
    expect(textOf(missing).length).toBeLessThan(280);

    const badId = await call(client, 'save_skill_diagnostic', {
      topic: 'Vectors',
      skills: [
        { id: 'Edge cases', label: 'Edge' },
        { id: 'follow', label: 'Follow' },
        { id: 'apply', label: 'Apply' },
        { id: 'edge', label: 'Edge' },
      ],
    });
    expect(badId.isError).toBe(true);
    expect(textOf(badId)).toContain('skills.0.id');
    expect(textOf(badId)).toMatch(/kebab-case/i);
    expect(textOf(badId)).not.toContain('A hint caps a rise');
  } finally {
    await client.close();
  }
});

test('private review lapses reveal feedback once, stay due and advance without a retry', async () => {
  const now = new Date('2026-06-02T12:00:00Z');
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
    const answer = (input: Record<string, unknown>) =>
      call(client, 'answer_private_lesson', { ...saved, ...input });
    expect((await answer({ attempt: 1, dontRemember: true })).isError).toBe(true);
    await data(client, 'answer_private_lesson', { ...saved, attempt: 1, option: 'A' });
    const review = await data(client, 'open_draft', { id: saved.id });
    expect(review.tutoring).toMatchObject({
      mode: 'review',
      guidance: expect.stringContaining('dontRemember'),
    });
    expect((await answer({ attempt: 2 })).isError).toBe(true);
    expect((await answer({ attempt: 2, option: 0, dontRemember: true })).isError).toBe(true);
    const result = await data(client, 'answer_private_lesson', {
      ...saved,
      attempt: 2,
      dontRemember: true,
    });
    expect(result).toMatchObject({
      correct: false,
      retry: false,
      passComplete: true,
      question: null,
      correctAnswer: '2 m',
      feedback: lessonBody.questions[0].feedback,
      dueAt: now.toISOString(),
    });
    expect((await answer({ attempt: 2, dontRemember: true })).isError).toBe(true);
  } finally {
    await client.close();
  }
});

test('a later correct answer keeps a forgotten question due until a clean review pass', async () => {
  let now = new Date('2026-06-02T12:00:00Z');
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
    const saved = await data(client, 'save_private_lesson', {
      lesson: {
        ...lessonBody,
        questions: [
          ...lessonBody.questions,
          {
            prompt: 'How many metres does 3 cm represent at the same scale?',
            options: ['3 m', '30 m'],
            correctIndex: 0,
            feedback: 'Three centimetres represent three metres.',
          },
        ],
      },
    });
    const answer = (attempt: number, input: { option: string } | { dontRemember: true }) =>
      data(client, 'answer_private_lesson', { ...saved, attempt, ...input });
    await answer(1, { option: 'A' });
    await answer(2, { option: 'A' });
    const review = await data(client, 'open_draft', { id: saved.id });
    expect(review).toMatchObject({ title: lessonBody.title, upNext: { title: lessonBody.title } });
    const lapse = await answer(3, { dontRemember: true });
    expect(lapse).toMatchObject({
      title: lessonBody.title,
      correct: false,
      retry: false,
      target: { attempt: 4 },
      dueAt: now.toISOString(),
    });
    now = new Date('2026-06-02T12:05:00Z');
    const resumed = await data(client, 'open_draft', { id: saved.id });
    const result = await answer(resumed.attempt, { option: 'A' });
    expect(result).toMatchObject({ correct: true, passComplete: true, dueAt: lapse.dueAt });
    const plan = await data(client, 'get_study_progress', { view: 'plan' });
    expect(plan.privateLessons).toContainEqual(expect.objectContaining({ id: saved.id }));
    await answer(5, { option: 'A' });
    const clean = await answer(6, { option: 'A' });
    expect(new Date(clean.dueAt).getTime()).toBeGreaterThan(now.getTime());
    expect(
      (await data(client, 'get_study_progress', { view: 'plan' })).privateLessons ?? [],
    ).toEqual([]);
  } finally {
    await client.close();
  }
});
