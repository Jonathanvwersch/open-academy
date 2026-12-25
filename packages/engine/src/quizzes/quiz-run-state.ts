import { serializeExercise } from '../course/serialize.js';
import type { ContentIndex } from '../course/types.js';
import { answerDisplay, correctAnswerDisplay } from '../lessons/answer-display.js';
import type { FlowStore, TimedQuizItem, TimedQuizRun } from '../store/flow-store.js';
import {
  type QuizQuestion,
  quizAnswerIsLate,
  quizRetakeEligible,
  quizSeed,
  topicQuestions,
} from './mixed-quiz.js';
import { quizQuestionHistory } from './quiz-offer.js';

export async function currentQuizItems(
  store: FlowStore,
  learnerId: string,
  run: TimedQuizRun,
  content: ContentIndex,
  now: Date,
) {
  const items = await store.listTimedQuizItems(learnerId, [run.id]);
  if (run.finalizedAt) return items;
  const removed = items.filter(
    ({ question, answeredAt }) =>
      !answeredAt && !question.withdrawn && !content.exercisesById.has(question.exercise.id),
  );
  if (!removed.length) return items;
  const expired = quizAnswerIsLate(now, run.deadline);
  const usedKeys = expired
    ? new Set<string>()
    : (await quizQuestionHistory(store, learnerId)).usedKeys;
  for (const { reserve } of items) if (reserve) usedKeys.add(reserve.key);
  for (const item of removed) {
    const [replacement] = expired
      ? []
      : topicQuestions({
          content,
          topic: item.conceptId,
          difficulty: run.difficulty,
          seed: run.seed,
          count: 1,
          usedKeys,
        });
    if (replacement) {
      usedKeys.add(replacement.key);
      item.question = {
        ...replacement,
        previousKeys: [...(item.question.previousKeys ?? []), item.question.key],
      };
    } else {
      item.question = { ...item.question, withdrawn: true };
    }
    await store.patchTimedQuizItem(learnerId, run.id, item.position, { question: item.question });
  }
  return items;
}

export async function retakePlan(
  store: FlowStore,
  learnerId: string,
  run: TimedQuizRun,
  items: TimedQuizItem[],
  content: ContentIndex,
) {
  const [retake] = await store.listTimedQuizRuns(learnerId, { retakeOf: run.id });
  const eligible =
    run.retakeOf === null &&
    quizRetakeEligible(
      items.map((item) => ({
        correct: item.correct === true,
        followUp: item.followUp,
        reviewed: item.followUpActivityId !== null,
      })),
      Boolean(retake),
    );
  const seed = quizSeed(run.seed, 'retake') & 0x7fffffff;
  if (!eligible) return { id: retake?.id, seed, questions: null };
  const { seenKeys, usedKeys } = await quizQuestionHistory(store, learnerId);
  for (const { reserve } of items) if (reserve) usedKeys.add(reserve.key);
  const questions: Array<{ question: QuizQuestion }> = [];
  for (const { reserve, conceptId } of items) {
    const [question] =
      reserve && content.exercisesById.has(reserve.exercise.id) && !seenKeys.has(reserve.key)
        ? [reserve]
        : topicQuestions({
            content,
            topic: conceptId,
            difficulty: run.difficulty,
            seed,
            count: 1,
            usedKeys,
          });
    if (!question) continue;
    seenKeys.add(question.key);
    usedKeys.add(question.key);
    questions.push({ question });
  }
  return { id: retake?.id, seed, questions };
}

export async function quizPayload(
  store: FlowStore,
  learnerId: string,
  run: TimedQuizRun,
  content: ContentIndex,
  now: Date,
) {
  const items = (await currentQuizItems(store, learnerId, run, content, now)).filter(
    ({ question }) => !question.withdrawn,
  );
  const [activity] =
    run.finalizedAt && run.activityId
      ? await store.listActivities(learnerId, { ids: [run.activityId] })
      : [];
  const next = items.find((item) => !item.answeredAt);
  const exercise = next && serializeExercise(next.question.exercise, learnerId);
  const retake = run.finalizedAt && (await retakePlan(store, learnerId, run, items, content));
  return {
    id: run.id,
    sessionId: activity?.sessionId,
    startedAt: run.startedAt.toISOString(),
    deadline: run.deadline.toISOString(),
    serverNow: now.toISOString(),
    totalItems: items.length,
    unanswered: items.filter((item) => !item.answeredAt).length,
    expired: quizAnswerIsLate(now, run.deadline),
    retake: run.retakeOf !== null,
    question:
      !run.finalizedAt && next && exercise && !quizAnswerIsLate(now, run.deadline)
        ? {
            position: next.position,
            number: items.indexOf(next) + 1,
            exercise: {
              id: next.question.exercise.id,
              type: next.question.exercise.type,
              concept: next.conceptId,
              prompt: next.question.exercise.prompt,
              multi: exercise.multi,
              options: exercise.options,
            },
          }
        : null,
    result: retake && {
      score: run.score,
      xpAwarded: run.xpAwarded,
      topics: items
        .filter((item) => item.followUp)
        .map((item) => ({
          conceptId: item.conceptId,
          title: content.conceptsById.get(item.conceptId)?.title ?? item.conceptId,
          missed: item.correct !== true,
          reviewed: item.followUpActivityId !== null,
        })),
      retake: { id: retake.id, eligible: Boolean(retake.questions?.length) },
    },
  };
}

export async function readTimedQuizReview(
  store: FlowStore,
  learnerId: string,
  quizId: string | undefined,
  content: ContentIndex,
) {
  const [run] = await store.listTimedQuizRuns(
    learnerId,
    quizId ? { id: quizId } : { latestFinalized: true },
  );
  if (!run) return { kind: 'not_found' as const, error: 'Quiz not found' };
  if (!run.finalizedAt)
    return { kind: 'conflict' as const, error: 'Finish the timed quiz before reviewing it' };
  const items = (await store.listTimedQuizItems(learnerId, [run.id]))
    .filter(({ question }) => !question.withdrawn)
    .sort((left, right) => left.position - right.position);
  return {
    kind: 'ok' as const,
    body: {
      quizId: run.id,
      score: run.score,
      questions: items.flatMap(({ question, submission, conceptId, correct }, index) => {
        if (!submission) return [];
        const { exercise } = question;
        return [
          {
            number: index + 1,
            conceptId,
            title: content.conceptsById.get(conceptId)?.title ?? conceptId,
            question: serializeExercise(exercise, learnerId),
            yourAnswer: answerDisplay(exercise, submission.answer),
            correct,
            correctAnswer: correctAnswerDisplay(exercise),
            solution: exercise.solution ?? '',
          },
        ];
      }),
      unanswered: items.filter(({ submission }) => !submission).length,
    },
  };
}
