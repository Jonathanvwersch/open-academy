import { canonicalAnswer } from '../course/serialize.js';
import { keyPrereqsForPoint } from '../graph/prerequisites.js';
import { startOfNextCalendarDay } from '../memory/fsrs.js';
import { calculateCredit } from '../memory/mastery.js';
import { openTargetedReviews } from '../memory/remediation-flags.js';
import { placementGrantStates } from '../placement/grant-commands.js';
import { conditionalPrerequisites } from '../placement/grants.js';
import { LESSON_STEP_XP, localDateKey } from '../progress/xp.js';
import type { LessonStore } from '../store/lesson-store.js';
import type { PlacementReviewStore } from '../store/placement-review-store.js';
import { correctAnswerDisplay } from './answer-display.js';
import { answerOptionsFor } from './answer-options.js';
import { resolveLessonExercise } from './lesson-exercises.js';
import { listProblemsByPoint } from './lesson-queries.js';
import { isLessonRetryReady } from './lesson-retry.js';
import { deriveLessonState, selectNextProblem } from './lesson-runner.js';
import { type LessonRuntime, loadRunProblems, serveNextRunProblem } from './run-recovery.js';
import type { LessonCommand, ProblemAnswer, ProblemAnswerHost } from './run-types.js';

export async function startLessonRun(
  store: LessonStore,
  runtime: LessonRuntime,
  input: LessonCommand & { reconcileProgress?: boolean },
) {
  const { userId, conceptId, timeZone, resolved } = input;
  const now = runtime.now();
  return store.transaction(async (tx) => {
    let existing = await tx.getLessonRun(userId, { conceptId }, { forUpdate: true });
    if (!existing) {
      existing =
        (await tx.insertLessonRunIfAbsent(userId, {
          conceptId,
          status: 'in_progress',
          startedAt: now,
          updatedAt: now,
          completedAt: null,
          quizPassedAt: null,
          attempt: 1,
          haltedAt: null,
          retryAfter: null,
          haltedPointIndex: null,
          haltCount: 0,
        })) ?? (await tx.getLessonRun(userId, { conceptId }, { forUpdate: true }));
    }
    if (!existing) throw new Error('Unable to create lesson run');
    const { rows: problems } = await loadRunProblems(tx, userId, existing.id, resolved.index);
    let state = deriveLessonState(
      resolved.lesson,
      problems,
      resolved.index.exercisesById,
      existing.quizPassedAt,
      existing.attempt,
    );
    if (existing.status === 'needs_retry') {
      if (!isLessonRetryReady(existing.retryAfter, false, now)) {
        return { kind: 'retry_tomorrow' as const };
      }
      const openFlags = await tx.listRemediationFlags(userId, { conceptId, status: 'open' });
      const reviewFirstIds = [
        ...new Set(openFlags.map((flag) => flag.targetPrereqId ?? conceptId)),
      ];
      if (!isLessonRetryReady(existing.retryAfter, openFlags.length > 0, now)) {
        return {
          kind: 'review_first' as const,
          titles: reviewFirstIds.map((id) => resolved.index.conceptsById.get(id)?.title ?? id),
        };
      }
      existing = await tx.patchLessonRun(userId, existing.id, {
        attempt: existing.attempt + 1,
        status: 'in_progress',
        retryAfter: null,
        updatedAt: now,
        completedAt: null,
      });
      state = deriveLessonState(
        resolved.lesson,
        problems,
        resolved.index.exercisesById,
        existing.quizPassedAt,
        existing.attempt,
      );
    } else if (state.halted) {
      existing = await tx.patchLessonRun(userId, existing.id, {
        attempt: existing.attempt + 1,
        status: 'in_progress',
        haltedAt: null,
        retryAfter: null,
        updatedAt: now,
        completedAt: null,
      });
      state = deriveLessonState(
        resolved.lesson,
        problems,
        resolved.index.exercisesById,
        existing.quizPassedAt,
        existing.attempt,
      );
    }
    // Repair completion earned under the old tutor-exclusion rule only on an explicit write.
    // Unique source keys retain historical awards and make repeated recovery safe.
    const passedPoints = state.points.filter((point) => point.status === 'passed');
    if (input.reconcileProgress && passedPoints.length) {
      for (const point of passedPoints) {
        await tx.insertXpEventOnce(userId, {
          kind: 'knowledge_point',
          sourceKey: `kp:${existing.id}:${point.id}`,
          conceptId,
          amount: LESSON_STEP_XP,
          earnedAt: now,
          localDate: localDateKey(now, timeZone),
        });
      }
    }
    if (state.status !== 'in_progress') {
      if (existing.status !== state.status) {
        existing = await tx.patchLessonRun(userId, existing.id, {
          status: state.status,
          updatedAt: now,
          completedAt: state.status === 'completed' ? (existing.completedAt ?? now) : null,
        });
      }
      return { kind: 'ready' as const, run: existing };
    }
    if (existing.status !== 'in_progress') {
      existing = await tx.patchLessonRun(userId, existing.id, {
        status: 'in_progress',
        updatedAt: now,
        completedAt: null,
      });
    }
    await serveNextRunProblem(
      tx,
      userId,
      existing,
      resolved.lesson,
      resolved.index,
      problems,
      state,
      now,
      runtime.random,
    );
    return { kind: 'ready' as const, run: existing };
  });
}

