import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { scopePublishedContent } from '@open-academy/engine/node';
import { and, eq } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import {
  courseDrafts,
  courseEnrollments,
  courseReleases,
  lessonRuns,
  sessionActivities,
  studySessions,
  users,
} from '../../src/db/schema.js';
import { repositoryPath } from '../../src/paths.js';
import { passLessonQuiz } from './pass-lesson-quiz.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const content = loadContent('content');
afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

async function release(userId: string) {
  const root = repositoryPath('tests', 'fixtures', 'content');
  const files: Record<string, string> = {};
  for (const path of await readdir(root, { recursive: true })) {
    if (path.endsWith('.yaml')) files[path] = await readFile(join(root, path), 'utf8');
  }
  const title = 'Shared fixture';
  const [draft] = await db
    .insert(courseDrafts)
    .values({ userId, kind: 'course', title, document: { files } })
    .returning();
  if (!draft) throw new Error('Missing course draft');
  await db.insert(courseReleases).values({ draftId: draft.id, version: 1, title, files });
  return { id: draft.id, version: 1, courseId: 'fixture-course' };
}

test('published enrollment replaces stale study and keeps saved work and other learners intact', async () => {
  const app = createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const learner = await connect(app);
  const other = await connect(app);
  const client = await learner.open();
  const second = await other.open();
  try {
    const ref = await release(other.userId);
    const courseId = 'ml-foundations';
    for (const caller of [client, second]) await data(caller, 'start_course', { courseId });
    const old = await data(client, 'get_next_activity', { lessonMode: 'check' });
    const untouched = await data(second, 'get_next_activity');
    const saved = await db.select().from(lessonRuns).where(eq(lessonRuns.userId, learner.userId));
    expect(saved).toContainEqual(expect.objectContaining({ conceptId: old.conceptId }));
    const enrolled = await data(client, 'enroll_published_course', ref);
    const next = await data(client, 'get_next_activity');
    expect(enrolled.activeCourseId).toBe(enrolled.courseId);
    expect(next.conceptId).toBe(`published-${ref.id}-1--vectors`);
    expect(next.sessionId).not.toBe(old.sessionId);
    expect(
      (await call(client, 'get_next_activity', { sessionId: untouched.sessionId })).isError,
    ).toBe(true);
    expect(await data(client, 'get_next_activity', { sessionId: old.sessionId })).toMatchObject({
      sessionId: next.sessionId,
      conceptId: next.conceptId,
    });
    expect(await data(client, 'get_course_progress')).toMatchObject({
      nextLesson: { courseId: enrolled.courseId },
      next: 'get_next_activity',
    });
    expect(
      await db.select().from(studySessions).where(eq(studySessions.id, old.sessionId)),
    ).toMatchObject([{ status: 'abandoned' }]);
    const oldActivity = () =>
      db.select().from(sessionActivities).where(eq(sessionActivities.id, old.activityId));
    const before = await oldActivity();
    const stale = await app.request(
      `/api/sessions/${old.sessionId}/activities/${old.activityId}/progress`,
      {
        method: 'POST',
        headers: { cookie: learner.browser, 'content-type': 'application/json' },
        body: JSON.stringify({ lessonViewed: true, complete: true }),
      },
    );
    expect(stale.status).toBe(409);
    expect(await oldActivity()).toEqual(before);
    expect(await db.select().from(lessonRuns).where(eq(lessonRuns.userId, learner.userId))).toEqual(
      expect.arrayContaining(saved),
    );
    expect(
      await db.select().from(courseEnrollments).where(eq(courseEnrollments.userId, learner.userId)),
    ).toContainEqual(expect.objectContaining({ courseId, status: 'active' }));
    await data(client, 'enroll_published_course', ref);
    expect(await data(client, 'get_next_activity')).toMatchObject({ sessionId: next.sessionId });
    expect(await data(second, 'get_next_activity')).toMatchObject({
      sessionId: untouched.sessionId,
    });
    expect(await db.select().from(users).where(eq(users.id, other.userId))).toMatchObject([
      { activeCourseId: courseId },
    ]);
  } finally {
    await client.close();
    await second.close();
  }
});

