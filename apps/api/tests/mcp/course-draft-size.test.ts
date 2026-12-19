import { randomUUID } from 'node:crypto';
import { inArray } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { createDb } from '../../src/db/client.js';
import { users } from '../../src/db/schema.js';
import {
  apiRequestBodyLimit,
  mcpRequestTooLargeMessage,
  publicMcpRequestBodyLimit,
} from '../../src/features/public-lessons/mcp-body-limit.js';
import { createTestGoogle, signInWithTestGoogle } from '../auth/google-fixture.js';
import { connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

test('an author can save a course draft larger than 64 KB in one request', async () => {
  const google = await createTestGoogle();
  const app = createApp({ db, auth: google.auth, demo: { ttlHours: 24 }, tutorProvider: null });
  const subject = randomUUID();
  const owner = await connect(app, 'allow', await signInWithTestGoogle(app, google, subject));
  const client = await owner.open();
  const lesson = `title: Large lesson\nsummary: ${'word '.repeat(8_000)}\n`;
  const exercises = `questions:\n  - prompt: ${'item '.repeat(8_000)}\n`;
  try {
    expect(lesson.length).toBeLessThanOrEqual(60_000);
    expect(exercises.length).toBeLessThanOrEqual(60_000);
    expect(lesson.length + exercises.length).toBeGreaterThan(publicMcpRequestBodyLimit);
    const saved = await data(client, 'save_course_draft', {
      title: 'Large draft',
      files: {
        'lessons/large-lesson.yaml': lesson,
        'exercises/large-lesson.yaml': exercises,
      },
    });
    expect(saved.id).toEqual(expect.any(String));
    const opened = await data(client, 'open_draft', { id: saved.id });
    expect(opened.files['lessons/large-lesson.yaml']).toBe(lesson);
    expect(opened.files['exercises/large-lesson.yaml']).toBe(exercises);
  } finally {
    await client.close();
    await db.delete(users).where(inArray(users.googleSubject, [subject]));
  }
}, 60_000);

test('an oversized MCP course save is rejected with recovery instructions', async () => {
  const app = createApp({ db, demo: { ttlHours: 24 }, tutorProvider: null });
  const oversized = JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: {
      name: 'save_course_draft',
      arguments: {
        title: 'Too large',
        files: { 'lessons/too-large.yaml': 'x'.repeat(apiRequestBodyLimit) },
      },
    },
  });
  expect(Buffer.byteLength(oversized)).toBeGreaterThan(apiRequestBodyLimit);

  const study = await app.request('/api/mcp/study', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: oversized,
  });
  expect(study.status).toBe(413);
  const studyPayload = (await study.json()) as { error: { message: string } };
  expect(studyPayload.error.message).toBe(mcpRequestTooLargeMessage(true));
  expect(studyPayload.error.message).toContain('save fewer files');
  expect(studyPayload.error.message).not.toMatch(/[:—–]/);

  const publicBody = JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'ping',
    params: { padding: 'x'.repeat(publicMcpRequestBodyLimit) },
  });
  expect(Buffer.byteLength(publicBody)).toBeGreaterThan(publicMcpRequestBodyLimit);
  const publicResponse = await app.request('/api/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: publicBody,
  });
  expect(publicResponse.status).toBe(413);
  const publicPayload = (await publicResponse.json()) as { error: { message: string } };
  expect(publicPayload.error.message).toBe(mcpRequestTooLargeMessage(false));
  expect(publicPayload.error.message).not.toMatch(/[:—–]/);
});