export async function practiceLessonPoint(
  store: LessonStore,
  runtime: LessonRuntime,
  input: LessonCommand & { pointId: string; warmup?: boolean },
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
    const pointState = state.points.find((item) => item.id === input.pointId);
    if (pointState?.status !== 'passed') return { kind: 'not_passed' as const, run };
    let availableProblems = problems;
    let warmupComplete = false;
    if (input.warmup) {
      const { quizAttempts, quizItems } = await tx.readLessonQuiz(userId, run.id);
      const latestQuizAttempt = quizAttempts.at(-1);
      const latestSubmittedAt = latestQuizAttempt?.submittedAt;
      if (!run.quizPassedAt && latestQuizAttempt?.passed === false && latestSubmittedAt) {
        const pointWasMissed = quizItems
          .filter((item) => item.quizAttemptId === latestQuizAttempt.id)
          .some(
            (item) =>
              item.knowledgePointId === input.pointId && item.correct !== null && item.correct < 1,
          );
        const answeredSinceFailure = problems.filter(
          (problem) =>
            problem.practiceOnly &&
            problem.knowledgePointId === input.pointId &&
            problem.correct !== null &&
            problem.answeredAt !== null &&
            problem.answeredAt > latestSubmittedAt,
        ).length;
        warmupComplete = !pointWasMissed || answeredSinceFailure >= 3;
      } else {
        warmupComplete = true;
      }
    }
    const pending = availableProblems.find((item) => item.practiceOnly && item.answeredAt === null);
    if (pending?.knowledgePointId === input.pointId && !warmupComplete) {
      return { kind: 'ready' as const, run };
    }
    if (pending) {
      await tx.deleteLessonProblems(userId, run.id, [pending.id]);
      availableProblems = availableProblems.filter((item) => item.id !== pending.id);
    }
    if (warmupComplete) return { kind: 'review_complete' as const, run };
    const point = resolved.lesson.knowledge_points?.find((item) => item.id === input.pointId);
    if (!point) return { kind: 'not_found' as const };
    const pointRows = availableProblems
      .filter((problem) => problem.knowledgePointId === point.id)
      .map(({ exerciseId, seed, position, correct, servedAt }) => ({
        exerciseId,
        seed,
        position,
        correct,
        servedAt,
      }));
    const usedSeeds = new Set(
      availableProblems.flatMap((problem) => (problem.seed === null ? [] : [problem.seed])),
    );
    const selection = selectNextProblem(
      point,
      resolved.index.exercisesById,
      pointRows,
      Math.floor(runtime.random() * 0x7fffffff),
      usedSeeds,
    );
    if (!selection) return { kind: 'no_problem' as const, run };
    await tx.insertLessonProblem(userId, run.id, {
      knowledgePointId: point.id,
      round: pointState.round,
      position: selection.position,
      exerciseId: selection.exerciseId,
      seed: selection.seed,
      practiceOnly: true,
      assisted: false,
      servedAt: now,
      answeredAt: null,
      correct: null,
      attemptId: null,
    });
    return { kind: 'ready' as const, run };
  });
}