test('opt-out keeps the current session and browser enrollment switches it', async () => {
  const app = createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const learner = await connect(app);
  const client = await learner.open();
  try {
    const ref = await release(learner.userId);
    const courseId = 'ml-foundations';
    await data(client, 'start_course', { courseId });
    const old = await data(client, 'get_next_activity');
    expect(
      (await call(client, 'enroll_published_course', { ...ref, makeActive: 'false' })).isError,
    ).toBe(true);
    const result = await data(client, 'enroll_published_course', { ...ref, makeActive: false });
    expect(result.activeCourseId).toBe(courseId);
    expect(result.nextStep).toContain('without changing');
    expect(await data(client, 'get_next_activity')).toMatchObject({ sessionId: old.sessionId });
    const response = await app.request(`/api/course-releases/${ref.id}/1/enroll/${ref.courseId}`, {
      method: 'POST',
      headers: { cookie: learner.browser },
    });
    expect(response.status).toBe(303);
    expect((await data(client, 'get_next_activity')).conceptId).toBe(
      `published-${ref.id}-1--vectors`,
    );
  } finally {
    await client.close();
  }
});

test('completed published selection stays current in both progress views', async () => {
  const pack = await content;
  const app = createApp({ db, content: pack, demo: { ttlHours: 24 }, tutorProvider: null });
  const learner = await connect(app);
  const client = await learner.open();
  try {
    await data(client, 'start_course', { courseId: 'ml-foundations' });
    const baseline = await data(client, 'get_study_progress');
    const builtin = await data(client, 'get_course_progress');
    const ml = pack.coursesById.get('ml-foundations');
    expect(builtin.nextLesson.courseId).toBe(ml?.id);
    expect(ml?.units.flatMap((unit) => unit.concepts)).toContain(builtin.nextLesson.conceptId);
    const ref = await release(learner.userId);
    const courseId = 'fixture-third-course';
    const enrolled = await data(client, 'enroll_published_course', { ...ref, courseId });
    const conceptId = `published-${ref.id}-1--switching-topic`;
    expect((await data(client, 'get_course_progress')).nextLesson).toMatchObject({
      courseId: enrolled.courseId,
      conceptId,
    });
    await db.insert(lessonRuns).values({ userId: learner.userId, conceptId, status: 'completed' });
    // The catalog read retires completed enrollments from the daily plan.
    await data(client, 'get_course_progress');
    const catalog = await data(client, 'get_course_progress');
    expect(catalog).toMatchObject({
      nextStep: expect.stringContaining('You finished Fixture third course'),
      suggestedNext: [],
      next: 'get_course_progress',
      arguments: { courseId: enrolled.courseId },
    });
    expect(catalog.nextLesson).toBeUndefined();
    const progress = await data(client, 'get_study_progress');
    expect(progress.subjects[0].courses[0]).toMatchObject({
      id: enrolled.courseId,
      current: true,
      topicsDone: 1,
      topicsTotal: 1,
    });
    expect(progress.topicsDone).toBe(1);
    expect(progress.topicsTotal).toBe(baseline.topicsTotal + 1);
    expect(await data(client, 'choose_active_course', { courseId })).toMatchObject({
      next: 'get_course_progress',
      arguments: { courseId: enrolled.courseId },
    });
    expect(progress.nextStep).toBe(catalog.nextStep);
  } finally {
    await client.close();
  }
});

test('selection resolves only owned or enrolled releases and lists ambiguous IDs', async () => {
  const app = createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const learner = await connect(app);
  const other = await connect(app);
  const client = await learner.open();
  try {
    const shared = await release(other.userId);
    const hidden = await release(other.userId);
    const args = { courseId: shared.courseId };
    const choose = (courseId: string) => call(client, 'choose_active_course', { courseId });
    expect((await choose(shared.courseId)).isError).toBe(true);
    const enrolled = await data(client, 'enroll_published_course', shared);
    expect(await data(client, 'choose_active_course', args)).toMatchObject({
      courseId: enrolled.courseId,
    });
    expect((await choose('fixture-third-course')).isError).toBe(true);
    expect((await choose(`published-${shared.id}-1--fixture-third-course`)).isError).toBe(true);
    const owned = await release(learner.userId);
    const full = `published-${owned.id}-1--fixture-course`;
    const ambiguous = await choose(shared.courseId);
    expect(ambiguous.isError).toBe(true);
    const message = (ambiguous.content as { text: string }[])[0]?.text;
    expect(message).toContain(full);
    expect(message).toContain(enrolled.courseId);
    expect(message).not.toContain(hidden.id);
    expect(await data(client, 'choose_active_course', { courseId: full })).toMatchObject({
      courseId: full,
      next: 'enroll_published_course',
    });
    expect(
      await data(client, 'choose_active_course', { courseId: 'fixture-third-course' }),
    ).toMatchObject({
      courseId: `published-${owned.id}-1--fixture-third-course`,
    });
    expect(
      await data(client, 'choose_active_course', { courseId: enrolled.courseId }),
    ).toMatchObject({ courseId: enrolled.courseId });
  } finally {
    await client.close();
  }
});

