import { answerFor } from '@open-academy/engine/simulator';
import { eq } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { lessonQuizItems } from '../../src/db/schema.js';
import { call, connect, data, removeTestConnections } from './study-client.js';

const db = createDb(env.TEST_DATABASE_URL);
const content = loadContent('tests/fixtures/content');

afterAll(async () => {
  await removeTestConnections(db);
  await db.$client.end();
});

const series = { id: 'reading-maps', title: 'Reading maps' };

function privateLesson(title: string, position: number) {
  return {
    series: { ...series, position },
    title,
    objective: `Learn ${title}`,
    explanation: `${title} explains the idea with a short example.`,
    workedExample: 'One centimetre represents one metre.',
    questions: [
      {
        prompt: `Which option belongs to ${title}?`,
        options: ['The matching choice', 'The other choice'],
        correctIndex: 0,
        feedback: 'The first option is correct.',
      },
    ],
  };
}

async function completePrivatePass(
  client: Awaited<ReturnType<Awaited<ReturnType<typeof connect>>['open']>>,
  id: string,
) {
  const opened = await data(client, 'open_draft', { id });
  return data(client, 'answer_private_lesson', {
    id,
    revision: opened.revision,
    attempt: opened.attempt,
    option: 0,
  });
}

test('passing episode 2 of a private series points back to unfinished episode 1', async () => {
  const app = createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const learner = await connect(app);
  const client = await learner.open();
  try {
    const { tools } = await client.listTools();
    expect(tools.find((tool) => tool.name === 'save_private_lesson')?.description).toContain(
      'Build a private lesson or series on any topic',
    );
    expect(tools.find((tool) => tool.name === 'save_course_draft')?.description).toContain(
      'save_private_lesson',
    );
    expect(tools.find((tool) => tool.name === 'list_courses')?.description).toContain(
      'Browse the public catalog',
    );
    expect(client.getInstructions()).toContain('For a requested private lesson or series');
    const first = await data(client, 'save_private_lesson', {
      lesson: privateLesson('Episode 1', 1),
    });
    const second = await data(client, 'save_private_lesson', {
      lesson: privateLesson('Episode 2', 2),
    });
    const passedSecond = await completePrivatePass(client, second.id);
    expect(passedSecond).toMatchObject({
      passComplete: true,
      next: 'open_draft',
      arguments: { id: first.id },
      nextLesson: { id: first.id, title: 'Episode 1', seriesId: series.id, position: 1 },
    });
    expect(passedSecond.nextStep).toContain('Episode 1');
    expect(passedSecond.nextStep).toContain(first.id);
    expect(passedSecond.nextStep).not.toMatch(/[:—–]/);

    const passedFirst = await completePrivatePass(client, first.id);
    expect(passedFirst).toMatchObject({
      passComplete: true,
      next: null,
      nextStep: 'You finished Reading maps.',
    });
    expect(passedFirst.nextLesson).toBeUndefined();
    expect(passedFirst.nextStep).not.toMatch(/[:—–]/);
  } finally {
    await client.close();
  }
});

test('passing a catalog lesson quiz names the next uncompleted lesson', async () => {
  const pack = await content;
  const app = createApp({
    db,
    content: pack,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const learner = await connect(app);
  const client = await learner.open();
  try {
    await data(client, 'start_course', { courseId: 'fixture-course' });
    let next = await data(client, 'get_next_activity', { lessonMode: 'check' });
    const { sessionId, activityId, conceptId } = next;
    expect(conceptId).toBe('vectors');
    const answerForStep = async (step: {
      question: { id: string };
      target: { kind?: string; itemId?: string };
    }) => {
      if (step.target.kind === 'lesson_quiz' && step.target.itemId) {
        const [item] = await db
          .select({ exerciseId: lessonQuizItems.exerciseId, seed: lessonQuizItems.seed })
          .from(lessonQuizItems)
          .where(eq(lessonQuizItems.id, step.target.itemId));
        return answerFor(pack, item?.exerciseId ?? step.question.id, item?.seed ?? 0);
      }
      return answerFor(pack, step.question.id);
    };
    for (let turn = 0; turn < 80 && next.next !== 'finish_quiz'; turn++) {
      if (next.next === 'submit_answer') {
        const answer = await answerForStep(next);
        const result = await data(client, 'submit_answer', { target: next.target, answer });
        if (result.status === 'self_check_required') {
          const saved = await data(client, 'submit_answer', {
            target: next.target,
            answer: {
              text:
                typeof answer === 'object' && answer && 'text' in answer
                  ? answer.text
                  : String(answer),
              metCriteria: result.rubric.map((item: { id: string }) => item.id),
            },
          });
          if (next.stage === 'lesson_quiz') {
            next = saved;
            continue;
          }
        } else if (next.stage === 'lesson_quiz') {
          next = result;
          continue;
        }
      } else if (next.next === 'advance_activity') {
        await data(client, 'advance_activity', {
          sessionId,
          activityId,
          action: next.action,
        });
      } else if (next.next === 'start_quiz') {
        next = await data(client, 'start_quiz', {
          quiz: { kind: 'lesson', conceptId, activityId },
        });
        continue;
      } else {
        throw new Error(`Unexpected lesson step ${next.next}`);
      }
      next = await data(client, 'get_next_activity', { sessionId, lessonMode: 'check' });
    }
    expect(next.next).toBe('finish_quiz');
    const completed = await data(client, 'finish_quiz', {
      quiz: { kind: 'lesson', conceptId, activityId },
    });
    expect(completed.activityCompleted).toBe(true);
    expect(completed.nextLesson).toMatchObject({
      conceptId: 'derivatives',
      courseId: 'fixture-course',
    });
    expect(completed.nextLesson.title).toBeTruthy();
    expect(completed.nextStep).toContain(completed.nextLesson.title);
    expect(completed.next).toBe('get_next_activity');
    expect(completed.nextStep).not.toMatch(/[:—–]/);
    expect((await call(client, 'finish_lesson_quiz', { conceptId, activityId })).isError).not.toBe(
      true,
    );
  } finally {
    await client.close();
  }
});

test('a forgotten final answer still hands off to the next unfinished private lesson', async () => {
  const app = createApp({
    db,
    content: await content,
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const client = await (await connect(app)).open();
  try {
    const first = await data(client, 'save_private_lesson', {
      lesson: privateLesson('Episode 1', 1),
    });
    const second = await data(client, 'save_private_lesson', {
      lesson: privateLesson('Episode 2', 2),
    });
    await completePrivatePass(client, first.id);
    const result = await data(client, 'answer_private_lesson', {
      ...first,
      attempt: 2,
      dontRemember: true,
    });
    expect(result).toMatchObject({
      correct: false,
      retry: false,
      passComplete: true,
      question: null,
      correctAnswer: 'The matching choice',
      feedback: 'The first option is correct.',
      next: 'open_draft',
      arguments: { id: second.id },
      nextLesson: { id: second.id, title: 'Episode 2', seriesId: series.id, position: 2 },
    });
    expect(result.nextStep).toContain('Episode 2');
    expect(result.nextStep).not.toMatch(/pass|[:—–]/i);
  } finally {
    await client.close();
  }
});