export async function answerLessonProblem<S extends PlacementReviewStore>(
  store: S,
  runtime: LessonRuntime,
  input: LessonCommand & ProblemAnswer,
  host: ProblemAnswerHost<S>,
) {
  const { userId, conceptId, timeZone, resolved } = input;
  const now = runtime.now();
  return store.transaction(async (tx) => {
    const joined = await tx.lockLessonProblem(userId, conceptId, input.problemId);
    if (!joined) return { kind: 'not_found' as const };
    if (joined.problem.answeredAt) return { kind: 'conflict' as const, runId: joined.run.id };
    const allProblems = await listProblemsByPoint(tx, userId, joined.run.id);
    const stateBeforeAnswer = deriveLessonState(
      resolved.lesson,
      allProblems,
      resolved.index.exercisesById,
      joined.run.quizPassedAt,
      joined.run.attempt,
    );
    const pendingPractice = allProblems.find(
      (problem) => problem.practiceOnly && problem.answeredAt === null,
    );
    const expectedPending = joined.problem.practiceOnly
      ? pendingPractice?.id === joined.problem.id &&
        stateBeforeAnswer.points.find((point) => point.id === joined.problem.knowledgePointId)
          ?.status === 'passed'
      : stateBeforeAnswer.pending?.id === joined.problem.id &&
        stateBeforeAnswer.status === 'in_progress' &&
        !stateBeforeAnswer.halted;
    if (!expectedPending) {
      return { kind: 'conflict' as const, runId: joined.run.id };
    }
    const indexed = resolved.index.exercisesById.get(joined.problem.exerciseId);
    if (!indexed) return { kind: 'not_found' as const };
    if (
      joined.run.status === 'needs_retry' ||
      (joined.run.status === 'completed' && !joined.problem.practiceOnly)
    ) {
      return { kind: 'conflict' as const, runId: joined.run.id };
    }
    if (input.mcpSubmission === 'hold') {
      await tx.patchLessonProblem(userId, joined.run.id, joined.problem.id, {
        mcpSubmissionHeld: true,
      });
      return { kind: 'held' as const };
    }
    if (joined.problem.mcpSubmissionHeld && input.mcpSubmission === 'submit') {
      return { kind: 'confirmation_required' as const };
    }
    const exercise = resolveLessonExercise(indexed, joined.problem.seed);
    if (!exercise) return { kind: 'invalid' as const, feedback: 'Invalid answer' };
    if (input.revealSolution) {
      await tx.patchLessonProblem(userId, joined.run.id, joined.problem.id, {
        answeredAt: now,
        correct: null,
        assisted: true,
      });
      return {
        kind: 'explained' as const,
        solution: exercise.solution,
        correctAnswer: correctAnswerDisplay(exercise),
        answerOptions: answerOptionsFor(exercise, null, true),
      };
    }
    const answer = canonicalAnswer(exercise, userId, input.answer);
    const graded = await host.grade(exercise, answer, {
      random: runtime.random,
      requireAnswer: true,
    });
    if (graded.status !== 'graded') return { kind: 'invalid' as const, feedback: graded.feedback };
    const tutorHelped = await host.hasTutorReply(tx, userId, joined.problem.id);
    const attemptId = runtime.newId();
    const credit = calculateCredit({
      correct: graded.correct,
      hintsUsed: 0,
      attemptNo: 1,
      gradedBy: graded.graded_by ?? 'deterministic',
    });
    await tx.insertAttempt(userId, {
      id: attemptId,
      sessionId: input.sessionId ?? null,
      activityId: input.activityId ?? null,
      exerciseId: exercise.id,
      exerciseVersion: exercise.contentVersion,
      conceptId: exercise.concept,
      dimension: exercise.dimension,
      mode: 'practice',
      answer,
      correct: graded.correct,
      credit,
      hintsUsed: 0,
      attemptNo: 1,
      gradedBy: graded.graded_by ?? 'deterministic',
      feedback: { message: graded.feedback },
      mistakeCategory: graded.mistake_category ?? null,
      durationMs: input.durationMs ?? null,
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
      tutorHelped,
      mode: 'practice',
      gradedBy: graded.graded_by ?? 'deterministic',
      createReviewCard: false,
      now,
      timeZone: timeZone,
      enableFuzz: runtime.enableFsrsFuzz,
    });
    await tx.patchLessonProblem(userId, joined.run.id, joined.problem.id, {
      answeredAt: now,
      correct: graded.correct,
      ...(joined.problem.applicationCheck ? { assisted: tutorHelped } : {}),
      attemptId,
    });
    const problems = await tx.listLessonProblems(userId, joined.run.id);
    const previous = deriveLessonState(
      resolved.lesson,
      problems.filter((item) => item.id !== joined.problem.id),
      resolved.index.exercisesById,
      joined.run.quizPassedAt,
      joined.run.attempt,
    );
    const state = deriveLessonState(
      resolved.lesson,
      problems,
      resolved.index.exercisesById,
      joined.run.quizPassedAt,
      joined.run.attempt,
    );
    const point = state.points.find((item) => item.id === joined.problem.knowledgePointId);
    let xpAwarded = 0;
    if (
      !joined.problem.practiceOnly &&
      point?.status === 'passed' &&
      previous.points.find((item) => item.id === point.id)?.status !== 'passed'
    ) {
      const inserted = await tx.insertXpEventOnce(userId, {
        kind: 'knowledge_point',
        sourceKey: `kp:${joined.run.id}:${point.id}`,
        conceptId,
        amount: LESSON_STEP_XP,
        earnedAt: now,
        localDate: localDateKey(now, timeZone),
      });
      if (inserted) xpAwarded = LESSON_STEP_XP;
    }
    if (!joined.problem.practiceOnly) {
      const halted = state.halted;
      if (!previous.halted && halted !== undefined) {
        const haltedAt = now;
        const retryAfter = startOfNextCalendarDay(now, timeZone);
        const keyPrereqIds = keyPrereqsForPoint(resolved.index, conceptId, halted.pointId);
        await openTargetedReviews(tx, {
          learnerId: userId,
          conceptId,
          prerequisiteIds: conditionalPrerequisites(
            keyPrereqIds,
            await placementGrantStates(tx, userId),
          ),
          attemptId,
          now,
        });
        if (joined.run.haltedPointIndex !== null && halted.index <= joined.run.haltedPointIndex) {
          const openFlags = keyPrereqIds.length
            ? await tx.listRemediationFlags(userId, {
                conceptId,
                status: 'open',
                targetPrereqIds: keyPrereqIds,
              })
            : [];
          const alreadyOpen = new Set(
            openFlags.flatMap((flag) => (flag.targetPrereqId ? [flag.targetPrereqId] : [])),
          );
          const flagsToInsert = keyPrereqIds
            .filter((targetPrereqId) => !alreadyOpen.has(targetPrereqId))
            .map((targetPrereqId) => ({
              conceptId,
              targetPrereqId,
              openedByAttemptId: attemptId,
              status: 'open' as const,
              createdAt: now,
              resolvedAt: null,
            }));
          await tx.insertRemediationFlags(userId, flagsToInsert);
        }
        await tx.patchLessonRun(userId, joined.run.id, {
          status: 'needs_retry',
          haltedAt,
          retryAfter,
          haltedPointIndex: halted.index,
          haltCount: joined.run.haltCount + 1,
          updatedAt: now,
          completedAt: null,
        });
      } else {
        await tx.patchLessonRun(userId, joined.run.id, {
          status: state.status,
          updatedAt: now,
          completedAt: state.status === 'completed' ? now : null,
        });
        if (input.mcpSubmission && state.currentPointId === joined.problem.knowledgePointId) {
          await serveNextRunProblem(
            tx,
            userId,
            joined.run,
            resolved.lesson,
            resolved.index,
            problems,
            state,
            now,
            runtime.random,
          );
        }
      }
    }
    return {
      kind: 'answered' as const,
      runId: joined.run.id,
      correct: graded.correct,
      feedback: graded.feedback,
      solution: exercise.solution,
      xpAwarded,
    };
  });
}
