import { randomUUID } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { parseCourses } from '@open-academy/engine/node';
import { answerFor } from '@open-academy/engine/simulator';
import { eq } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { mcpGrants, users } from '../../src/db/schema.js';
import { repositoryPath } from '../../src/paths.js';
import { createTestGoogle } from '../auth/google-fixture.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});
test('an author can revise, preview and export private course drafts', async () => {
  const dir = repositoryPath('tests', 'fixtures', 'content');
  const app = createApp({
    db,
    content: await loadContent(dir),
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const owner = await connect(app),
    other = await connect(app);
  const x = await owner.open(),
    y = await other.open();
  try {
    await db
      .update(mcpGrants)
      .set({ authorEnabled: true })
      .where(eq(mcpGrants.userId, owner.userId));
    const lesson = await data(x, 'save_private_lesson', {
      lesson: {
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
    const converted = await data(x, 'build_from_lesson', lesson);
    const source = await data(x, 'open_draft', { id: converted.id });
    expect(Object.values(source.files).join(' ')).toContain('One centimetre represents one metre.');
    expect((await call(x, 'export_course', converted)).isError).toBe(true);
    let saved = await data(x, 'save_course_draft', { title: 'Fixture course', files: {} });
    expect((await call(x, 'export_course', saved)).isError).toBe(true);
    const entries = await readdir(dir, { recursive: true, withFileTypes: true });
    const files: Record<string, string> = {};
    for (const entry of entries.filter((entry) => entry.isFile() && entry.name.endsWith('.yaml'))) {
      const path = join(entry.parentPath, entry.name);
      files[relative(dir, path)] = await readFile(path, 'utf8');
    }
    // A client can save a pack larger than a single MCP request by editing individual files.
    const initial = saved;
    for (const [path, source] of Object.entries(files)) {
      saved = await data(x, 'save_course_draft', {
        title: 'Fixture course',
        existing: saved,
        files: { [path]: source },
      });
    }
    expect(
      (await call(x, 'save_course_draft', { title: 'Stale', existing: initial, files: {} }))
        .isError,
    ).toBe(true);
    expect((await call(y, 'open_draft', { id: saved.id })).isError).toBe(true);
    expect((await data(x, 'export_course', saved)).files).toEqual(files);
    expect(
      (await data(x, 'preview_course', { ...saved, topicId: 'vectors' })).questions.length,
    ).toBeGreaterThan(0);
    const approval = await data(x, 'publish_course', saved);
    expect(approval.approvalUrl).toContain(`/preview/${saved.revision}`);
    expect((await app.request(`/api/course-releases/${saved.id}/${saved.revision}`)).status).toBe(
      404,
    );
    await db
      .update(mcpGrants)
      .set({ authorEnabled: false })
      .where(eq(mcpGrants.userId, owner.userId));
    expect((await call(x, 'open_draft', { id: saved.id })).isError).toBe(true);
  } finally {
    await x.close();
    await y.close();
  }
}, 60000);

test('a signed-in author can build via MCP and publish from the browser preview', async () => {
  const subject = randomUUID();
  const google = await createTestGoogle();
  const app = createApp({ db, auth: google.auth, demo: { ttlHours: 24 }, tutorProvider: null });
  const challenge = await app.request('/api/auth/google/challenge', { method: 'POST' });
  const { nonce } = await challenge.json();
  const signIn = await app.request('/api/auth/google', {
    method: 'POST',
    headers: {
      cookie: challenge.headers.getSetCookie()[0].split(';')[0],
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      nonce,
      credential: await google.token(nonce, subject),
      intent: 'signin',
    }),
  });
  expect(signIn.status).toBe(200);
  const cookie = signIn.headers
    .getSetCookie()
    .find((value) => value.startsWith('academy_session='))
    ?.split(';')[0];
  if (!cookie) throw new Error('Missing signed-in browser session');
  const author = await connect(app, 'allow', cookie);
  const client = await author.open();
  try {
    const guide = await client.readResource({ uri: 'academy://guides/build-a-course' });
    expect(guide.contents[0]).toMatchObject({
      text: expect.stringContaining('what they already know'),
    });
    const connections = await app.request('/api/mcp/connections', { headers: { cookie } });
    const [connection] = await connections.json();
    const setEditing = (authorEnabled: boolean) =>
      app.request('/api/mcp/connections/' + connection.id, {
        method: 'PUT',
        headers: { cookie, 'content-type': 'application/json' },
        body: JSON.stringify({ authorEnabled }),
      });
    const title = 'Scale drawings';
    expect((await call(client, 'save_course_draft', { title, files: {} })).isError).toBe(true);
    expect((await setEditing(true)).status).toBe(204);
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
    expect((await call(client, 'publish_course', draft)).isError).toBe(true);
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
    exercises.exercises.push({
      id: exercises.concept + '-final',
      type: 'explain',
      role: 'core',
      dimension: 'conceptual',
      difficulty: 1,
      est_minutes: 2,
      prompt:
        'At 1:100, a wall measures 4 cm on a drawing. Explain how to find its length in metres.',
      rubric: [
        {
          id: 'conversion',
          criterion: 'Multiply by 100 to get 400 cm, then divide by 100 to get 4 m.',
          weight: 1,
          required: true,
        },
      ],
      exemplar: 'Multiply by 100 to get 400 cm, then divide by 100 to get 4 m.',
    });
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
    expect(outline[0].entrySkills).toEqual(course.entrySkills);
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
      const shared = await data(studyClient, 'published_course_outline', ref);
      expect(shared.courses[0].entrySkills).toEqual(course.entrySkills);
      const enrolled = await data(studyClient, 'enroll_published_course', {
        ...ref,
        courseId: course.id,
      });
      expect(enrolled.courseId).not.toBe(course.id);
      expect(
        (await call(studyClient, 'enroll_published_course', { ...ref, courseId: 'missing-course' }))
          .isError,
      ).toBe(true);
      const details = await data(studyClient, 'course_progress', { courseId: enrolled.courseId });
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
      const started = await data(studyClient, 'study_topic', { topicId });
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
        let next = await data(resumed, 'next_activity', { sessionId });
        expect(next).toMatchObject({ sessionId, conceptId: topicId });
        expect(next.target).not.toEqual(started.target);
        for (let turn = 0; turn < 30 && next.next !== 'finish_lesson_quiz'; turn++) {
          switch (next.next) {
            case 'submit_answer': {
              const answer = originalAnswer(next.question.id);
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
            case 'start_lesson_quiz':
              await data(resumed, 'start_lesson_quiz', { conceptId: topicId, activityId });
              break;
            default:
              throw new Error('Unexpected course step: ' + next.next);
          }
          next = await data(resumed, 'next_activity', { sessionId });
        }
        expect(next.next).toBe('finish_lesson_quiz');
        const completed = await data(resumed, 'finish_lesson_quiz', {
          conceptId: topicId,
          activityId,
        });
        expect(completed.run.quiz.last.attemptId).toBeTruthy();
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
      const newProgress = await data(studyClient, 'course_progress', {
        courseId: newerEnrollment.courseId,
      });
      expect(newProgress.units[0].topics[0]).toMatchObject({ status: 'not_started' });
      const oldProgress = await data(studyClient, 'course_progress', {
        courseId: enrolled.courseId,
      });
      expect(oldProgress.units[0].topics[0]).toMatchObject({ status: 'complete' });
    } finally {
      await studyClient.close();
    }

    expect((await setEditing(false)).status).toBe(204);
    expect((await call(client, 'publish_course', ready)).isError).toBe(true);
  } finally {
    await client.close();
    await db.delete(users).where(eq(users.googleSubject, subject));
  }
}, 60000);

test('private study lessons can extend a course and stay scoped to the learner', async () => {
  const app = createApp({
    db,
    content: await loadContent(repositoryPath('tests', 'fixtures', 'content')),
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const owner = await connect(app);
  const other = await connect(app);
  const client = await owner.open();
  const lesson = {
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
  };
  const courseId = 'fixture-course';
  const path = `/api/drafts?courseId=${courseId}`;
  const list = async (cookie: string, url = path) => {
    const response = await app.request(url, { headers: { cookie } });
    expect(response.status).toBe(200);
    return response.json();
  };
  try {
    expect(
      (await call(client, 'save_private_lesson', { courseId: 'missing', lesson })).isError,
    ).toBe(true);
    const standalone = await data(client, 'save_private_lesson', { lesson });
    const extension = await data(client, 'save_private_lesson', { courseId, lesson });
    expect(extension.courseUrl).toContain(`/courses/${courseId}#extra-lessons`);
    expect((await list(owner.browser)).map(({ id }: { id: string }) => id)).toEqual([extension.id]);
    expect(await list(other.browser)).toEqual([]);
    expect(await list(owner.browser, '/api/drafts?courseId=fixture-switching-course')).toEqual([]);

    const revised = await data(client, 'save_private_lesson', {
      existing: { id: extension.id, revision: extension.revision },
      lesson: { ...lesson, title: 'Revised map scales' },
    });
    const opened = await data(client, 'open_draft', { id: revised.id });
    expect(opened.courseId).toBe(courseId);
    expect(
      await data(client, 'answer_private_lesson', {
        id: revised.id,
        revision: revised.revision,
        attempt: opened.attempt,
        option: 0,
      }),
    ).toMatchObject({ correct: true, dueAt: expect.any(String) });
    expect(await list(owner.browser)).toEqual([
      expect.objectContaining({ id: revised.id, dueAt: expect.any(String) }),
    ]);
    expect(await list(owner.browser, '/api/drafts')).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: standalone.id, courseId: null })]),
    );
  } finally {
    await client.close();
  }
}, 60000);
