import type { SessionActivity, SessionPayload } from '../api/sessions.js';
import type { EngineRequest } from './types.js';

const uncontinuedLesson = (item: SessionActivity) =>
  item.kind === 'learn' &&
  item.status === 'completed' &&
  Boolean(item.conceptId) &&
  !item.progress?.quizContinued;

const completedFinal = (item: SessionActivity) =>
  item.kind === 'learn' &&
  (item.status === 'completed' || item.status === 'in_progress') &&
  item.progress?.lessonRunnerContinued &&
  !item.progress.finalQuestionContinued &&
  (item.progress.completedExerciseIds ?? []).some((id) => item.exerciseIds.includes(id));

function activeActivity(activities: SessionActivity[]) {
  return (
    activities.find((item) => item.status === 'in_progress') ??
    activities.find((item) => item.status === 'planned')
  );
}

export function currentActivity(
  activities: SessionActivity[],
  runStatuses: ReadonlyMap<string, { status: string } | undefined>,
  content: Pick<EngineRequest['content'], 'lessonsByConcept' | 'multistepsById' | 'conceptsById'>,
): { activities: SessionActivity[]; current: SessionPayload['current'] } {
  const withLessonState: SessionActivity[] = activities.map((activity) => {
    if (activity.kind !== 'learn') return activity;
    const lesson = activity.conceptId
      ? content.lessonsByConcept.get(activity.conceptId)
      : undefined;
    const runStatus = activity.conceptId ? runStatuses.get(activity.conceptId)?.status : undefined;
    return {
      ...activity,
      lessonRunner: Boolean(
        activity.conceptId &&
          lesson?.knowledge_points?.length &&
          (!activity.progress?.lessonRunnerContinued ||
            (activity.progress.finalQuestionContinued && !activity.progress.quizContinued)),
      ),
      lessonQuiz: Boolean(
        activity.conceptId && !activity.progress?.quizContinued && runStatus === 'quiz',
      ),
    };
  });
  const lesson = withLessonState.find((item) => {
    if (!uncontinuedLesson(item) || !item.conceptId) return false;
    const runStatus = runStatuses.get(item.conceptId)?.status;
    return (
      runStatus === 'completed' ||
      (runStatus === 'quiz' &&
        (item.progress?.finalQuestionContinued || item.exerciseIds.length === 0))
    );
  });
  const final = withLessonState.find(completedFinal);
  const active = activeActivity(withLessonState);
  const selected = lesson ?? final ?? active;
  const sessionActivities = withLessonState.map((activity) => {
    const completedIds = new Set(activity.progress?.completedExerciseIds ?? []);
    const exerciseId =
      activity.id === final?.id
        ? activity.exerciseIds.find((id) => completedIds.has(id))
        : activity.exerciseIds.find((id) => !completedIds.has(id));
    const multistep = activity.multistepId
      ? content.multistepsById.get(activity.multistepId)
      : undefined;
    const partExerciseId =
      exerciseId ??
      [...activity.exerciseIds].reverse().find((id) => completedIds.has(id)) ??
      activity.exerciseIds[0];
    const partIndex =
      multistep?.parts.findIndex(({ exercise }) => exercise.id === partExerciseId) ?? -1;
    const part = partIndex < 0 ? undefined : multistep?.parts[partIndex];
    const partConcept = part ? content.conceptsById.get(part.concept) : undefined;
    return {
      ...activity,
      ...(exerciseId ? { exerciseId } : {}),
      ...(multistep && part && partConcept
        ? {
            multistep: {
              title: multistep.title,
              context: multistep.context,
              partNumber: partIndex + 1,
              partCount: multistep.parts.length,
              conceptId: part.concept,
              conceptTitle: partConcept.title,
              lessonAvailable: content.lessonsByConcept.has(part.concept),
            },
            lessonAvailable: content.lessonsByConcept.has(part.concept),
          }
        : {}),
    };
  });
  return {
    activities: sessionActivities,
    current: {
      ...(selected ? { activityId: selected.id } : {}),
      ...(final ? { completedFinalId: final.id } : {}),
      openableIds:
        active && !lesson && !final
          ? withLessonState
              .filter((item) => ['completed', 'in_progress', 'planned'].includes(item.status))
              .map((item) => item.id)
          : [],
    },
  };
}
