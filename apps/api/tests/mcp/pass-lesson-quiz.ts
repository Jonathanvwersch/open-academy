import type { ContentIndex } from '@open-academy/engine';
import { answerFor } from '@open-academy/engine/simulator';
import { eq } from 'drizzle-orm';
import { expect } from 'vitest';
import type { Database } from '../../src/db/client.js';
import { lessonQuizItems } from '../../src/db/schema.js';
import { data } from './study-client.js';

export async function passLessonQuiz(
  db: Database,
  client: Parameters<typeof data>[0],
  pack: ContentIndex,
  next: Awaited<ReturnType<typeof data>>,
) {
  const { sessionId, activityId, conceptId } = next;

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
  return data(client, 'finish_quiz', {
    quiz: { kind: 'lesson', conceptId, activityId },
  });
}
