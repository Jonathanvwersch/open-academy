import type { ContentIndex } from '../course/types.js';
import type { SimulatorAudit } from './audit.js';
import { answerForProfile, decisionRandom, recordOutcome, wantsCorrect } from './decisions.js';
import type { SimulatorDriver } from './driver.js';
import { offerProject } from './invariants/course-page.js';
import { auditP4, finishLessonQuiz, finishLessonSteps } from './lesson-actions.js';
import { isOverplacedGap } from './placement.js';
import { readProgress } from './reads.js';
import { isReviewActivity, type ProfileRuntime, type SimActivity } from './runtime-types.js';
import { exerciseFor } from './support.js';
import { list, numeric, object } from './value.js';

async function completeActivity(
  api: SimulatorDriver,
  now: Date,
  sessionId: string,
  activity: SimActivity,
  progress: Record<string, unknown> = {},
) {
  await api.require(
    {
      kind: 'activityProgress',
      sessionId: sessionId,
      activityId: activity.id,
      body: {
        ...progress,
        complete: true,
      },
    },
    now,
  );
}

async function attemptExercise(
  api: SimulatorDriver,
  content: ContentIndex,
  runtime: ProfileRuntime,
  now: Date,
  day: number,
  courseId: string,
  sessionId: string,
  activityId: string,
  exerciseId: string,
  mode: 'practice' | 'review' | 'assessment',
): Promise<number> {
  const conceptId = content.exercisesById.get(exerciseId)?.concept ?? courseId;
  if (mode === 'review') {
    const attemptIndex = runtime.reviewActivityAttemptIndex.get(activityId) ?? 0;
    runtime.reviewActivityAttemptIndex.set(activityId, attemptIndex + 1);
    const dimension = content.exercisesById.get(exerciseId)?.dimension;
    if (dimension) {
      const dimensionOrder = runtime.reviewActivityDimensionOrder.get(activityId) ?? new Map();
      dimensionOrder.set(`${conceptId}/${dimension}`, attemptIndex);
      runtime.reviewActivityDimensionOrder.set(activityId, dimensionOrder);
    }
  }
  const intendedCorrect =
    wantsCorrect(runtime, conceptId, day, activityId, exerciseId) &&
    !isOverplacedGap(runtime.placement, conceptId);
  const exercise = exerciseFor(content, exerciseId, 0);
  const activityKey =
    runtime.activityKeyById.get(activityId) ?? `day:${day}|unmapped-activity:${exerciseId}`;
  const attempt = runtime.decisionAttempts.get(`${activityKey}|${exerciseId}`) ?? 1;
  const partialExplain =
    runtime.profile !== 'diligent' &&
    intendedCorrect &&
    exercise.type === 'explain' &&
    exercise.rubric.length >= 2 &&
    decisionRandom(runtime.profile, day, activityKey, `${exerciseId}:partial-explain`, attempt) <
      0.3;
  runtime.activeBehaviors.B3PartialExplain ||= partialExplain;
  const answer = answerForProfile(content, exerciseId, 0, intendedCorrect, partialExplain);
  const response = await api.call(
    {
      kind: 'exerciseAttempt',
      body: {
        exerciseId,
        answer,
        mode,
        sessionId,
        activityId,
        durationMs: runtime.profile === 'rushing' ? 3_000 : 5_000,
      },
    },
    now,
  );
  if (!response.ok) {
    throw new Error(`POST /attempts failed (${response.status}): ${JSON.stringify(response.data)}`);
  }
  const result = object(response.data);
  const correct = numeric(result.correct, intendedCorrect ? 1 : 0);
  recordOutcome(runtime, conceptId, day, correct);
  if (partialExplain && result.retryAllowed === true) {
    const followUp = await api.call(
      {
        kind: 'exerciseAttempt',
        body: {
          exerciseId,
          answer: answerForProfile(content, exerciseId, 0, true),
          mode,
          sessionId,
          activityId,
          durationMs: runtime.profile === 'rushing' ? 3_000 : 5_000,
        },
      },
      now,
    );
    if (!followUp.ok) {
      throw new Error(
        `POST /attempts follow-up failed (${followUp.status}): ${JSON.stringify(followUp.data)}`,
      );
    }
    const followUpCorrect = numeric(object(followUp.data).correct, 1);
    recordOutcome(runtime, conceptId, day, followUpCorrect);
    return followUpCorrect;
  }
  return correct;
}

