import {
  filterSchedulerStateForContent,
  sessionActivityIsInContent,
} from '../graph/content-filters.js';
import {
  courseFoundationIds,
  createPrerequisiteChecker,
  labActivityReady,
  learnActivitiesWithUnmetPrerequisites,
  masteryKey,
} from '../graph/prerequisites.js';
import { isLessonRetryReady } from '../lessons/lesson-retry.js';
import { deriveLessonState } from '../lessons/lesson-runner.js';
import type { MasteryRecord } from '../memory/types.js';
import {
  attemptedExerciseIdsByActivity as groupAttemptedExerciseIdsByActivity,
  reviewTopicsForActivity,
} from '../planner/review-topics.js';
import { planSession } from '../planner/scheduler.js';
import {
  type SessionKind,
  type SessionPreferences,
  sessionBudget,
} from '../planner/session-budget.js';
import type { PlannedActivity, SchedulerState } from '../planner/types.js';
import { estimateTaskXp, localDateKey } from '../progress/xp.js';
import { quizOffer } from '../quizzes/quiz-offer.js';
import type { XpEvent } from '../store/core-store.js';
import type { CourseProjectProgress, CourseStore } from '../store/course-store.js';
import type { LessonProblem, LessonRun } from '../store/lesson-store.js';
import type { Activity, Session } from '../store/session-store.js';
import type { CourseReader } from './course-reader.js';
import { replanSessionActivities } from './progress-commands.js';
import type { ContentIndex } from './types.js';

