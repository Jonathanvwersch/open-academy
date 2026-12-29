import { Rating } from 'ts-fsrs';
import type { Dimension } from '../course/schemas.js';
import { canonicalAnswer } from '../course/serialize.js';
import type { IndexedExercise } from '../course/types.js';
import { newReviewCard, reviewActivityRating, scheduleReviewWithDetails } from '../memory/fsrs.js';
import { calculateCredit } from '../memory/mastery.js';
import { applyImplicitRepetitions, getTopicSpeed } from '../memory/mastery-service.js';
import { updateActivityAndAdvance } from '../planner/activity-advance.js';
import { localDateKey } from '../progress/xp.js';
import { seededRandom } from '../seeded-random.js';
import type { LessonQuizEvidence, LessonStore } from '../store/lesson-store.js';
import type { PlacementReviewStore } from '../store/placement-review-store.js';
import { resolveLessonExercise } from './lesson-exercises.js';
import { listProblemsByPoint } from './lesson-queries.js';
import { scoreLessonQuiz, selectQuizItems } from './lesson-quiz.js';
import { deriveLessonState } from './lesson-runner.js';
import { type LessonRuntime, loadRunQuiz } from './run-recovery.js';
import type {
  Attachment,
  LessonCommand,
  LessonGrader,
  QuizAnswer,
  QuizSubmitHost,
} from './run-types.js';

function lessonQuizEvidence(
  exercise: IndexedExercise,
  grade: LessonQuizEvidence['grade'],
): LessonQuizEvidence {
  const { id, concept, dimension, role, contentVersion, target_seconds } = exercise;
  return {
    exercise: {
      id,
      concept,
      dimension,
      role,
      contentVersion,
      ...(target_seconds === undefined ? {} : { target_seconds }),
    },
    grade,
  };
}

function quizRandom(seed: string): () => number {
  let state = 0x811c9dc5;
  for (const character of seed) {
    state = Math.imul(state ^ character.charCodeAt(0), 0x01000193);
  }
  return seededRandom(state);
}

export async function startLessonQuiz(
  store: LessonStore,
  runtime: LessonRuntime,
  input: LessonCommand,
) {
  const { userId, conceptId, resolved } = input;
  const now = runtime.now();
  return store.transaction(async (tx) => {
    const run = await tx.getLessonRun(userId, { conceptId }, { forUpdate: true });
    if (!run) return { kind: 'not_found' as const };
    const problems = await listProblemsByPoint(tx, userId, run.id);
    const state = deriveLessonState(
      resolved.lesson,
      problems,
      resolved.index.exercisesById,
      run.quizPassedAt,
      run.attempt,
    );
    if (state.status === 'in_progress') return { kind: 'steps_incomplete' as const, run };
    const { quizAttempts: previousAttempts, quizItems: allQuizItems } = await tx.readLessonQuiz(
      userId,
      run.id,
    );
    const lastSubmittedAttempt = [...previousAttempts]
      .reverse()
      .find((attempt) => attempt.submittedAt !== null);
    const lastSubmittedAt = lastSubmittedAttempt?.submittedAt;
    if (!run.quizPassedAt && lastSubmittedAttempt?.passed === false && lastSubmittedAt) {
      const failedItems = allQuizItems.filter(
        (item) => item.quizAttemptId === lastSubmittedAttempt.id,
      );
      const missedPointIds = new Set(
        failedItems
          .filter((item) => item.correct !== null && item.correct < 1)
          .map((item) => item.knowledgePointId),
      );
      const reviewIncomplete = [...missedPointIds].some(
        (pointId) =>
          problems.filter(
            (problem) =>
              problem.practiceOnly &&
              problem.knowledgePointId === pointId &&
              problem.correct !== null &&
              problem.answeredAt !== null &&
              problem.answeredAt > lastSubmittedAt,
          ).length < 3,
      );
      if (reviewIncomplete) return { kind: 'review_required' as const, run };
    }
    if (run.status !== state.status) {
      await tx.patchLessonRun(userId, run.id, {
        status: state.status,
        completedAt: state.status === 'completed' ? (run.completedAt ?? now) : null,
        updatedAt: now,
      });
    }
    const openAttempt = previousAttempts.find((attempt) => attempt.submittedAt === null);
    if (openAttempt) return { kind: 'ready' as const, runId: run.id };
    const previousAttempt = previousAttempts.at(-1);

    const previousAttemptItems = previousAttempt
      ? allQuizItems.filter((item) => item.quizAttemptId === previousAttempt.id)
      : [];
    const selection = selectQuizItems({
      lesson: resolved.lesson,
      exercises: resolved.index.exercisesById,
      servedProblems: problems.map((problem) => ({
        exerciseId: problem.exerciseId,
        seed: problem.seed,
      })),
      previousAttemptItems,
      usedSeeds: new Set([
        ...problems.flatMap((problem) => (problem.seed === null ? [] : [problem.seed])),
        ...allQuizItems.flatMap((item) => (item.seed === null ? [] : [item.seed])),
      ]),
      seed: Math.floor(runtime.random() * 0x7fffffff),
    });
    if (selection.length === 0) return { kind: 'no_questions' as const, run };
    const attemptNo = Math.max(0, ...previousAttempts.map((attempt) => attempt.attemptNo)) + 1;
    await tx.insertLessonQuiz(
      userId,
      run.id,
      {
        attemptNo,
        startedAt: now,
        submittedAt: null,
        score: null,
        passed: null,
      },
      selection.map((item) => ({
        answer: null,
        evidence: null,
        correct: null,
        durationMs: null,
        attemptId: null,
        answeredAt: null,
        position: item.position,
        knowledgePointId: item.pointId,
        exerciseId: item.exerciseId,
        seed: item.seed,
      })),
    );
    return { kind: 'ready' as const, runId: run.id };
  });
}

