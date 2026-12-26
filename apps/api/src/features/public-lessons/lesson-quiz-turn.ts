import type { EngineResult } from '@open-academy/engine';
import type { LessonRunPayload } from '@open-academy/engine/api';
import { tutoring } from './tutoring.js';

type LessonQuiz = NonNullable<NonNullable<LessonRunPayload['run']>['quiz']['current']>;
type LessonQuizRef = { activityId: string; conceptId: string };

export function lessonQuizTurn(quiz: LessonQuiz, ref: LessonQuizRef) {
  const items = quiz.items.map((item, index) => ({ item, questionNumber: index + 1 }));
  const [current, upcoming] = items
    .filter(({ item }) => !item.answered && !item.locked && item.exercise)
    .slice(0, 2);
  const target = (itemId: string) => ({ kind: 'lesson_quiz' as const, ...ref, itemId });
  const present = ({ item, questionNumber }: (typeof items)[number]) => ({
    question: item.exercise,
    questionNumber,
    target: target(item.id),
  });
  const summary = {
    ...ref,
    quizAttemptId: quiz.attemptId,
    totalQuestions: quiz.items.length,
    unanswered: items.filter(({ item }) => !item.answered).length,
    answersEditable: true,
    savedAnswers: items
      .filter(({ item }) => item.answered && !item.locked)
      .map(({ item, questionNumber }) => ({
        questionNumber,
        target: { ...target(item.id), revise: true as const },
      })),
  };
  return current
    ? {
        ...summary,
        ...present(current),
        stage: 'lesson_quiz' as const,
        tutoring: tutoring('lesson_quiz', current.item.exercise?.type),
        upNext: upcoming
          ? {
              ...present(upcoming),
              canPresentWhileSaving: current.item.exercise?.type !== 'explain',
            }
          : null,
        next: 'submit_answer' as const,
      }
    : {
        ...summary,
        stage: 'lesson_quiz_finished' as const,
        upNext: null,
        next: 'finish_quiz' as const,
        arguments: { quiz: { kind: 'lesson' as const, ...ref } },
      };
}

export async function presentLessonQuiz(
  operation: Promise<EngineResult>,
  ref: LessonQuizRef,
): Promise<EngineResult> {
  const result = await operation;
  if (result.status >= 400) return result;
  const body = result.body as LessonRunPayload & { saved?: true };
  const quiz = body.run?.quiz.current;
  if (!quiz) return result;
  return {
    ...result,
    body: {
      ...(body.saved ? { saved: true } : {}),
      ...lessonQuizTurn(quiz, ref),
    },
  };
}
