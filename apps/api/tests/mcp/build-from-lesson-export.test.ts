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