export async function processActivity(
  api: SimulatorDriver,
  audit: SimulatorAudit,
  content: ContentIndex,
  runtime: ProfileRuntime,
  now: Date,
  day: number,
  courseId: string,
  sessionId: string,
  activity: SimActivity,
): Promise<{ lessons: number; reviews: number; reviewAttempts: number }> {
  const exerciseIds = activity.exerciseIds ?? [];
  let reviewAttempts = 0;
  if (activity.kind === 'learn' && activity.conceptId) {
    const lesson = content.lessonsByConcept.get(activity.conceptId);
    if (lesson?.knowledge_points?.length) {
      const run = await finishLessonSteps(
        api,
        content,
        runtime,
        now,
        day,
        activity.conceptId,
        activity.id,
      );
      if (run.status === 'quiz') {
        await finishLessonQuiz(
          api,
          audit,
          content,
          runtime,
          now,
          day,
          courseId,
          activity.conceptId,
          activity.id,
        );
      }
      const finalRun = await audit.latestLessonRun(api.userId ?? '', activity.conceptId);
      if (finalRun?.status === 'completed') {
        runtime.placement.learned.add(activity.conceptId);
        await completeActivity(api, now, sessionId, activity, {
          lessonViewed: true,
          lessonRunnerContinued: true,
        });
        if (
          runtime.retriedConcepts.has(activity.conceptId) &&
          !runtime.completedAfterRetryConcepts.has(activity.conceptId)
        ) {
          runtime.completedAfterRetryConcepts.add(activity.conceptId);
          runtime.postRetryCompletionEvents.push({ day, conceptId: activity.conceptId });
        }
      }
    } else {
      for (const exerciseId of exerciseIds) {
        await attemptExercise(
          api,
          content,
          runtime,
          now,
          day,
          courseId,
          sessionId,
          activity.id,
          exerciseId,
          'practice',
        );
      }
      await completeActivity(api, now, sessionId, activity);
    }
    return { lessons: 1, reviews: 0, reviewAttempts: 0 };
  }
  if (isReviewActivity(activity)) {
    const progress = await readProgress(audit, api.userId ?? '');
    const attemptedExerciseIds = new Set<string>();
    let pendingExerciseIds = exerciseIds;
    while (true) {
      for (const exerciseId of pendingExerciseIds) {
        if (attemptedExerciseIds.has(exerciseId)) continue;
        attemptedExerciseIds.add(exerciseId);
        const conceptId = content.exercisesById.get(exerciseId)?.concept;
        if (conceptId) await auditP4(runtime, day, courseId, conceptId, progress, content);
        await attemptExercise(
          api,
          content,
          runtime,
          now,
          day,
          courseId,
          sessionId,
          activity.id,
          exerciseId,
          'review',
        );
        reviewAttempts += 1;
      }
      const session = object(await api.require({ kind: 'session', sessionId: sessionId }, now));
      const currentActivity = list(session.activities)
        .map((item) => object(item))
        .find((item) => item.id === activity.id);
      if (!currentActivity) {
        throw new Error(`Review activity ${activity.id} disappeared from session ${sessionId}`);
      }
      pendingExerciseIds = list(currentActivity.exerciseIds).filter(
        (exerciseId): exerciseId is string => typeof exerciseId === 'string',
      );
      pendingExerciseIds = pendingExerciseIds.filter(
        (exerciseId) => !attemptedExerciseIds.has(exerciseId),
      );
      if (pendingExerciseIds.length === 0) break;
    }
    await completeActivity(api, now, sessionId, activity);
    const reviewedPrereqs = new Set<string>();
    for (const exerciseId of attemptedExerciseIds) {
      const prereqId = content.exercisesById.get(exerciseId)?.concept;
      if (!prereqId || reviewedPrereqs.has(prereqId)) continue;
      reviewedPrereqs.add(prereqId);
      const flaggedLessons = [
        ...new Set(
          progress.remediationFlags
            .filter((flag) => flag.targetPrereqId === prereqId)
            .map((flag) => flag.conceptId),
        ),
      ];
      if (flaggedLessons.length === 0) continue;
      runtime.completedRemedialReviews.add(prereqId);
      for (const flaggedLessonId of flaggedLessons) {
        runtime.openFlagKeys.delete(`${flaggedLessonId}|${prereqId}`);
        runtime.remedialReviewEvents.push({
          day,
          conceptId: flaggedLessonId,
          prerequisiteId: prereqId,
        });
      }
      for (const [flaggedLessonId, halt] of runtime.noProgressHalts) {
        if (
          halt.targetPrereqIds.length > 0 &&
          halt.targetPrereqIds.every(
            (targetPrereqId) => !runtime.openFlagKeys.has(`${flaggedLessonId}|${targetPrereqId}`),
          )
        ) {
          halt.reviewed = true;
        }
      }
    }
    return { lessons: 0, reviews: 1, reviewAttempts };
  }
  if (activity.projectId) {
    offerProject(runtime, day, courseId, activity.projectId);
  }
  if (activity.kind === 'paper') {
    const paperId = activity.paperId ?? activity.conceptId ?? '';
    if (paperId) runtime.report.papersRecorded.push({ day, courseId, paperId });
    if (paperId) {
      await api.require({ kind: 'savePaperProgress', id: paperId, body: { lastPage: 1 } }, now);
    }
  } else {
    const mode = activity.kind === 'quick_check' ? 'assessment' : 'practice';
    for (const exerciseId of exerciseIds) {
      await attemptExercise(
        api,
        content,
        runtime,
        now,
        day,
        courseId,
        sessionId,
        activity.id,
        exerciseId,
        mode,
      );
    }
  }
  await completeActivity(api, now, sessionId, activity);
  return { lessons: 0, reviews: 0, reviewAttempts };
}