test('owned course handoff preserves the pending selection until activation', async () => {
  const app = createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const learner = await connect(app);
  const client = await learner.open();
  try {
    await data(client, 'start_course', { courseId: 'ml-foundations' });
    const selection = async () =>
      (
        await db
          .select({ active: users.activeCourseId, prefs: users.prefs })
          .from(users)
          .where(eq(users.id, learner.userId))
      )[0];
    const before = await selection();
    expect(before).toMatchObject({
      active: 'ml-foundations',
      prefs: { nextStudyCourseId: 'ml-foundations' },
    });
    const ref = await release(learner.userId);
    const handoff = await data(client, 'choose_active_course', { courseId: ref.courseId });
    expect(handoff).toMatchObject({ next: 'enroll_published_course', arguments: ref });
    expect(await selection()).toEqual(before);
    await data(client, handoff.next, { ...handoff.arguments, makeActive: false });
    expect(await selection()).toEqual(before);
    const chosen = await data(client, 'choose_active_course', { courseId: ref.courseId });
    expect(chosen.courseId).toBe(handoff.courseId);
    expect((await selection())?.active).toBe(chosen.courseId);
  } finally {
    await client.close();
  }
});

test('a passed published quiz continues the selected course over an unfinished ML walkthrough', async () => {
  const app = createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
    // Saturday’s longer plan can promote an optional paper before the next lesson.
    authClock: () => new Date('2027-01-04T12:00:00Z'),
  });
  const learner = await connect(app);
  const client = await learner.open();
  try {
    const ref = await release(learner.userId);
    const prefix = `published-${ref.id}-1--`;
    const pack = scopePublishedContent(await loadContent('tests/fixtures/content'), prefix);
    await data(client, 'start_course', { courseId: 'ml-foundations' });
    const ml = await data(client, 'get_next_activity');
    expect(ml.conceptId).toBe('what-is-ml');
    const { courseId } = await data(client, 'enroll_published_course', {
      ...ref,
      makeActive: true,
    });
    const first = await data(client, 'get_next_activity', { lessonMode: 'check' });
    expect(first.conceptId).toBe(`${prefix}vectors`);
    const passed = await passLessonQuiz(db, client, pack, first);
    const conceptId = `${prefix}derivatives`;
    expect(passed.nextLesson).toMatchObject({ courseId, conceptId });
    const next = await data(client, 'get_next_activity');
    expect(next).toMatchObject({ conceptId, sessionId: first.sessionId });
    expect(await data(client, 'get_next_activity', { sessionId: first.sessionId })).toMatchObject({
      conceptId,
      sessionId: next.sessionId,
    });
    await data(client, 'choose_active_course', { courseId });
    expect(await data(client, 'get_next_activity')).toMatchObject({
      conceptId,
      sessionId: next.sessionId,
    });
    expect(await data(client, 'get_next_activity', { sessionId: ml.sessionId })).toMatchObject({
      conceptId,
      sessionId: next.sessionId,
    });
  } finally {
    await client.close();
  }
});

test('choosing an enrolled release replaces an off-course walkthrough even with the old session id', async () => {
  const app = createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const learner = await connect(app);
  const client = await learner.open();
  try {
    await data(client, 'start_course', { courseId: 'ml-foundations' });
    const ref = await release(learner.userId);
    const { courseId } = await data(client, 'enroll_published_course', {
      ...ref,
      makeActive: false,
    });
    const old = await data(client, 'get_next_activity');
    expect(old.conceptId).toBe('what-is-ml');
    const [web] = await db
      .insert(studySessions)
      .values({
        userId: learner.userId,
        channel: 'web',
        status: 'active',
        plannedMinutes: 20,
        startedAt: new Date(),
      })
      .returning();
    if (!web) throw new Error('Missing web session');
    const standalone = await data(client, 'study_topic', { topicId: 'what-is-ml' });
    expect(standalone.conceptId).toBe('what-is-ml');
    await data(client, 'choose_active_course', { courseId });
    const next = await data(client, 'get_next_activity', { sessionId: old.sessionId });
    expect(next.conceptId).toBe(`published-${ref.id}-1--vectors`);
    expect(await data(client, 'get_next_activity')).toMatchObject({
      sessionId: next.sessionId,
      conceptId: next.conceptId,
    });
    await data(client, 'choose_active_course', { courseId });
    expect(await data(client, 'get_next_activity')).toMatchObject({
      sessionId: next.sessionId,
      conceptId: next.conceptId,
    });
    expect(
      await data(client, 'get_next_activity', { sessionId: standalone.sessionId }),
    ).toMatchObject({ conceptId: 'what-is-ml', sessionId: standalone.sessionId });
    expect(await db.select().from(studySessions).where(eq(studySessions.id, web.id))).toMatchObject(
      [{ status: 'active' }],
    );
    await db
      .update(studySessions)
      .set({ status: 'abandoned', endedAt: new Date() })
      .where(eq(studySessions.id, standalone.sessionId));
    expect(
      await data(client, 'get_next_activity', { sessionId: standalone.sessionId }),
    ).toMatchObject({
      stage: 'session_ended',
      sessionId: standalone.sessionId,
      next: 'study_topic',
      arguments: { topicId: 'what-is-ml' },
    });
    await db
      .update(studySessions)
      .set({ status: 'completed' })
      .where(eq(studySessions.id, next.sessionId));
    expect(await data(client, 'get_next_activity', { sessionId: old.sessionId })).toMatchObject({
      stage: 'session_ended',
      sessionId: old.sessionId,
    });
    expect(
      await db
        .select()
        .from(studySessions)
        .where(and(eq(studySessions.userId, learner.userId), eq(studySessions.status, 'active'))),
    ).toMatchObject([{ id: web.id }]);
  } finally {
    await client.close();
  }
});

