import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { createDb } from '../../src/db/client.js';
import { users } from '../../src/db/schema.js';
import { createTestGoogle, signInWithTestGoogle } from '../auth/google-fixture.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

function lessonQuestions(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    prompt: `How far does a ${index + 2} cm line represent?`,
    options: [`${index + 2} m`, `${(index + 2) * 10} m`],
    correctIndex: 0,
    feedback: 'Multiply by 100, then convert centimetres to metres.',
  }));
}

test.each([3, 4, 5, 6])(
  'save_private_lesson with %s questions can build and export a course',
  async (count) => {
    const subject = randomUUID();
    const google = await createTestGoogle();
    const app = createApp({ db, auth: google.auth, demo: { ttlHours: 24 }, tutorProvider: null });
    const cookie = await signInWithTestGoogle(app, google, subject);
    const author = await connect(app, 'allow', cookie);
    const client = await author.open();
    try {
      const lesson = await data(client, 'save_private_lesson', {
        lesson: {
          title: 'Scale drawings',
          objective: 'Convert a distance on a plan to a real distance.',
          explanation:
            'At a scale of 1:100, every centimetre on the plan represents 100 centimetres in the room.',
          workedExample: 'A 3 cm line represents 300 cm, or 3 m.',
          questions: lessonQuestions(count),
        },
      });
      const draft = await data(client, 'build_from_lesson', lesson);
      const exported = await call(client, 'export_course', draft);
      const text = JSON.stringify(exported.content);
      expect(exported.isError).not.toBe(true);
      expect(text).not.toContain('check block references missing exercise');
      expect(text).not.toContain('reviews need at least 5');
      expect(text).not.toContain('authored concept has no review-eligible exercise');
      const files = (exported.structuredContent as { data: { files: Record<string, string> } }).data
        .files;
      const lessonPath = Object.keys(files).find((path) => path.startsWith('lessons/'));
      const exercisesPath = Object.keys(files).find((path) => path.startsWith('exercises/'));
      if (!lessonPath || !exercisesPath) throw new Error('The exported pack needs lesson files.');
      const teaching = JSON.parse(files[lessonPath]);
      const exercises = JSON.parse(files[exercisesPath]).exercises as {
        id: string;
        type: string;
        role: string;
        lesson_only?: boolean;
      }[];
      expect(teaching.final).toMatch(/-final$/);
      expect(exercises.some((exercise) => exercise.id === teaching.final)).toBe(true);
      expect(
        exercises.some((exercise) => exercise.role === 'core' || exercise.role === 'review'),
      ).toBe(true);
      expect(
        exercises.filter(
          (exercise) =>
            ['review', 'core', 'practice', 'transfer', 'basics'].includes(exercise.role) &&
            !exercise.lesson_only,
        ).length,
      ).toBeGreaterThanOrEqual(5);
    } finally {
      await client.close();
      await db.delete(users).where(eq(users.googleSubject, subject));
    }
  },
  60000,
);

test('build and export only owned lessons in numeric series order', async () => {
  const google = await createTestGoogle();
  const app = createApp({ db, auth: google.auth, demo: { ttlHours: 24 }, tutorProvider: null });
  const owner = await (await connect(app)).open();
  const other = await (await connect(app)).open();
  const seriesId = 'scale-series';
  const save = (client: typeof owner, position: number, id = seriesId) =>
    data(client, 'save_private_lesson', {
      lesson: {
        title: 'Distance',
        series: { id, title: 'Scale drawings', position },
        objective: 'Convert a plan distance into metres.',
        explanation: 'Each centimetre represents a metre.',
        workedExample: 'A line of 3 cm represents 3 m.',
        questions: lessonQuestions(position === 2 ? 4 : 3),
      },
    });
  try {
    const last = await save(owner, 10);
    const middle = await save(owner, 2);
    const first = await save(owner, 1);
    const third = await save(owner, 3);
    await save(owner, 1, 'different');
    await save(other, 1);
    await save(other, 2, 'other-only');
    for (const id of ['other-only', 'missing']) {
      const result = await call(owner, 'build_from_lesson', { seriesId: id });
      expect(result.isError).toBe(true);
      expect(result.content).toEqual([
        { type: 'text', text: 'No private lessons found for this series.' },
      ]);
    }
    for (const args of [{}, { lessonId: first.id, seriesId }, { ...first, seriesId }]) {
      const result = await call(owner, 'build_from_lesson', args);
      expect(result.isError).toBe(true);
      expect(JSON.stringify(result.content)).toContain(
        'Provide exactly one of lessonId or seriesId.',
      );
    }
    const draft = await data(owner, 'build_from_lesson', { seriesId });
    expect(draft).toMatchObject({ seriesId, lessonCount: 4, revision: 1 });
    const { files, title } = await data(owner, 'export_course', draft);
    expect(title).toBe('Scale drawings');
    const paths = Object.keys(files).filter((path) => path.startsWith('courses/'));
    expect(paths).toHaveLength(1);
    const topics = [first, middle, third, last].map((row) => `topic-${row.id}`);
    expect(JSON.parse(files[paths[0]]).units[0].concepts).toEqual(topics);
    expect(Object.keys(files).filter((path) => path.startsWith('lessons/'))).toHaveLength(4);
    for (const topic of topics) {
      expect(JSON.parse(files[`lessons/${topic}.yaml`]).final).toBe(`${topic}-final`);
      expect(JSON.parse(files[`exercises/${topic}.yaml`]).exercises[0].id).toBe(`${topic}-q1`);
    }
    const single = await data(owner, 'build_from_lesson', { lessonId: first.id });
    const exported = await data(owner, 'export_course', single);
    expect(JSON.parse(exported.files['concepts/main.yaml']).concepts).toHaveLength(1);
    expect((await call(owner, 'build_from_lesson', { ...first, revision: 2 })).isError).toBe(true);
  } finally {
    await owner.close();
    await other.close();
  }
}, 60000);

