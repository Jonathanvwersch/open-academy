import type { SessionActivity, SessionPayload } from '../api/sessions.js';
import { topicIsComplete } from '../graph/course-status.js';
import { masteryKey } from '../graph/prerequisites.js';
import type { MasteryState } from '../memory/types.js';
import { selectSessionActivity } from '../planner/select-session-activity.js';
import type { LessonRun } from '../store/lesson-store.js';
import type { EngineRequest } from './types.js';

export function currentActivity(
  activities: SessionActivity[],
  runStatuses: ReadonlyMap<string, { status: string } | undefined>,
  content: Pick<EngineRequest['content'], 'lessonsByConcept' | 'multistepsById' | 'conceptsById'>,
  deferredReviews: ReadonlySet<string> = new Set(),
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
  const { selected, final, active, lesson } = selectSessionActivity(
    withLessonState.filter((activity) => !deferredReviews.has(activity.id)),
    (id) => runStatuses.get(id)?.status,
  );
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
  const deferredReview = withLessonState.find((activity) => deferredReviews.has(activity.id));
  return {
    activities: sessionActivities,
    current: {
      ...(deferredReview && !lesson && !final ? { deferredReviewId: deferredReview.id } : {}),
      ...(selected ? { activityId: selected.id } : {}),
      ...(final ? { completedFinalId: final.id } : {}),
      openableIds:
        (active || deferredReview) && !lesson && !final
          ? withLessonState
              .filter((item) => ['completed', 'in_progress', 'planned'].includes(item.status))
              .map((item) => item.id)
          : [],
    },
  };
}

export function closedSessionTopic(
  status: SessionPayload['status'],
  { activities, current }: Pick<SessionPayload, 'activities' | 'current'>,
  content: Pick<EngineRequest['content'], 'conceptsById' | 'lessonsByConcept'>,
  runs: ReadonlyMap<string, Pick<LessonRun, 'status'>>,
  mastery: ReadonlyMap<string, { state: MasteryState }>,
) {
  if (status !== 'completed' && status !== 'abandoned') return;
  const interrupted = activities.find((row) => row.id === current.activityId);
  if (interrupted?.kind !== 'learn' || !interrupted.conceptId) return;
  const topic = content.conceptsById.get(interrupted.conceptId);
  if (!topic || !content.lessonsByConcept.has(topic.id)) return;
  const run = runs.get(topic.id);
  if (!run && interrupted.status !== 'in_progress') return;
  const dimensions = topic.dimensions.map(
    (dimension) => mastery.get(masteryKey(topic.id, dimension))?.state ?? 'not_assessed',
  );
  return topicIsComplete(run?.status, dimensions) ? undefined : topic.id;
}
