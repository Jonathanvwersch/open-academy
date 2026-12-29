import { randomUUID } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { parseCourses } from '@open-academy/engine/node';
import { answerFor } from '@open-academy/engine/simulator';
import { eq, inArray, sql } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { mcpEvents, sessionActivities, studySessions, users } from '../../src/db/schema.js';
import { repositoryPath } from '../../src/paths.js';
import { createTestGoogle, signInWithTestGoogle } from '../auth/google-fixture.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});
test('an author can revise, preview and export private course drafts', async () => {
  const dir = repositoryPath('tests', 'fixtures', 'content');
  const google = await createTestGoogle();
  const app = createApp({
    db,
    auth: google.auth,
    content: await loadContent(dir),
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const guest = await (await connect(app)).open();
  try {
    const guestDraft = await data(guest, 'save_course_draft', { title: 'Guest draft', files: {} });
    expect(guestDraft.id).toEqual(expect.any(String));
    expect(await data(guest, 'list_drafts', {})).toContainEqual(
      expect.objectContaining({ id: guestDraft.id, kind: 'course', title: 'Guest draft' }),
    );
    const blocked = await call(guest, 'publish_course', guestDraft);
    expect(blocked.isError).toBe(true);
    expect(JSON.stringify(blocked.content)).toContain('Your course draft is saved');
    expect(JSON.stringify(blocked.content)).toContain('/login');
    expect(JSON.stringify(blocked.content)).not.toContain('intent=save');
    expect(JSON.stringify(blocked.content)).toContain('reconnect this app');
    expect(await data(guest, 'sign_up')).toMatchObject({
      signedIn: false,
      signUpUrl: expect.stringMatching(/\/login$/),
      instructions: expect.stringContaining('saved drafts'),
    });
  } finally {
    await guest.close();
  }
  const subjects = [randomUUID(), randomUUID()];
  const owner = await connect(app, 'allow', await signInWithTestGoogle(app, google, subjects[0]));
  const other = await connect(app, 'allow', await signInWithTestGoogle(app, google, subjects[1]));
  const x = await owner.open();
  const y = await other.open();
  try {
    expect(await data(x, 'sign_up')).toMatchObject({
      signedIn: true,
      instructions: expect.stringContaining('already signed in'),
    });
    const series = { id: 'reading-maps', title: 'Reading maps', position: 1 };
    const lesson = await data(x, 'save_private_lesson', {
      lesson: {
        series,
        title: 'Map scales',
        objective: 'Read scale',
        explanation: 'Measure distance on a map.',
        workedExample: 'One centimetre represents one metre.',
        questions: [
          {
            prompt: 'At 1:100, what does 2 cm represent?',
            options: ['2 m', '20 m'],
            correctIndex: 0,
            feedback: 'Multiply by 100.',
          },
        ],
      },
    });
    const listed = await data(x, 'list_drafts', {});
    expect(listed).toContainEqual(
      expect.objectContaining({ id: lesson.id, series, createdAt: expect.any(String) }),
    );
    expect(await data(y, 'list_drafts', {})).toEqual([]);
    expect(await data(x, 'open_draft', { id: lesson.id })).toMatchObject({ series });
    const converted = await data(x, 'build_from_lesson', lesson);
    const source = await data(x, 'open_draft', { id: converted.id });
    expect(Object.values(source.files).join(' ')).toContain('One centimetre represents one metre.');
    expect((await call(x, 'export_course', converted)).isError).not.toBe(true);
    let saved = await data(x, 'save_course_draft', { title: 'Fixture course', files: {} });
    expect(saved.issues.length).toBeGreaterThan(0);
    expect(saved.nextStep).toContain('save_course_draft');
    expect(saved.nextStep).toContain('existing');
    expect((await call(x, 'export_course', saved)).isError).toBe(true);
    const entries = await readdir(dir, { recursive: true, withFileTypes: true });
    const files: Record<string, string> = {};
    for (const entry of entries.filter((entry) => entry.isFile() && entry.name.endsWith('.yaml'))) {
      const path = join(entry.parentPath, entry.name);
      files[relative(dir, path)] = await readFile(path, 'utf8');
    }
    // Incremental file saves remain valid when a client prefers to edit one file at a time.
    const initial = saved;
    for (const [path, source] of Object.entries(files)) {
      saved = await data(x, 'save_course_draft', {
        title: 'Fixture course',
        existing: saved,
        files: { [path]: source },
      });
    }
    expect(saved.issues).toEqual([]);
    expect(saved.nextStep).toContain('preview_course');
    expect(saved.nextStep).toContain('publish_course');
    expect(
      (await call(x, 'save_course_draft', { title: 'Stale', existing: initial, files: {} }))
        .isError,
    ).toBe(true);
    expect((await call(y, 'open_draft', { id: saved.id })).isError).toBe(true);
    expect((await data(x, 'export_course', saved)).files).toEqual(files);
    const draftId = sql`${mcpEvents.requestParams}->'arguments'->>'id'`;
    const exported = sql`${mcpEvents.toolName} = 'export_course' and ${draftId} = ${saved.id} and not ${mcpEvents.isError}`;
    const [event] = await db.select().from(mcpEvents).where(exported);
    expect(event?.responseBody).toEqual({ omitted: 'size_limit', maxBytes: 256 * 1024 });
    expect(
      (await data(x, 'preview_course', { ...saved, topicId: 'vectors' })).questions.length,
    ).toBeGreaterThan(0);
    const approval = await data(x, 'publish_course', saved);
    expect(approval.approvalUrl).toContain(`/preview/${saved.revision}`);
    expect((await app.request(`/api/course-releases/${saved.id}/${saved.revision}`)).status).toBe(
      404,
    );
  } finally {
    await x.close();
    await y.close();
    await db.delete(users).where(inArray(users.googleSubject, subjects));
  }
}, 60000);

test('a signed-in author can build via MCP and publish from the browser preview', async () => {
  const subject = randomUUID();
  const google = await createTestGoogle();
  const app = createApp({ db, auth: google.auth, demo: { ttlHours: 24 }, tutorProvider: null });
  const cookie = await signInWithTestGoogle(app, google, subject);
  const author = await connect(app, 'allow', cookie);
  const client = await author.open();
  try {
    const guide = await client.readResource({ uri: 'academy://guides/build-a-course' });
    expect(guide.contents[0]).toMatchObject({
      text: expect.stringContaining('what they already know'),
    });
    const connections = await app.request('/api/mcp/connections', { headers: { cookie } });
    const [connection] = await connections.json();
    expect(connection).toMatchObject({ id: expect.any(String), name: expect.any(String) });
    const title = 'Scale drawings';
    const lesson = await data(client, 'save_private_lesson', {
      lesson: {
        title,
        objective: 'Convert a distance on a plan to a real distance.',
        explanation:
          'At a scale of 1:100, every centimetre on the plan represents 100 centimetres in the room.',
        workedExample: 'A 3 cm line represents 300 cm, or 3 m.',
        questions: [
          {
            prompt: 'How far does a 5 cm line represent?',
            options: ['5 m', '50 m'],
            correctIndex: 0,
            feedback: 'Multiply by 100, then convert centimetres to metres.',
          },
          {
            prompt: 'How far does a 2 cm line represent?',
            options: ['2 m', '20 m'],
            correctIndex: 0,
            feedback: '200 cm is 2 m.',
          },
        ],
      },
    });
    const draft = await data(client, 'build_from_lesson', lesson);
    expect((await data(client, 'export_course', draft)).files).toBeTruthy();
    const { files } = await data(client, 'open_draft', { id: draft.id });
    const coursePath = Object.keys(files).find((path) => path.startsWith('courses/'));
    const exercisesPath = Object.keys(files).find((path) => path.startsWith('exercises/'));
    const lessonPath = Object.keys(files).find((path) => path.startsWith('lessons/'));
    if (!coursePath || !exercisesPath || !lessonPath)
      throw new Error('The draft needs a course and exercises.');
    const course = JSON.parse(files[coursePath]);
    const exercises = JSON.parse(files[exercisesPath]);
    const teaching = JSON.parse(files[lessonPath]);
    teaching.where_this_fits =
      'You already know how to convert centimetres to metres. In this lesson you will use that skill to read the distance between objects on a floor plan. This lets you check the size of a room before you move furniture.';
    teaching.summary =
      'Multiply by the scale factor, then convert to metres.\n\n**Next:** Try measuring a different wall.';
    const extraQuestions = [
      {
        name: 'worked',
        prompt: 'In the worked example, why does 3 cm become 300 cm?',
        correct: 'Each centimetre stands for 100 cm.',
        incorrect: 'Each centimetre stands for 10 cm.',
        lessonOnly: true,
      },
      {
        name: 'seven',
        prompt: 'A wall spans 7 cm on a 1:100 plan. How long is it?',
        correct: '7 m',
        incorrect: '70 m',
        lessonOnly: false,
      },
      {
        name: 'eight',
        prompt: 'At 1:100, how far apart are doors drawn 8 cm apart?',
        correct: '8 m',
        incorrect: '0.8 m',
        lessonOnly: false,
      },
    ];
    for (const question of extraQuestions) {
      const id = exercises.concept + '-' + question.name;
      teaching.knowledge_points[0].problems.push(id);
      exercises.exercises.push({
        id,
        type: 'mc',
        role: 'practice',
        dimension: 'conceptual',
        difficulty: 1,
        est_minutes: 1,
        lesson_only: question.lessonOnly,
        prompt: question.prompt,
        solution: question.correct,
        options: [
          { id: 'a', text: question.correct, correct: true },
          { id: 'b', text: question.incorrect, correct: false, feedback: question.correct },
        ],
      });
    }
    course.entrySkills = [{ skill: 'Convert centimetres to metres.' }];
    const finalExercise = exercises.exercises.find(
      (exercise: { id: string }) => exercise.id === teaching.final,
    );
    if (!finalExercise) throw new Error('The generated draft needs a final assessment.');
    finalExercise.prompt =
      'At 1:100, a wall measures 4 cm on a drawing. Explain how to find its length in metres.';
    finalExercise.rubric = [
      {
        id: 'conversion',
        criterion: 'Multiply by 100 to get 400 cm, then divide by 100 to get 4 m.',
        weight: 1,
        required: true,
      },
    ];
    finalExercise.exemplar = 'Multiply by 100 to get 400 cm, then divide by 100 to get 4 m.';
    finalExercise.solution = finalExercise.exemplar;
    const ready = await data(client, 'save_course_draft', {
      title,
      existing: draft,
      files: {
        [coursePath]: JSON.stringify(course),
        [exercisesPath]: JSON.stringify(exercises),
        [lessonPath]: JSON.stringify(teaching),
      },
    });
    const outline = await data(client, 'preview_course', ready);
    expect(outline.revision).toBe(ready.revision);
    expect(outline.courses[0].entrySkills).toEqual(course.entrySkills);
    const preview = await data(client, 'preview_course', { ...ready, topicId: exercises.concept });
    expect(preview.questions.map((question: { prompt: string }) => question.prompt)).toContain(
      'How far does a 5 cm line represent?',
    );
    const publish = async (revision: { id: string; revision: number }) => {
      const { approvalUrl } = await data(client, 'publish_course', revision);
      const path = `/api/course-releases/${revision.id}/${revision.revision}`;
      expect((await app.request(path)).status).toBe(404);
      const previewPage = await app.request(approvalUrl, { headers: { cookie } });
      expect(await previewPage.text()).toContain('Publish this version');
      const withoutBrowserContext = await app.request(`${approvalUrl}/publish`, {
        method: 'POST',
        headers: { cookie },
      });
      expect(withoutBrowserContext.status).toBe(403);
      const response = await app.request(`${approvalUrl}/publish`, {
        method: 'POST',
        headers: { cookie, 'Sec-Fetch-Site': 'same-origin' },
      });
      expect(response.status).toBe(303);
      expect(response.headers.get('Location')).toBe(path);
      return { id: revision.id, version: revision.revision, path };
    };
    const release = await publish(ready);
    expect(
      await data(client, 'submit_course_to_catalog', { id: ready.id, version: ready.revision }),
    ).toMatchObject({ requested: true });
    const page = await app.request(release.path);
    expect(page.status).toBe(200);
    expect(await page.text()).toContain('A 3 cm line represents 300 cm, or 3 m.');
    const exported = await (await app.request(release.path + '?format=files')).json();
    expect(JSON.parse(exported.files[coursePath]).entrySkills).toEqual(course.entrySkills);
    const content = parseCourses(exported.files);
    const learner = await connect(app);
    const studyClient = await learner.open();
    try {
      const ref = { id: release.id, version: release.version };
      const shared = await data(studyClient, 'get_published_course_outline', ref);
      expect(shared.courses[0].entrySkills).toEqual(course.entrySkills);
      const enrolled = await data(studyClient, 'enroll_published_course', {
        ...ref,
        courseId: course.id,
      });
      expect(enrolled.courseId).not.toBe(course.id);
      expect(enrolled.nextStep).toContain('get_next_activity');
      const [enrolledLearner] = await db
        .select({ activeCourseId: users.activeCourseId })
        .from(users)
        .where(eq(users.id, learner.userId));
      expect(enrolledLearner?.activeCourseId).toBe(enrolled.courseId);
      expect(
        (await call(studyClient, 'enroll_published_course', { ...ref, courseId: 'missing-course' }))
          .isError,
      ).toBe(true);
      const details = await data(studyClient, 'get_course_progress', {
        courseId: enrolled.courseId,
      });
      const topicId = details.units[0].topics[0].conceptId;
      const browser = { cookie: learner.browser };
      const releasePage = await (await app.request(release.path)).text();
      const action = releasePage.match(/<form method="post" action="([^"]+)"/)?.[1];
      if (!action) throw new Error('Missing enrollment form');
      const fromBrowser = await app.request(action, { method: 'POST', headers: { cookie } });
      expect(fromBrowser.status).toBe(303);
      expect(fromBrowser.headers.get('location')).toBe(enrolled.path);
      const duplicate = await app.request(action, { method: 'POST', headers: browser });
      expect(duplicate.status).toBe(303);
      expect(duplicate.headers.get('location')).toBe(enrolled.path);
      const enrolledApiPath = `/api${enrolled.path}`;
      expect((await app.request(enrolledApiPath, { headers: browser })).status).toBe(200);
      expect((await app.request(enrolledApiPath)).status).toBe(401);
      const newGuest = await app.request('/api/auth/demo', { method: 'POST' });
      const otherGuest = newGuest.headers.getSetCookie()[0]?.split(';')[0];
      if (!otherGuest) throw new Error('Missing second guest session');
      expect((await app.request(enrolledApiPath, { headers: { cookie: otherGuest } })).status).toBe(
        404,
      );
      const started = await data(studyClient, 'study_topic', { topicId, lessonMode: 'check' });
      expect(started).toMatchObject({ conceptId: topicId, stage: 'lesson_question' });
      const originalAnswer = (id: string) => answerFor(content, id.split('--').at(-1) ?? id);
      expect(
        (
          await app.request(`/api/lessons/${topicId}/run?activityId=${started.activityId}`, {
            headers: browser,
          })
        ).status,
      ).toBe(200);
      const graded = await data(studyClient, 'submit_answer', {
        target: started.target,
        answer: originalAnswer(started.question.id),
      });
      expect(graded).toMatchObject({ correct: 1 });
      const resumed = await learner.open();
      try {
        const { sessionId, activityId } = started;
        let next = await data(resumed, 'get_next_activity', { sessionId, lessonMode: 'check' });
        expect(next).toMatchObject({ sessionId, conceptId: topicId });
        expect(next.target).not.toEqual(started.target);
        const quiz = { conceptId: topicId, activityId };
        let retaking = false;
        for (let turn = 0; turn < 30; turn++) {
          if (retaking && next.next === 'finish_quiz') break;
          switch (next.next) {
            case 'submit_answer': {
              let answer = originalAnswer(next.question.id);
              if (!retaking && next.stage === 'lesson_quiz') {
                answer = next.question.options.find((o: { id: string }) => o.id !== answer).id;
              }
              const result = await data(resumed, 'submit_answer', { target: next.target, answer });
              if (result.status === 'self_check_required') {
                await data(resumed, 'submit_answer', {
                  target: next.target,
                  answer: {
                    text:
                      typeof answer === 'object' && answer && 'text' in answer
                        ? answer.text
                        : String(answer),
                    metCriteria: result.rubric.map((item: { id: string }) => item.id),
                  },
                });
              }
              break;
            }
            case 'advance_activity':
              await data(resumed, 'advance_activity', {
                sessionId,
                activityId,
                action: next.action,
              });
              break;
            case 'finish_quiz':
              await data(resumed, 'finish_quiz', { quiz: { kind: 'lesson', ...quiz } });
              retaking = true;
              break;
            case 'practice_lesson_step': {
              const { pointId, answered, needed } = next.steps[0];
              expect(answered).toBeLessThan(needed);
              await data(resumed, 'practice_lesson_step', { ...quiz, pointId });
              break;
            }
            case 'start_quiz':
              await data(resumed, 'start_quiz', { quiz: { kind: 'lesson', ...quiz } });
              break;
            default:
              throw new Error('Unexpected course step: ' + next.next);
          }
          next = await data(resumed, 'get_next_activity', { sessionId, lessonMode: 'check' });
        }
        expect(next.next).toBe('finish_quiz');
        const completed = await data(resumed, 'finish_quiz', { quiz: { kind: 'lesson', ...quiz } });
        expect(completed.run.quiz.last.attemptNo).toBe(2);
        expect(completed.run.quiz.last.attemptId).toBeTruthy();
        expect(completed.activityCompleted).toBe(true);
        for (const view of ['plan', 'progress']) {
          const summary = await data(resumed, 'get_study_progress', { view });
          expect(summary.nextStep).toContain('You finished');
          expect(summary.nextStep).toContain('get_course_progress');
        }
        const [activity] = await db
          .select()
          .from(sessionActivities)
          .where(eq(sessionActivities.id, activityId));
        expect(activity.status).toBe('completed');
        // An older client graded both pieces without continuing the saved explanation.
        await db
          .update(studySessions)
          .set({ status: 'active', endedAt: null })
          .where(eq(studySessions.id, sessionId));
        await db
          .update(sessionActivities)
          .set({
            status: 'in_progress',
            completedAt: null,
            progress: {
              ...(activity.progress as object),
              finalQuestionContinued: false,
              quizContinued: false,
            },
          })
          .where(eq(sessionActivities.id, activityId));
        expect(await data(resumed, 'get_next_activity', { sessionId })).toMatchObject({
          stage: 'lesson_completed',
          reviewSummary: { count: 1 },
          reviewInstruction: expect.stringContaining('Tell the learner'),
          activityCompleted: true,
        });
        const replayed = await data(resumed, 'finish_quiz', { quiz: { kind: 'lesson', ...quiz } });
        expect(replayed).toMatchObject({ xpAwarded: 0, activityCompleted: true });
        const browserProgress = await (
          await app.request('/api' + enrolled.path, { headers: browser })
        ).json();
        expect(browserProgress.units[0].topics[0]).toMatchObject({
          conceptId: topicId,
          status: 'complete',
        });
        expect(
          await data(studyClient, 'enroll_published_course', { ...ref, courseId: course.id }),
        ).toEqual(enrolled);
      } finally {
        await resumed.close();
      }
      const update = await data(client, 'save_course_draft', {
        title: 'Scale drawings, revised',
        existing: ready,
        files: {},
      });
      const newer = await publish(update);
      const newerEnrollment = await data(studyClient, 'enroll_published_course', {
        id: newer.id,
        version: newer.version,
        courseId: course.id,
      });
      expect(newerEnrollment.courseId).not.toBe(enrolled.courseId);
      const newProgress = await data(studyClient, 'get_course_progress', {
        courseId: newerEnrollment.courseId,
      });
      expect(newProgress.units[0].topics[0]).toMatchObject({ status: 'not_started' });
      const oldProgress = await data(studyClient, 'get_course_progress', {
        courseId: enrolled.courseId,
      });
      expect(oldProgress.units[0].topics[0]).toMatchObject({ status: 'complete' });
    } finally {
      await studyClient.close();
    }

    const disconnected = await app.request('/api/mcp/connections/' + connection.id, {
      method: 'DELETE',
      headers: { cookie },
    });
    expect(disconnected.status).toBe(204);
    await expect(call(client, 'publish_course', ready)).rejects.toThrow('Connect your learner');
  } finally {
    await client.close();
    await db.delete(users).where(eq(users.googleSubject, subject));
  }
}, 60000);