export async function answerLessonQuiz(
  store: LessonStore,
  runtime: LessonRuntime,
  input: LessonCommand & QuizAnswer,
  grade: LessonGrader,
) {
  const { userId, conceptId, resolved } = input;
  const now = runtime.now();
  return store.transaction(async (tx) => {
    const run = await tx.getLessonRun(
      userId,
      { conceptId, quizItemId: input.itemId },
      { forUpdate: true },
    );
    if (!run) return { kind: 'not_found' as const };
    const { quizAttempts, quizItems } = await loadRunQuiz(
      tx,
      userId,
      run.id,
      resolved.lesson,
      resolved.index,
      runtime,
    );
    const item = quizItems.find((row) => row.id === input.itemId);
    if (!item) return { kind: 'not_found' as const };
    if (
      (input.expectedAnswered !== undefined &&
        input.expectedAnswered !== (item.answeredAt !== null)) ||
      item.attemptId ||
      quizAttempts.find((attempt) => attempt.id === item.quizAttemptId)?.submittedAt
    ) {
      return { kind: 'conflict' as const, runId: run.id };
    }
    const problems = await listProblemsByPoint(tx, userId, run.id);
    const runState = deriveLessonState(
      resolved.lesson,
      problems,
      resolved.index.exercisesById,
      run.quizPassedAt,
      run.attempt,
    );
    if (runState.status === 'in_progress') {
      return { kind: 'conflict' as const, runId: run.id };
    }
    const indexed = resolved.index.exercisesById.get(item.exerciseId);
    const exercise = indexed ? resolveLessonExercise(indexed, item.seed) : undefined;
    if (!exercise) return { kind: 'invalid' as const, feedback: 'Invalid answer' };
    const answer = canonicalAnswer(exercise, userId, input.answer);
    const graded = await grade(exercise, answer, {
      random: quizRandom(item.id),
      requireAnswer: true,
    });
    if (graded.status !== 'graded') return { kind: 'invalid' as const, feedback: graded.feedback };
    await tx.patchLessonQuizItem(userId, run.id, item.id, {
      answer,
      evidence: lessonQuizEvidence(exercise, graded),
      correct: graded.correct,
      durationMs: input.durationMs ?? null,
      answeredAt: now,
    });
    return { kind: 'answered' as const, runId: run.id };
  });
}

