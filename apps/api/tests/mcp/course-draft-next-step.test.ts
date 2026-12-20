import { randomUUID } from 'node:crypto';
import { inArray } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { createDb } from '../../src/db/client.js';
import { users } from '../../src/db/schema.js';
import { createTestGoogle, signInWithTestGoogle } from '../auth/google-fixture.js';
import { connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

const skeleton = {
  'notation.yaml': 'terms: []\n',
  'curriculum.yaml': `schedule: { mon: 45, tue: 45, wed: 45, thu: 45, fri: 45, sat: 120, sun: 60 }
domains:
  - { id: maps, title: Maps, description: "Read a map." }
courses: [map-reading]
default_course: map-reading
`,
  'concepts/maps.yaml': `domain: maps
concepts:
  - id: map-scale
    title: Map scale
    description: "Read a scale."
    difficulty: 1
    est_minutes: 20
    goal_weight: 1
    dimensions: [conceptual]
    prereqs: []
    related: []
    objectives:
      - { text: "Read a map scale.", dimension: conceptual }
    projects: []
    sources: []
    status: stub
`,
  'courses/map-reading.yaml': `id: map-reading
title: Map reading
description: "Read a map."
units:
  - title: Basics
    concepts: [map-scale]
`,
};

test('save_course_draft names missing lessons and tells the client how to continue', async () => {
  const google = await createTestGoogle();
  const app = createApp({ db, auth: google.auth, demo: { ttlHours: 24 }, tutorProvider: null });
  const subject = randomUUID();
  const owner = await connect(app, 'allow', await signInWithTestGoogle(app, google, subject));
  const client = await owner.open();
  try {
    const saved = await data(client, 'save_course_draft', {
      title: 'Map reading',
      files: skeleton,
    });
    expect(saved.issues).toEqual([
      'Add authored lessons at lessons/<concept-id>.yaml and set status authored on those concepts.',
      'Add practice questions at exercises/<concept-id>.yaml.',
    ]);
    expect(saved.issues.join(' ')).not.toContain('Include a course');
    expect(saved.nextStep).toContain('save_course_draft');
    expect(saved.nextStep).toContain('existing');
    expect(saved.nextStep).toContain('revision');
    expect(`${saved.issues.join(' ')} ${saved.nextStep}`).not.toMatch(/[:—–]/);
  } finally {
    await client.close();
    await db.delete(users).where(inArray(users.googleSubject, [subject]));
  }
}, 60_000);