function seriesLesson(position: number) {
  return {
    title: 'Distance',
    series: { id: 'scale', title: 'Scale drawings', position },
    objective: 'Convert a plan distance into metres.',
    explanation: 'Each centimetre represents a metre.',
    workedExample: 'A line of 3 cm represents 3 m.',
    questions: lessonQuestions(3),
  };
}

test('oversized series return a draft limit error without saving a course', async () => {
  const app = createApp({ db, demo: { ttlHours: 24 }, tutorProvider: null });
  const client = await (await connect(app)).open();
  try {
    // Each exercise includes the feedback in its solution and all eight options.
    const questions = lessonQuestions(20).map((question) => ({
      ...question,
      options: Array.from({ length: 8 }, (_, i) => String(i + 1)),
      feedback: 'Use the scale. '.repeat(130),
    }));
    for (const position of [1, 2, 3]) {
      await data(client, 'save_private_lesson', {
        lesson: { ...seriesLesson(position), questions },
      });
    }
    const result = await call(client, 'build_from_lesson', { seriesId: 'scale' });
    expect(result.isError).toBe(true);
    expect(result.content).toEqual([
      {
        type: 'text',
        text: 'Course exceeds the hosted draft limit of 300 files or 1,000,000 characters.',
      },
    ]);
    expect(await data(client, 'list_drafts')).toHaveLength(3);
  } finally {
    await client.close();
  }
});

test('series use current skill evidence for every lesson sharing a diagnostic', async () => {
  const app = createApp({ db, demo: { ttlHours: 24 }, tutorProvider: null });
  const client = await (await connect(app)).open();
  try {
    const { diagnosticId } = await data(client, 'save_skill_diagnostic', {
      topic: 'Scale drawings',
      skills: [
        { id: 'measure', label: 'Measure lines' },
        { id: 'convert', label: 'Convert units' },
        { id: 'draw', label: 'Draw plans' },
        { id: 'read', label: 'Read scales' },
      ],
      probes: [{ skillIds: ['measure'], demonstrates: 2, result: 'incorrect', help: 'none' }],
      complete: true,
    });
    for (const position of [1, 2]) {
      await data(client, 'save_private_lesson', {
        lesson: { ...seriesLesson(position), diagnosticId },
      });
    }
    await data(client, 'update_skill_evidence', {
      diagnosticId,
      probes: [
        { skillIds: ['measure'], demonstrates: 4, result: 'correct', help: 'none' },
        {
          skillIds: ['measure'],
          demonstrates: 4,
          result: 'correct',
          help: 'none',
          phase: 'review',
          spaced: true,
        },
      ],
    });
    const draft = await data(client, 'build_from_lesson', { seriesId: 'scale' });
    const { files } = await data(client, 'export_course', draft);
    const path = Object.keys(files).find((key) => key.startsWith('courses/'));
    if (!path) throw new Error('Missing course file.');
    const course = JSON.parse(files[path]);
    expect(course.entrySkills).toEqual([{ skill: 'Measure lines (4/5)' }]);
    expect(course.description.match(/Measure lines \(4\/5\)/g)).toHaveLength(2);
  } finally {
    await client.close();
  }
});