export async function submitLessonQuiz(
  store: PlacementReviewStore,
  runtime: LessonRuntime,
  input: LessonCommand & Attachment,
  host: QuizSubmitHost,
) {
  const { userId, conceptId, timeZone, resolved } = input;
  const now = runtime.now();
  return store.transaction(async (tx) => {
    const run = await tx.getLessonRun(userId, { conceptId }, { forUpdate: true });
    if (!run) return { kind: 'not_found' as const };
    const { quizAttempts, quizItems } = await loadRunQuiz(
      tx,
      userId,
      run.id,
      resolved.lesson,
      resolved.index,
      runtime,
    );
    const latestAttempt = quizAttempts.at(-1);
    if (!latestAttempt) return { kind: 'not_found' as const };
    if (latestAttempt.submittedAt) {
      return { kind: 'already_submitted' as const, runId: run.id };
    }
    const items = quizItems.filter((item) => item.quizAttemptId === latestAttempt.id);
    if (items.some((item) => item.answeredAt === null || item.correct === null)) {
      return { kind: 'unanswered' as const };
    }
    const pendingGrades: Array<{
      item: (typeof items)[number];
      evidence: LessonQuizEvidence;
    }> = [];
    for (const item of items) {
      if (item.attemptId !== null) continue;
      if (item.evidence) {
        pendingGrades.push({ item, evidence: item.evidence });
        continue;
      }
      const indexed = resolved.index.exercisesById.get(item.exerciseId);
      if (!indexed) continue;
      const exercise = resolveLessonExercise(indexed, item.seed);
      if (!exercise) return { kind: 'invalid_answer' as const, feedback: 'Invalid answer' };
      const graded = await host.grade(exercise, item.answer, { random: quizRandom(item.id) });
      if (graded.status !== 'graded') {
        return { kind: 'invalid_answer' as const, feedback: graded.feedback };
      }
      pendingGrades.push({ item, evidence: lessonQuizEvidence(exercise, graded) });
    }
    const finalItems = new Map(items.map((item) => [item.id, item]));
    for (const pending of pendingGrades) {
      const { exercise, grade: graded } = pending.evidence;
      const attemptId = runtime.newId();
      const gradedBy = graded.graded_by ?? 'deterministic';
      const credit = calculateCredit({
        correct: graded.correct,
        hintsUsed: 0,
        attemptNo: 1,
        gradedBy,
      });
      await tx.insertAttempt(userId, {
        id: attemptId,
        sessionId: input.sessionId ?? null,
        activityId: input.activityId ?? null,
        exerciseId: exercise.id,
        exerciseVersion: exercise.contentVersion,
        conceptId: exercise.concept,
        dimension: exercise.dimension,
        mode: 'assessment',
        answer: pending.item.answer,
        correct: graded.correct,
        credit,
        hintsUsed: 0,
        attemptNo: 1,
        gradedBy,
        feedback: { message: graded.feedback },
        mistakeCategory: graded.mistake_category ?? null,
        durationMs: pending.item.durationMs,
        createdAt: now,
      });
      await host.applyMastery(tx, {
        learnerId: userId,
        exercise,
        attemptId,
        correct: graded.correct,
        credit,
        hintsUsed: 0,
        attemptNo: 1,
        submitted: true,
        mode: 'assessment',
        gradedBy,
        createReviewCard: false,
        now,
        timeZone,
        enableFuzz: runtime.enableFsrsFuzz,
      });
      const updatedItem = await tx.patchLessonQuizItem(userId, run.id, pending.item.id, {
        evidence: pending.evidence,
        correct: graded.correct,
        attemptId,
      });
      if (!updatedItem) throw new Error('Unable to finalize lesson quiz item');
      finalItems.set(updatedItem.id, updatedItem);
    }
    const submittedItems = items.map((item) => finalItems.get(item.id) ?? item);
    const result = scoreLessonQuiz(submittedItems.map((item) => item.correct ?? 0));
    await tx.patchLessonQuizAttempt(userId, run.id, latestAttempt.id, {
      submittedAt: now,
      score: result.score,
      passed: result.passed,
    });
    let xpAwarded = 0;
    if (result.passed) {
      if (!run.quizPassedAt) {
        await tx.patchLessonRun(userId, run.id, {
          status: 'completed',
          quizPassedAt: now,
          completedAt: now,
          updatedAt: now,
        });
        const reviewsEnabled = (await tx.getSettings(userId))?.prefs.reviewsEnabled !== false;
        if (reviewsEnabled) await tx.setReviewCardSuspension(userId, [conceptId], null);
        const inserted = await tx.insertXpEventOnce(userId, {
          kind: 'quiz',
          sourceKey: `quiz:${run.id}`,
          conceptId,
          amount: items.length,
          earnedAt: now,
          localDate: localDateKey(now, timeZone),
        });
        if (inserted) xpAwarded = items.length;
        const itemsByDimension = new Map<Dimension, (typeof items)[number][]>();
        for (const item of reviewsEnabled ? submittedItems : []) {
          const exercise =
            item.evidence?.exercise ?? resolved.index.exercisesById.get(item.exerciseId);
          if (!exercise) continue;
          const dimensionItems = itemsByDimension.get(exercise.dimension) ?? [];
          dimensionItems.push(item);
          itemsByDimension.set(exercise.dimension, dimensionItems);
        }
        const dimensionRatings = new Map<Dimension, Rating>();
        const speed = await getTopicSpeed(tx, userId, conceptId);
        for (const [dimension, dimensionItems] of itemsByDimension) {
          const rating = reviewActivityRating(
            dimensionItems.map((item) => {
              const exercise =
                item.evidence?.exercise ?? resolved.index.exercisesById.get(item.exerciseId);
              return {
                correct: item.correct ?? 0,
                hintsUsed: 0,
                durationMs: item.durationMs,
                targetSeconds: exercise?.target_seconds,
              };
            }),
          );
          dimensionRatings.set(dimension, rating);
          const existingCard = await tx.getReviewCard(userId, conceptId, dimension, {
            forUpdate: true,
          });
          const scheduled = scheduleReviewWithDetails(
            existingCard?.fsrs ?? newReviewCard(now),
            now,
            rating,
            timeZone,
            runtime.enableFsrsFuzz,
            speed,
          );
          const card = {
            fsrs: scheduled.card,
            dueAt: scheduled.card.due,
            lastReviewAt: now,
            reps: scheduled.card.reps,
            lapses: scheduled.card.lapses,
          };
          if (existingCard) await tx.patchReviewCard(userId, existingCard.id, card);
          const cardId =
            existingCard?.id ??
            (await tx.insertReviewCard(userId, { conceptId, dimension, ...card })).id;
          await tx.appendReviewLog(userId, cardId, {
            attemptId: dimensionItems.find((item) => item.attemptId)?.attemptId ?? undefined,
            rating,
            fsrsLog: { ...scheduled.log, effectiveDueAt: scheduled.card.due },
            speed,
            rawDueAt: scheduled.rawDueAt,
            createdAt: now,
          });
        }
        const ratings = [...dimensionRatings.values()];
        if (
          dimensionRatings.size === itemsByDimension.size &&
          ratings.length > 0 &&
          !ratings.includes(Rating.Again)
        ) {
          await applyImplicitRepetitions(tx, {
            learnerId: userId,
            conceptId,
            rating: ratings.every((rating) => rating === Rating.Good) ? Rating.Good : Rating.Hard,
            index: resolved.index,
            now,
            timeZone,
            enableFuzz: runtime.enableFsrsFuzz,
          });
        }
      }
    } else if (!run.quizPassedAt) {
      await tx.patchLessonRun(userId, run.id, {
        status: 'quiz',
        completedAt: null,
        updatedAt: now,
      });
    }

    const attemptIds = submittedItems.flatMap((item) => (item.attemptId ? [item.attemptId] : []));
    const quizAnswerAttempts = attemptIds.length
      ? await tx.listAttempts(userId, { ids: attemptIds, order: 'unordered' })
      : [];
    const attachedActivityId =
      input.activityId ?? quizAnswerAttempts.find((answer) => answer.activityId)?.activityId;
    const plannedActivityIds = new Set<string>();
    if (attachedActivityId) {
      const [activityRow] = await tx.listActivities(userId, { ids: [attachedActivityId] });
      const sessionRow = activityRow
        ? await tx.lockSession(userId, activityRow.sessionId)
        : undefined;
      const session =
        sessionRow?.status === 'active'
          ? {
              ...sessionRow,
              activities: await tx.listActivities(userId, { sessionIds: [sessionRow.id] }),
            }
          : undefined;
      const sessionActivity = session?.activities.find((item) => item.id === attachedActivityId);
      if (sessionActivity?.kind === 'learn' && sessionActivity.conceptId === conceptId && session) {
        for (const row of session.activities) {
          if (row.status === 'planned') plannedActivityIds.add(row.id);
        }
        await updateActivityAndAdvance(tx, {
          userId,
          activityId: sessionActivity.id,
          completed: true,
          now,
          session,
          exerciseIds: sessionActivity.exerciseIds,
          progress: sessionActivity.progress,
          knowledgePointActivity: true,
        });
      }
    }
    return { kind: 'submitted' as const, runId: run.id, xpAwarded, plannedActivityIds };
  });
}
