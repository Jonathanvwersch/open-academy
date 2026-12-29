import { randomUUID } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { studySessions, users } from '../../src/db/schema.js';
import { createTestGoogle, signInWithTestGoogle } from '../auth/google-fixture.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const google = createTestGoogle();
const content = loadContent('content');
const subjects: string[] = [];
afterAll(async () => {
  await removeTestConnections(db);
  await db.delete(users).where(inArray(users.googleSubject, subjects));
  await db.$client.end();
});

test.each([true, false])(
  'topic first with Google signed in %s',
  async (signedIn) => {
    const app = createApp({
      db,
      auth: (await google).auth,
      content: await content,
      demo: { ttlHours: 24 },
      tutorProvider: null,
    });
    const subject = randomUUID();
    subjects.push(subject);
    const login = async (cookie = '') => signInWithTestGoogle(app, await google, subject, cookie);
    const session = await connect(app, 'allow', signedIn ? await login() : '');
    const client = await session.open();
    try {
      const started = async (args: Record<string, string>) => {
        const result = await call(client, 'get_started', args);
        expect(result.isError, JSON.stringify(result.content)).not.toBe(true);
        return result.structuredContent as Record<string, unknown>;
      };
      expect(await started({ intent: 'learn' })).toMatchObject({
        script: expect.stringMatching(/What would you like to learn.*Backpropagation/),
      });
      expect(await started({ topic: 'ROS 2', intent: 'create' })).toMatchObject({
        script: expect.stringContaining('read_course_authoring_guide'),
      });
      expect(await started({ topic: 'ROS 2' })).toMatchObject({
        script: expect.stringMatching(/explanation.*one easy question.*ROS 2.*starterAnswer/),
      });
      const empty = await data(client, 'read_skill_map', { topic: 'ROS 2' });
      expect(empty).toMatchObject({
        kind: 'empty',
        topic: 'ROS 2',
        guidance: expect.stringContaining('get_started'),
      });
      expect(empty.guidance).not.toMatch(/what would you like|what the learner wants/i);
      const browse = await started({ intent: 'browse', topic: 'backpropagation' });
      const search = await data(client, 'list_lessons', { query: 'backpropagation' });
      expect(browse.lessons).toEqual(search.lessons);
      expect(browse.courses).toEqual(search.courses);
      expect(search.learning).toContain('get_started');
      expect(await started({ topic: 'reinforcement-learning' })).toMatchObject({
        conceptId: 'mdp',
      });
      const python = await started({ topic: 'Python' });
      expect(python.script).toContain('basic Python');
      expect(python).not.toHaveProperty('target');
      const first = await started({ topic: 'backpropagation' });
      expect(first).toMatchObject({
        explanation: expect.stringContaining('Backpropagation'),
        question: { prompt: 'What does backpropagation calculate?' },
        target: { kind: 'starter_lesson', conceptId: 'backpropagation' },
      });
      expect(JSON.stringify(first)).not.toContain('"correct"');
      const starter = first.target as Record<string, string>;
      const rejectPreview = async (target: unknown) => {
        expect((await call(client, 'submit_answer', { target, answer: 'a' })).isError).toBe(true);
      };
      await rejectPreview({ ...starter, exerciseId: 'stale' });
      const grade = await data(client, 'submit_answer', { target: first.target, answer: 'a' });
      expect(grade).toMatchObject({
        correct: 1,
        sessionId: expect.any(String),
        reviewDisclosure: expect.stringContaining('stop reviews'),
        reviewSummary: { count: 1, due: false },
      });
      if (grade.next === 'submit_answer') expect(grade.target.sessionId).toBe(grade.sessionId);
      else expect(grade.arguments).toEqual({ sessionId: grade.sessionId });
      const resume = await started({ topic: 'backpropagation' });
      expect(resume).toMatchObject({
        next: 'study_topic',
        arguments: { topicId: 'backpropagation' },
      });
      expect(resume).not.toHaveProperty('target');
      await rejectPreview(starter);
      const resumed = await data(client, 'get_study_progress');
      expect(resumed).toMatchObject({
        nextStep: expect.stringContaining('Resume'),
        next: 'get_next_activity',
        arguments: { sessionId: grade.sessionId },
      });
      const skills = ['nodes', 'topics', 'messages', 'services'].map((id) => ({ id, label: id }));
      expect(
        (
          await call(client, 'save_skill_diagnostic', {
            topic: 'ROS 2',
            skills,
            starterAnswer: { skillId: 'unlisted', help: 'none', result: 'correct' },
          })
        ).isError,
      ).toBe(true);

      const saved = await data(client, 'save_skill_diagnostic', {
        topic: 'ROS 2',
        skills,
        starterAnswer: { skillId: 'nodes', help: 'explanation', result: 'correct' },
      });
      expect(saved).toMatchObject({ phase: 'teaching', questionsAsked: 0 });
      const deck = await started({ topic: 'Spanish', intent: 'quiz' });
      expect(deck).not.toHaveProperty('explanation');
      expect(deck).toMatchObject({ target: { kind: 'starter_card' } });
      await data(client, 'submit_answer', { target: deck.target, answer: 'hola' });
      expect(await started({ topic: 'Spanish' })).toMatchObject({
        next: 'get_next_activity',
        arguments: { deckId: expect.any(String) },
      });
      if (signedIn) {
        expect(await data(client, 'end_session', { sessionId: grade.sessionId })).toMatchObject({
          reviewInstruction: expect.stringContaining('Tell the learner'),
          reviewSummary: { count: expect.any(Number) },
        });
        const other = await data(client, 'study_topic', { topicId: 'mdp' });
        const [row] = await db
          .select()
          .from(studySessions)
          .where(eq(studySessions.id, grade.sessionId));
        const sessions = () =>
          db
            .select()
            .from(studySessions)
            .where(eq(studySessions.userId, row.userId))
            .orderBy(studySessions.id);
        const before = await sessions();
        expect(before).toHaveLength(2);
        expect(before).toContainEqual(
          expect.objectContaining({ id: other.sessionId, status: 'active' }),
        );
        expect(await started({ topic: 'backpropagation' })).toEqual(resume);
        await rejectPreview(starter);
        expect(await sessions()).toEqual(before);
      }
      if (!signedIn) {
        const account = await connect(app, 'allow', await login(session.browser));
        const returning = await account.open();
        try {
          expect(await data(returning, 'get_study_progress')).toMatchObject({
            arguments: resumed.arguments,
          });
          expect(await data(returning, 'read_skill_map', { topic: 'ROS 2' })).toMatchObject({
            diagnosticId: saved.diagnosticId,
          });
        } finally {
          await returning.close();
        }
      }
    } finally {
      await client.close();
    }
  },
  90000,
);
