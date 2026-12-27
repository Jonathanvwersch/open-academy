import type { EngineLearner, EngineResult } from '@open-academy/engine';
import type { ClientExercise, SessionActivity } from '@open-academy/engine/api';
import { tutoring } from './tutoring.js';

export async function sessionQuestionTurn(
  learner: EngineLearner,
  sessionId: string,
  activity: SessionActivity,
  exerciseId: string,
  nextReview?: SessionActivity,
): Promise<EngineResult> {
  const { id: activityId, kind, progress } = activity;
  const mode =
    kind === 'quick_check'
      ? 'assessment'
      : kind === 'review' || kind === 'multistep'
        ? 'review'
        : 'practice';
  // A learn activity can finish early or select another exercise based on the answer.
  const sameActivityExerciseId =
    kind === 'learn'
      ? undefined
      : activity.exerciseIds
          .slice(activity.exerciseIds.indexOf(exerciseId) + 1)
          .find((id) => !progress?.completedExerciseIds?.includes(id));
  const upcomingActivity = sameActivityExerciseId ? activity : nextReview;
  const upcomingId = sameActivityExerciseId ?? nextReview?.exerciseId;
  const load = (id: string) => learner.exercise({ id, includeConceptTitle: kind === 'review' });
  const [current, upcoming] = await Promise.all([
    load(exerciseId),
    upcomingId && load(upcomingId).catch(() => undefined),
  ]);
  if (current.status >= 400) return current;
  const question = current.body as ClientExercise;
  const explainIt =
    kind === 'learn' && progress.lessonRunnerContinued && question.type === 'explain';
  function reviewTitle(row: SessionActivity, exercise: ClientExercise) {
    return exercise.conceptTitle?.trim() || row.conceptTitle;
  }
  function target(row: SessionActivity, id: string) {
    return {
      kind: explainIt ? 'explain_it' : 'exercise',
      ...(explainIt ? {} : { mode }),
      sessionId,
      activityId: row.id,
      exerciseId: id,
      expectedAttempt: (row.exerciseAttemptCounts?.[id] ?? 0) + 1,
    };
  }
  return {
    status: 200,
    body: {
      sessionId,
      activityId,
      conceptId: activity.conceptId,
      title: kind === 'review' ? reviewTitle(activity, question) : activity.conceptTitle,
      ...(kind === 'review'
        ? {
            questionNumber: activity.exerciseIds.indexOf(exerciseId) + 1,
            totalQuestions: activity.exerciseIds.length,
          }
        : {}),
      kind,
      stage: explainIt ? 'explain_it' : 'question',
      tutoring: tutoring(explainIt ? 'explain_it' : mode, question.type),
      context: activity.multistep,
      question,
      target: target(activity, exerciseId),
      upNext:
        upcoming && upcoming.status < 400 && upcomingId && upcomingActivity
          ? {
              ...(kind === 'review'
                ? {
                    title: reviewTitle(upcomingActivity, upcoming.body as ClientExercise),
                  }
                : {}),
              question: upcoming.body,
              target: target(upcomingActivity, upcomingId),
              canPresentWhileSaving:
                (kind === 'review' || kind === 'quick_check') && question.type !== 'explain',
              ...(kind === 'review' && question.type === 'explain'
                ? { canPresentWithFullSelfCheck: true }
                : {}),
            }
          : null,
      next: 'submit_answer',
    },
  };
}
