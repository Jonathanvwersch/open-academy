import type { QuizPayload } from '../api/quizzes.js';
import type { ContentIndex } from '../course/types.js';
import { buildEncompassingIndex } from '../graph/encompassing.js';
import { quizTargetSeconds } from '../quizzes/mixed-quiz.js';
import { processActivity } from './activity-actions.js';
import type { SimulatorAudit } from './audit.js';
import { recordOutcome, wantsCorrect } from './decisions.js';
import type { SimulatorDriver } from './driver.js';
import { quizEvidence } from './invariants/quiz.js';
import type { ProfileRuntime, SimActivity } from './runtime-types.js';
import { answerFor, wrongAnswerFor } from './support.js';
import { object, text } from './value.js';

export async function processTimedQuiz(
  api: SimulatorDriver,
  audit: SimulatorAudit,
  content: ContentIndex,
  runtime: ProfileRuntime,
  now: Date,
  day: number,
  courseId: string,
  sessionId: string,
  activity: SimActivity,
) {
  const userId = api.userId ?? '';
  const original = await api.require<QuizPayload>(
    {
      kind: 'startTimedQuiz',
      body: {
        sessionId,
        activityId: activity.id,
      },
    },
    api.nextQuizTime(now),
  );
  const runItems = (id: string) => audit.timedQuizItems(id);
  const firstItems = await runItems(original.id);
  const [lessons, confirmedGrants] = await Promise.all([
    audit.completedLessonTopics(userId),
    audit.confirmedGrantTopics(userId),
  ]);
  const learned = new Set([...lessons, ...confirmedGrants]);
  const history = await audit.timedQuizHistory(userId);
  const fingerprint = (question: (typeof firstItems)[number]['question']) =>
    question.exercise.prompt.trim().replace(/\s+/g, ' ');
  const encompassing = buildEncompassingIndex(content);
  const selectionEvidence = async (id: string, originalRun: boolean) => {
    const items = id === original.id ? firstItems : await runItems(id);
    const topics = items.map((item) => item.conceptId);
    const keys = items.map((item) => fingerprint(item.question));
    const historyKeys = new Set(
      history.filter(({ runId }) => id !== runId).map(({ question }) => fingerprint(question)),
    );
    const unknownTopics = topics.filter((topic) => !learned.has(topic));
    const repeatedQuestions = keys.filter(
      (key, index) => keys.indexOf(key) < index || historyKeys.has(key),
    );
    const overlap = topics.filter((topic) =>
      topics.some((other) => encompassing.ancestors(topic).has(other)),
    );
    const sameTopics =
      originalRun || topics.every((topic, i) => topic === firstItems[i]?.conceptId);
    quizEvidence(
      runtime,
      day,
      'P25',
      {
        topics,
        unknownTopics,
        repeatedQuestions,
        overlap,
        sameTopics,
        retake: !originalRun,
      },
      topics.length !== 8 ||
        new Set(topics).size !== 8 ||
        unknownTopics.length > 0 ||
        repeatedQuestions.length > 0 ||
        overlap.length > 0 ||
        !sameTopics
        ? 'Quiz contains an unlearned, overlapping or repeated question, or changed retake topics'
        : undefined,
    );
    return items;
  };
  const run = async (start: QuizPayload, items: typeof firstItems, timeout: boolean) => {
    const quizId = start.id;
    const startedAt = new Date(start.startedAt);
    let current = start;
    let received = startedAt;
    for (const item of items.slice(0, timeout ? 1 : items.length)) {
      if (!current.question) break;
      const exercise = item.question.exercise;
      const scriptedSlowAnswer = timeout && item.position === 0;
      const correct =
        scriptedSlowAnswer ||
        wantsCorrect(runtime, exercise.concept, day, activity.id, exercise.id);
      const answeredAt = scriptedSlowAnswer
        ? new Date(+startedAt + quizTargetSeconds(exercise) * 1000 + 1000)
        : startedAt;
      const answer = correct
        ? answerFor(content, exercise.id, item.question.seed)
        : wrongAnswerFor(content, exercise.id, item.question.seed);
      current = await api.require<QuizPayload>(
        {
          kind: 'answerTimedQuiz',
          quizId,
          body: {
            position: item.position,
            questionId: exercise.id,
            answer,
          },
        },
        answeredAt,
      );
      recordOutcome(runtime, exercise.concept, day, Number(correct));
      if (item.position === 0)
        current = await api.require<QuizPayload>({ kind: 'timedQuiz', quizId }, answeredAt);
    }
    const persisted = await runItems(start.id);
    const expectedScore = persisted.filter((item) => item.correct === true).length / items.length;
    let lateStatus: number | undefined;
    if (timeout && current.question) {
      const item = items[current.question.position];
      received = new Date(start.deadline);
      lateStatus = (
        await api.call(
          {
            kind: 'answerTimedQuiz',
            quizId,
            body: {
              position: item.position,
              questionId: item.question.exercise.id,
              answer: answerFor(content, item.question.exercise.id, item.question.seed),
            },
          },
          received,
        )
      ).status;
    }
    const finalizedAt = api.nextQuizTime(received);
    const result = await api.require<QuizPayload>(
      { kind: 'finalizeTimedQuiz', quizId },
      finalizedAt,
    );
    const repeated = await api.require<QuizPayload>(
      { kind: 'finalizeTimedQuiz', quizId },
      finalizedAt,
    );
    const awards = await audit.xpAmounts(userId, `mixed-quiz:${start.id}`);
    const expectedXp = start.retake
      ? 0
      : Math.round(
          Math.ceil((Date.parse(start.deadline) - Date.parse(start.startedAt)) / 60_000) *
            expectedScore,
        );
    quizEvidence(
      runtime,
      day,
      'P27',
      {
        startedAt: start.startedAt,
        finalizedAt: finalizedAt.toISOString(),
        deadline: start.deadline,
        afterRefresh: current.deadline,
        expectedScore,
        score: result.result?.score,
        lateStatus,
        expectedXp,
        xp: result.result?.xpAwarded,
        awardCount: awards.length,
        retake: start.retake,
      },
      current.id !== start.id ||
        current.startedAt !== start.startedAt ||
        current.deadline !== start.deadline ||
        (timeout && lateStatus !== 409) ||
        result.result?.score !== expectedScore ||
        repeated.result?.score !== expectedScore ||
        result.result?.xpAwarded !== expectedXp ||
        awards.length !== Number(!start.retake)
        ? 'Refresh, timeout, final score, or idempotent award did not preserve the quiz'
        : undefined,
    );
    return { result, received: finalizedAt };
  };
  const items = await selectionEvidence(original.id, !original.retake);
  const { result, received } = await run(original, items, runtime.profile === 'scenario-quizzes');
  const finalizedItems = await runItems(original.id);
  const missed = finalizedItems
    .filter((item) => item.correct !== true)
    .map((item) => item.conceptId);
  const slowCorrect = finalizedItems
    .filter(
      (item) =>
        item.correct === true &&
        (item.latencyMs ?? 0) > quizTargetSeconds(item.question.exercise) * 1000,
    )
    .map((item) => item.conceptId);
  if (missed.length === 0 || original.retake) {
    return { lessons: 0, reviews: 0, reviewAttempts: 0 };
  }
  const quizId = original.id;
  const earlyRetake = await api.call({ kind: 'retakeTimedQuiz', quizId }, received);
  const followUpTopics = [...missed, ...slowCorrect];
  const dueCards = await audit.reviewCardDueDates(userId, followUpTopics);
  const dueNowTopics = followUpTopics.filter((topic) =>
    dueCards.some((card) => card.conceptId === topic && card.dueAt <= received),
  );
  const followUpAt = api.nextQuizTime(received);
  const followUps = await api.call({ kind: 'timedQuizFollowUps', quizId }, followUpAt);
  let reviews = 0;
  let reviewAttempts = 0;
  if (followUps.ok) {
    const id = text(object(followUps.data).sessionId);
    if (!id) throw new Error('Follow-ups did not return a session id');
    const session = await api.require<{ activities: SimActivity[] }>(
      { kind: 'session', sessionId: id },
      followUpAt,
    );
    for (const review of session.activities) {
      const reviewAt = api.nextQuizTime(followUpAt);
      runtime.activityKeyById.set(review.id, `day:${day}|quiz-follow-up|${review.conceptId}`);
      const result = await processActivity(
        api,
        audit,
        content,
        runtime,
        reviewAt,
        day,
        courseId,
        id,
        review,
      );
      reviews += result.reviews;
      reviewAttempts += result.reviewAttempts;
    }
    await api.require({ kind: 'endSession', sessionId: id }, api.nextQuizTime(followUpAt));
  }
  const after = await api.require<QuizPayload>(
    { kind: 'timedQuiz', quizId },
    api.nextQuizTime(followUpAt),
  );
  const reviewed =
    after.result?.topics.filter((topic) => topic.reviewed).map((topic) => topic.conceptId) ?? [];
  const evidence = {
    missed,
    slowCorrect,
    dueNowTopics,
    reviewed,
    earlyRetakeStatus: earlyRetake.status,
    listedTopics: result.result?.topics.map((topic) => topic.conceptId),
    eligibleAfterFollowUps: after.result?.retake.eligible,
  };
  quizEvidence(
    runtime,
    day,
    'P26',
    evidence,
    earlyRetake.status !== 409 ||
      !after.result?.retake.eligible ||
      followUpTopics.some((topic) => !reviewed.includes(topic) || !dueNowTopics.includes(topic))
      ? 'A missed or slow topic lacked an immediate follow-up or the retake gate failed'
      : undefined,
  );
  if (after.result?.retake.eligible) {
    const retake = await api.require<QuizPayload>(
      { kind: 'retakeTimedQuiz', quizId },
      api.nextQuizTime(followUpAt),
    );
    const retakeItems = await selectionEvidence(retake.id, false);
    await run(retake, retakeItems, false);
  }
  return { lessons: 0, reviews, reviewAttempts };
}