export async function getLearnHomeActivities({
  store,
  reader,
  userId,
  index,
  timeZone,
  now,
  todayLocal,
  active,
  mastery,
  runRows,
  projectRows,
  completedRows,
  events,
  prefs,
  studyCourseIds,
  runsByConcept,
  problemsByRun,
  completedConcept,
}: {
  store: CourseStore;
  reader: CourseReader;
  userId: string;
  index: ContentIndex;
  timeZone: string;
  now: Date;
  todayLocal: string;
  active: Session | undefined;
  mastery: MasteryRecord[];
  runRows: LessonRun[];
  projectRows: CourseProjectProgress[];
  completedRows: Activity[];
  events: XpEvent[];
  prefs: SessionPreferences;
  studyCourseIds: string[];
  runsByConcept: Map<string, LessonRun>;
  problemsByRun: Map<string, LessonProblem[]>;
  completedConcept: (conceptId: string | null | undefined) => boolean;
}) {
  let activeSession = active ? await reader.session(active.id, active) : undefined;
  let schedulerState: SchedulerState | undefined;
  const loadSchedulerState = async () => {
    schedulerState ??= filterSchedulerStateForContent(
      index,
      await reader.schedulerState(now, {
        mastery,
        lessonRuns: runRows,
        projectProgress: projectRows,
      }),
    );
    return schedulerState;
  };
  const masteryByKey = new Map(
    mastery.map((record) => [masteryKey(record.conceptId, record.dimension), record]),
  );
  const lessonRunState = runRows.map(({ conceptId, status }) => ({ conceptId, status }));
  const prerequisiteChecker = createPrerequisiteChecker(masteryByKey, lessonRunState, index);
  const blockedActivities =
    activeSession?.status === 'active'
      ? learnActivitiesWithUnmetPrerequisites(
          activeSession.activities,
          masteryByKey,
          lessonRunState,
          index,
        )
      : [];
  if (activeSession && blockedActivities.length > 0) {
    await replanSessionActivities(store, {
      userId,
      content: index,
      now,
      session: activeSession,
      skipActivityIds: blockedActivities,
      schedulerState: await loadSchedulerState(),
    });
    activeSession = await reader.session(activeSession.id);
  }
  const activeActivities =
    activeSession?.activities.filter(
      (activity) =>
        (activity.status === 'planned' || activity.status === 'in_progress') &&
        sessionActivityIsInContent(index, activity) &&
        labActivityReady(activity, masteryByKey, lessonRunState, index),
    ) ?? [];
  const inProgressReviewActivityIds = activeActivities
    .filter((activity) => activity.kind === 'review' && activity.status === 'in_progress')
    .map((activity) => activity.id);
  const attemptedExerciseIdsByActivity = inProgressReviewActivityIds.length
    ? groupAttemptedExerciseIdsByActivity(
        await store.listActivityAttemptKeys(userId, inProgressReviewActivityIds),
      )
    : new Map<string, Set<string>>();
  const activeSessionId =
    activeSession && (activeSession.activities.length === 0 || activeActivities.length > 0)
      ? (active?.id ?? null)
      : null;
  const activities: Array<Activity | PlannedActivity> = activeSessionId
    ? activeActivities
    : await plannedActivities(
        store,
        userId,
        await loadSchedulerState(),
        index,
        prefs,
        timeZone,
        now,
      );

  const tasks = activities.map((activity, taskIndex) => {
    const conceptId = activity.conceptId;
    const concept = conceptId ? index.conceptsById.get(conceptId) : undefined;
    const attemptedExerciseIds =
      'id' in activity ? attemptedExerciseIdsByActivity.get(activity.id) : undefined;
    const reviewTopics =
      activity.kind === 'review'
        ? reviewTopicsForActivity(activity, index, attemptedExerciseIds)
        : [];
    const lesson = conceptId ? index.lessonsByConcept.get(conceptId) : undefined;
    const run = conceptId ? runsByConcept.get(conceptId) : undefined;
    const lessonState =
      activity.kind === 'learn' && lesson?.knowledge_points?.length
        ? run
          ? deriveLessonState(
              lesson,
              problemsByRun.get(run.id) ?? [],
              index.exercisesById,
              run.quizPassedAt,
              run.attempt,
            )
          : {
              points: lesson.knowledge_points.map(() => ({ status: 'active' })),
            }
        : undefined;
    const prerequisites = (concept?.prereqs ?? []).map((prerequisite) => ({
      id: prerequisite.id,
      title: index.conceptsById.get(prerequisite.id)?.title ?? prerequisite.id,
      done: completedConcept(prerequisite.id),
    }));
    const projectId = 'projectId' in activity ? activity.projectId : undefined;
    const project = projectId ? index.projectsById.get(projectId) : undefined;
    const reasonSummary = (activity.reason as { summary?: string }).summary;
    return {
      id: 'id' in activity ? activity.id : `planned-${taskIndex}`,
      activityKind: activity.kind,
      label: activityLabel(activity.kind),
      ...(conceptId ? { conceptId } : {}),
      ...(activity.kind === 'review' && reasonSummary?.includes(' before retrying ')
        ? { reason: reasonSummary }
        : {}),
      title:
        reviewTopics.length > 1
          ? 'Mixed review'
          : (reviewTopics[0]?.title ??
            concept?.title ??
            project?.title ??
            titleForKind(activity.kind)),
      ...(reviewTopics.length ? { reviewTopics } : {}),
      xp: estimateTaskXp(activity, lessonState),
      prerequisites,
    };
  });

  const recommendedConceptId = tasks.find((task) => task.activityKind === 'learn')?.conceptId;
  const outlineConceptIds = Array.from(
    new Set([
      ...studyCourseIds.flatMap((courseId) => {
        const course = index.coursesById.get(courseId);
        return [
          ...(course?.units.flatMap((unit) => unit.concepts) ?? []),
          ...courseFoundationIds(index, courseId),
        ];
      }),
    ]),
  );
  const choiceSchedulerState = activeSessionId ? undefined : await loadSchedulerState();
  const openRemediationFlags = choiceSchedulerState?.remediationFlags ?? [];
  const eligibleChoices = activeSessionId
    ? []
    : outlineConceptIds.flatMap((conceptId) => {
        const concept = index.conceptsById.get(conceptId);
        const lesson = index.lessonsByConcept.get(conceptId);
        if (
          !concept ||
          !lesson ||
          concept.status === 'stub' ||
          completedConcept(conceptId) ||
          !prerequisiteChecker.chainReady(conceptId)
        ) {
          return [];
        }
        const run = runsByConcept.get(conceptId);
        const hasOpenFlags = openRemediationFlags
          .filter((flag) => flag.conceptId === conceptId)
          .some((flag) => flag.status === undefined || flag.status === 'open');
        if (
          run?.status === 'needs_retry' &&
          !isLessonRetryReady(run.retryAfter, hasOpenFlags, now)
        ) {
          return [];
        }
        const lessonState = lesson.knowledge_points?.length
          ? run
            ? deriveLessonState(
                lesson,
                problemsByRun.get(run.id) ?? [],
                index.exercisesById,
                run.quizPassedAt,
                run.attempt,
              )
            : { points: lesson.knowledge_points.map(() => ({ status: 'active' })) }
          : undefined;
        return [
          {
            conceptId,
            title: concept.title,
            xp: estimateTaskXp({ kind: 'learn', plannedMinutes: concept.est_minutes }, lessonState),
            recommended: conceptId === recommendedConceptId,
          },
        ];
      });
  const choices = eligibleChoices.slice(0, 5);
  const recommendedChoice = eligibleChoices.find((choice) => choice.recommended);
  if (
    recommendedChoice &&
    !choices.some((choice) => choice.conceptId === recommendedChoice.conceptId)
  ) {
    choices.push(recommendedChoice);
  }

  const todayDone = completedRows.filter(
    (activity) =>
      activity.completedAt && localDateKey(activity.completedAt, timeZone) === todayLocal,
  );
  const mixedQuizActivityIds = todayDone
    .filter((activity) => activity.kind === 'mixed_quiz')
    .map((activity) => activity.id);
  const mixedQuizRuns = mixedQuizActivityIds.length
    ? await store.listTimedQuizRuns(userId, { activityIds: mixedQuizActivityIds, original: true })
    : [];
  const mixedQuizXpByActivity = new Map<string, number>();
  for (const run of mixedQuizRuns) {
    if (!run.activityId) continue;
    const runXp = events
      .filter(
        (event) => event.localDate === todayLocal && event.sourceKey === `mixed-quiz:${run.id}`,
      )
      .reduce((total, event) => total + event.amount, 0);
    mixedQuizXpByActivity.set(
      run.activityId,
      (mixedQuizXpByActivity.get(run.activityId) ?? 0) + runXp,
    );
  }
  const doneToday = todayDone.map((activity) => {
    const run =
      activity.kind === 'learn' && activity.conceptId
        ? runsByConcept.get(activity.conceptId)
        : undefined;
    const activityXp = events
      .filter(
        (event) => event.sourceKey === `activity:${activity.id}` && event.localDate === todayLocal,
      )
      .reduce((total, event) => total + event.amount, 0);
    const lessonXp =
      run?.completedAt &&
      activity.completedAt &&
      run.completedAt.getTime() === activity.completedAt.getTime()
        ? events
            .filter(
              (event) =>
                event.localDate === todayLocal &&
                (event.sourceKey.startsWith(`kp:${run.id}:`) ||
                  event.sourceKey === `quiz:${run.id}`),
            )
            .reduce((total, event) => total + event.amount, 0)
        : 0;
    const mixedQuizXp =
      activity.kind === 'mixed_quiz' ? (mixedQuizXpByActivity.get(activity.id) ?? 0) : 0;
    return {
      activityId: activity.id,
      label: activityLabel(activity.kind),
      title:
        (activity.conceptId && index.conceptsById.get(activity.conceptId)?.title) ??
        (activity.projectId && index.projectsById.get(activity.projectId)?.title) ??
        titleForKind(activity.kind),
      xp: activityXp + lessonXp + mixedQuizXp,
      completedAt: activity.completedAt?.toISOString(),
    };
  });
  return {
    activeActivities,
    activities,
    schedulerState,
    tasks,
    choices,
    doneToday,
    activeSessionId,
  };
}

