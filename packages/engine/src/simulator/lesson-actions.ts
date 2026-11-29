import type { ContentIndex } from '../course/types.js';
import { keyPrereqsForPoint } from '../graph/prerequisites.js';
import type { SimulatorAudit } from './audit.js';
import { answerForProfile, recordOutcome, wantsCorrect } from './decisions.js';
import type { SimulatorDriver } from './driver.js';
import { addViolation } from './invariants/audit-support.js';
import { questionWasLearned } from './invariants/course-page.js';
import { isOverplacedGap } from './placement.js';
import { readProgress } from './reads.js';
import type { LearnerProgress, ProfileRuntime } from './runtime-types.js';
import { list, numeric, object, text } from './value.js';

export async function auditP4(
  runtime: ProfileRuntime,
  day: number,
  courseId: string,
  conceptId: string,
  progress: LearnerProgress,
  content: ContentIndex,
) {
  if (!questionWasLearned(conceptId, progress, content)) {
    addViolation(runtime, day, 'P4', conceptId, [conceptId], {
      courseId,
      conceptId,
    });
  }
}

async function missedQuizPointIds(audit: SimulatorAudit, runId: string): Promise<string[]> {
  const quizAttempts = await audit.lessonQuizAttempts(runId);
  const lastAttempt = quizAttempts.at(-1);
  if (lastAttempt?.passed !== false || !lastAttempt?.submittedAt) return [];
  const items = await audit.lessonQuizItems(lastAttempt.id);
  return [
    ...new Set(
      items
        .filter((item) => item.correct !== null && item.correct < 1)
        .map((item) => item.knowledgePointId),
    ),
  ];
}

async function answerLessonProblem(
  api: SimulatorDriver,
  content: ContentIndex,
  runtime: ProfileRuntime,
  now: Date,
  day: number,
  conceptId: string,
  activityId: string,
  runPath: string,
  pending: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const problemId = text(pending.id);
  const exerciseId = text(pending.exerciseId) ?? text(object(pending.exercise).id);
  if (!problemId || !exerciseId) throw new Error(`Missing lesson problem for ${conceptId}`);
  const problemConceptId = content.exercisesById.get(exerciseId)?.concept ?? conceptId;
  const pointId = text(pending.knowledgePointId);
  const weakPoint = Boolean(
    pointId &&
      keyPrereqsForPoint(content, conceptId, pointId).some(
        (prereqId) =>
          (runtime.weakPrereqs.includes(prereqId) &&
            !runtime.completedRemedialReviews.has(prereqId)) ||
          isOverplacedGap(runtime.placement, prereqId),
      ),
  );
  const intendedCorrect =
    !weakPoint && wantsCorrect(runtime, problemConceptId, day, activityId, exerciseId);
  const answer = answerForProfile(content, exerciseId, numeric(pending.seed), intendedCorrect);
  const response = await api.call(
    {
      kind: 'answerLessonProblem',
      conceptId,
      body: {
        problemId,
        activityId,
        answer,
        durationMs: 5_000,
      },
    },
    now,
  );
  if (!response.ok) {
    throw new Error(
      `POST ${runPath}/answer failed (${response.status}) for ${exerciseId}: ${JSON.stringify(response.data)}`,
    );
  }
  const result = object(response.data);
  recordOutcome(runtime, problemConceptId, day, numeric(result.correct, intendedCorrect ? 1 : 0));
  const run = object(result.state);
  if (run.status === 'needs_retry') {
    const halted = object(run.halted);
    const haltedPointId = text(halted.pointId);
    const haltedIndex = numeric(halted.index, -1);
    const previousIndex = runtime.lastHaltedPointIndex.get(conceptId);
    const targetPrereqIds = haltedPointId
      ? keyPrereqsForPoint(content, conceptId, haltedPointId)
      : [];
    const noProgress = previousIndex !== undefined && haltedIndex <= previousIndex;
    if (haltedPointId) {
      runtime.haltEvents.push({ day, conceptId, pointId: haltedPointId, noProgress });
    }
    runtime.awaitingRetryStart.add(conceptId);
    if (noProgress && targetPrereqIds.length > 0) {
      runtime.noProgressHalts.set(conceptId, {
        day,
        targetPrereqIds,
        reviewed: false,
      });
    }
    for (const flag of list(object(run.retry).reviewFirst)) {
      const prerequisiteId = text(object(flag).id);
      if (!prerequisiteId) continue;
      const key = `${conceptId}|${prerequisiteId}`;
      if (runtime.openFlagKeys.has(key)) continue;
      runtime.openFlagKeys.add(key);
      runtime.remediationFlagEvents.push({ day, conceptId, prerequisiteId });
    }
    runtime.lastHaltedPointIndex.set(conceptId, haltedIndex);
  }
  return run;
}