test('passing a published quiz preserves a review promoted before the replan', async () => {
  const app = createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const learner = await connect(app);
  const client = await learner.open();
  try {
    const ref = await release(learner.userId);
    const prefix = `published-${ref.id}-1--`;
    const pack = scopePublishedContent(await loadContent('tests/fixtures/content'), prefix);
    await data(client, 'enroll_published_course', ref);
    const first = await data(client, 'get_next_activity', { lessonMode: 'check' });
    const [review] = await db
      .update(sessionActivities)
      .set({
        kind: 'review',
        conceptId: first.conceptId,
        exerciseIds: [`${prefix}vectors-fixture-1-basics`],
        plannedMinutes: 3,
      })
      .where(and(eq(sessionActivities.sessionId, first.sessionId), eq(sessionActivities.idx, 1)))
      .returning();
    if (!review) throw new Error('Missing planned review slot');
    const passed = await passLessonQuiz(db, client, pack, first);
    expect(passed.activityCompleted).toBe(true);
    expect(
      await db.select().from(sessionActivities).where(eq(sessionActivities.id, review.id)),
    ).toMatchObject([{ status: 'in_progress', exerciseIds: review.exerciseIds }]);
    expect(await data(client, 'get_next_activity')).toMatchObject({
      activityId: review.id,
      kind: 'review',
    });
  } finally {
    await client.close();
  }
});

test('a new local day resumes scheduled MCP study and keeps independent work', async () => {
  let now = new Date('2026-01-05T22:59:00Z');
  const app = createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
    authClock: () => now,
  });
  const learner = await connect(app);
  const { userId } = learner;
  const client = await learner.open();
  try {
    await db.update(users).set({ timezone: 'Europe/Amsterdam' }).where(eq(users.id, userId));
    await data(client, 'enroll_published_course', await release(userId));
    const yesterday = await data(client, 'get_next_activity');
    const standalone = await data(client, 'study_topic', { topicId: 'what-is-ml' });
    const [web] = await db
      .insert(studySessions)
      .values({ userId, channel: 'web', status: 'active', plannedMinutes: 20, startedAt: now })
      .returning();
    if (!web) throw new Error('Missing web session');
    expect(await data(client, 'get_next_activity')).toMatchObject({
      sessionId: yesterday.sessionId,
    });
    now = new Date('2026-01-05T23:00:00Z');
    const today = await data(client, 'get_next_activity');
    expect(today.sessionId).toBe(yesterday.sessionId);
    expect(today.resumeMessage).toBe('Picking up your unfinished session from yesterday.');
    expect(today.conceptId).toBe(yesterday.conceptId);
    expect(
      await data(client, 'get_next_activity', { sessionId: yesterday.sessionId }),
    ).toMatchObject({
      sessionId: yesterday.sessionId,
      activityId: yesterday.activityId,
    });
    const active = await db
      .select()
      .from(studySessions)
      .where(and(eq(studySessions.userId, userId), eq(studySessions.status, 'active')));
    expect(active.map((row) => row.id).sort()).toEqual(
      [today.sessionId, standalone.sessionId, web.id].sort(),
    );
  } finally {
    await client.close();
  }
});