async function plannedActivities(
  store: CourseStore,
  userId: string,
  state: SchedulerState,
  index: ContentIndex,
  preferences: unknown,
  timeZone: string,
  now: Date,
): Promise<PlannedActivity[]> {
  const prefs = (preferences ?? {}) as SessionPreferences;
  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone }).format(now);
  const kind: SessionKind =
    weekday === 'Sat' ? 'saturday' : weekday === 'Sun' ? 'sunday' : 'weekday';
  const { plannedMinutes } = await quizOffer(store, userId, index, now, state.activeCourseId, {
    prefs,
  });
  return planSession(
    { ...state, pendingQuiz: plannedMinutes === undefined ? undefined : { plannedMinutes } },
    index,
    now,
    sessionBudget(kind, prefs, localDateKey(now, timeZone)),
    kind,
  ).activities;
}

function activityLabel(
  kind: string,
): 'Lesson' | 'Review' | 'Practice' | 'Project' | 'Quiz' | 'Paper' | 'Multistep' {
  if (kind === 'learn') return 'Lesson';
  if (kind === 'review') return 'Review';
  if (kind === 'multistep') return 'Multistep';
  if (kind === 'lab') return 'Project';
  if (kind === 'paper') return 'Paper';
  if (kind === 'quick_check' || kind === 'mixed_quiz') return 'Quiz';
  return 'Practice';
}

function titleForKind(kind: string): string {
  if (kind === 'multistep') return 'Multistep problem';
  if (kind === 'paper') return 'Paper reading';
  if (kind === 'quick_check') return 'Quick check';
  if (kind === 'mixed_quiz') return 'Timed quiz';
  if (kind === 'reflect') return 'Reflection';
  if (kind === 'teachback') return 'Teach-back';
  if (kind === 'practice') return 'Mixed practice';
  return activityLabel(kind);
}