export async function finishLessonSteps(
  api: SimulatorDriver,
  content: ContentIndex,
  runtime: ProfileRuntime,
  now: Date,
  day: number,
  conceptId: string,
  activityId: string,
): Promise<Record<string, unknown>> {
  const runPath = `/lessons/${conceptId}/run`;
  const started = object(
    await api.require({ kind: 'startLessonRun', conceptId, body: { activityId } }, now),
  );
  let run = object(started.run);
  if (runtime.awaitingRetryStart.delete(conceptId)) {
    runtime.retryEvents.push({ day, conceptId });
    runtime.retriedConcepts.add(conceptId);
  }
  for (let turn = 0; turn < 300; turn += 1) {
    const status = text(run.status);
    if (status === 'quiz' || status === 'completed' || status === 'needs_retry') return run;
    let pending = object(run.pendingProblem ?? run.pendingPracticeProblem);
    if (!text(pending.id)) {
      const refreshed = await api.call(
        { kind: 'startLessonRun', conceptId, body: { activityId } },
        now,
      );
      if (!refreshed.ok) {
        if (status === 'quiz' || status === 'completed') return run;
        throw new Error(
          `POST ${runPath} failed (${refreshed.status}): ${JSON.stringify(refreshed.data)}`,
        );
      }
      run = object(object(refreshed.data).run);
      pending = object(run.pendingProblem ?? run.pendingPracticeProblem);
      if (!text(pending.id)) {
        if (run.status === 'quiz' || run.status === 'completed') return run;
        break;
      }
    }
    run = await answerLessonProblem(
      api,
      content,
      runtime,
      now,
      day,
      conceptId,
      activityId,
      runPath,
      pending,
    );
  }
  return run;
}

async function completeQuizWarmup(
  api: SimulatorDriver,
  audit: SimulatorAudit,
  content: ContentIndex,
  runtime: ProfileRuntime,
  now: Date,
  day: number,
  conceptId: string,
  activityId: string,
  runId: string,
) {
  const missedPointIds = await missedQuizPointIds(audit, runId);
  let answerOffsetSeconds = 0;
  for (const pointId of missedPointIds) {
    for (let practiceNo = 0; practiceNo < 4; practiceNo += 1) {
      const result = await api.call(
        {
          kind: 'practiceLessonPoint',
          conceptId,
          body: {
            pointId,
            activityId,
            warmup: true,
          },
        },
        now,
      );
      if (!result.ok) break;
      const run = object(object(result.data).run);
      const pending = object(run.pendingPracticeProblem);
      if (!text(pending.id)) break;
      answerOffsetSeconds += 1;
      await answerLessonProblem(
        api,
        content,
        runtime,
        new Date(now.getTime() + answerOffsetSeconds * 1_000),
        day,
        conceptId,
        activityId,
        `/lessons/${conceptId}/run`,
        pending,
      );
    }
  }
}

export async function finishLessonQuiz(
  api: SimulatorDriver,
  audit: SimulatorAudit,
  content: ContentIndex,
  runtime: ProfileRuntime,
  now: Date,
  day: number,
  courseId: string,
  conceptId: string,
  activityId: string,
) {
  const quizPath = `/lessons/${conceptId}/quiz`;
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const started = await api.call(
      { kind: 'startLessonQuiz', conceptId, body: { activityId } },
      now,
    );
    if (!started.ok) {
      if (started.status === 409) {
        if (attempt >= 9) return false;
        const lessonRun = await audit.latestLessonRun(api.userId ?? '', conceptId);
        const runId = lessonRun?.id;
        if (runId) {
          await completeQuizWarmup(
            api,
            audit,
            content,
            runtime,
            now,
            day,
            conceptId,
            activityId,
            runId,
          );
          continue;
        }
        return false;
      }
      throw new Error(
        `POST ${quizPath}/start failed (${started.status}): ${JSON.stringify(started.data)}`,
      );
    }
    const run = object(object(started.data).run);
    const current = object(object(run.quiz).current);
    const items = list(current.items).map(object);
    const progress = await readProgress(audit, api.userId ?? '');
    for (const item of items) {
      if (item.answered === true) continue;
      const itemId = text(item.id);
      const exercise = object(item.exercise);
      const exerciseId = text(exercise.id);
      if (!itemId || !exerciseId) continue;
      const stored = await audit.lessonQuizItem(itemId);
      const seed = stored?.seed ?? 0;
      const questionConceptId = content.exercisesById.get(exerciseId)?.concept ?? conceptId;
      await auditP4(runtime, day, courseId, questionConceptId, progress, content);
      const intendedCorrect = wantsCorrect(runtime, questionConceptId, day, activityId, exerciseId);
      const answer = answerForProfile(content, exerciseId, seed, intendedCorrect);
      const response = await api.call(
        {
          kind: 'answerLessonQuiz',
          conceptId,
          body: {
            itemId,
            activityId,
            answer,
            durationMs: 5_000,
          },
        },
        now,
      );
      if (!response.ok) {
        throw new Error(
          `POST ${quizPath}/answer failed (${response.status}) for ${exerciseId}: ${JSON.stringify(response.data)}`,
        );
      }
      const gradedItem = await audit.lessonQuizItem(itemId);
      recordOutcome(
        runtime,
        questionConceptId,
        day,
        numeric(gradedItem?.correct, intendedCorrect ? 1 : 0),
      );
    }
    const submitted = await api.call(
      { kind: 'submitLessonQuiz', conceptId, body: { activityId } },
      now,
    );
    if (!submitted.ok) {
      throw new Error(
        `POST ${quizPath}/submit failed (${submitted.status}): ${JSON.stringify(submitted.data)}`,
      );
    }
    const submittedRun = object(object(submitted.data).run);
    if (submittedRun.status === 'completed') return true;
  }
  return false;
}
