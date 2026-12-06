import type { LearnPayload } from '../api/course.js';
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
import { groupBy } from '../group-by.js';
import { quizQuestionsPerStep } from '../lessons/lesson-quiz.js';
import { isLessonRetryReady } from '../lessons/lesson-retry.js';
import { deriveLessonState } from '../lessons/lesson-runner.js';
import type { MasteryRecord } from '../memory/types.js';
import {
  attemptedExerciseIdsByActivity as groupAttemptedExerciseIdsByActivity,
  reviewTopicsForActivity,
} from '../planner/review-topics.js';
import { planSession } from '../planner/scheduler.js';
import { selectSessionActivity, uncontinuedLesson } from '../planner/select-session-activity.js';
import {
  type SessionKind,
  type SessionPreferences,
  sessionBudget,
} from '../planner/session-budget.js';
import type { PlannedActivity, SchedulerState } from '../planner/types.js';
import { estimateTaskXp, LESSON_EXPLANATION_XP, localDateKey } from '../progress/xp.js';
import { quizOffer } from '../quizzes/quiz-offer.js';
import type { CourseProjectProgress, CourseStore } from '../store/course-store.js';
import type { LessonRun } from '../store/lesson-store.js';
import type { Activity, Session } from '../store/session-store.js';
import { isScheduledReview, loadDeferredSessionReviews } from '../tutor/review-preferences.js';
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
  xpBySource,
  prefs,
  studyCourseIds,
  runsByConcept,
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
  xpBySource: ReadonlyMap<string, number>;
  prefs: SessionPreferences;
  studyCourseIds: string[];
  runsByConcept: Map<string, LessonRun>;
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
  const allCandidates =
    activeSession?.activities.filter(
      (activity) =>
        sessionActivityIsInContent(index, activity) &&
        ((activity.status !== 'planned' && activity.status !== 'in_progress') ||
          labActivityReady(activity, masteryByKey, lessonRunState, index)),
    ) ?? [];
  const inProgressReviewActivityIds = allCandidates
    .filter((row) => isScheduledReview(row) && row.status === 'in_progress')
    .map((row) => row.id);
  const attemptedExerciseIdsByActivity = inProgressReviewActivityIds.length
    ? groupAttemptedExerciseIdsByActivity(
        await store.listActivityAttemptKeys(userId, inProgressReviewActivityIds),
      )
    : new Map<string, Set<string>>();
  const { deferred, reviewsPaused } = await loadDeferredSessionReviews(
    activeSession,
    allCandidates,
    attemptedExerciseIdsByActivity,
    {
      store,
      userId,
      settings: () => reader.settings(),
      now,
      timeZone,
    },
  );
  const candidates = allCandidates.filter((row) => !deferred.has(row.id));
  const pendingRuns = candidates.flatMap((activity) => {
    if (!uncontinuedLesson(activity) || !activity.conceptId) return [];
    const run = runsByConcept.get(activity.conceptId);
    const lesson = index.lessonsByConcept.get(activity.conceptId);
    return run && run.status !== 'needs_retry' && lesson?.knowledge_points?.length
      ? [{ run, lesson }]
      : [];
  });
  const pendingProblems = groupBy(
    pendingRuns.length
      ? await store.listCourseLessonProblems(
          userId,
          pendingRuns.map(({ run }) => run.id),
        )
      : [],
    (problem) => problem.runId,
  );
  const pendingStatuses = new Map(
    pendingRuns.map(({ run, lesson }) => [
      run.conceptId,
      deriveLessonState(
        lesson,
        pendingProblems.get(run.id) ?? [],
        index.exercisesById,
        run.quizPassedAt,
        run.attempt,
      ).status,
    ]),
  );
  const { selected } = selectSessionActivity(candidates, (id) => pendingStatuses.get(id));
  const selectedQuizStarted =
    selected?.kind === 'mixed_quiz' &&
    selected.status === 'in_progress' &&
    (
      await store.listTimedQuizRuns(userId, {
        activityId: selected.id,
        original: true,
        active: true,
      })
    ).length > 0;
  const activeActivities = candidates.filter(
    (activity) => activity.status === 'planned' || activity.status === 'in_progress',
  );
  const activeSessionId =
    activeSession && (activeSession.activities.length === 0 || selected || deferred.size)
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

  const recommendedConceptId = activities.find((activity) => activity.kind === 'learn')?.conceptId;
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
        return [concept];
      });
  const selectedChoices = eligibleChoices.slice(0, 5);
  const recommendedChoice = eligibleChoices.find((concept) => concept.id === recommendedConceptId);
  if (recommendedChoice && !selectedChoices.includes(recommendedChoice))
    selectedChoices.push(recommendedChoice);
  const visibleConceptIds = new Set([
    ...activities.flatMap((activity) =>
      activity.kind === 'learn' && activity.conceptId ? [activity.conceptId] : [],
    ),
    ...selectedChoices.map((concept) => concept.id),
  ]);
  const runIds = [...visibleConceptIds].flatMap((id) => {
    const run = runsByConcept.get(id);
    return run && index.lessonsByConcept.get(id)?.knowledge_points?.length ? [run.id] : [];
  });
  const problemsByRun = groupBy(
    runIds.length ? await store.listCourseLessonProblems(userId, runIds) : [],
    (problem) => problem.runId,
  );
  const lessonStateFor = (id: string) => {
    const lesson = index.lessonsByConcept.get(id);
    if (!lesson?.knowledge_points?.length) return;
    const run = runsByConcept.get(id);
    return run
      ? deriveLessonState(
          lesson,
          problemsByRun.get(run.id) ?? [],
          index.exercisesById,
          run.quizPassedAt,
          run.attempt,
        )
      : { points: lesson.knowledge_points.map(() => ({ status: 'active' })) };
  };
  const choices = selectedChoices.map((concept) => ({
    conceptId: concept.id,
    title: concept.title,
    recommended: concept.id === recommendedConceptId,
    xp: estimateTaskXp(
      { kind: 'learn', plannedMinutes: concept.est_minutes },
      lessonStateFor(concept.id),
    ),
  }));
  const taskActivities = selected
    ? [selected, ...activeActivities.filter((item) => item.id !== selected.id)]
    : activities;
  const tasks = taskActivities.map((activity, taskIndex) => {
    const conceptId = activity.conceptId;
    const concept = conceptId ? index.conceptsById.get(conceptId) : undefined;
    const attemptedExerciseIds =
      'id' in activity ? attemptedExerciseIdsByActivity.get(activity.id) : undefined;
    const reviewTopics =
      activity.kind === 'review'
        ? reviewTopicsForActivity(activity, index, attemptedExerciseIds)
        : [];
    const lessonState =
      activity.kind === 'learn' && conceptId ? lessonStateFor(conceptId) : undefined;
    const lesson = conceptId ? index.lessonsByConcept.get(conceptId) : undefined;
    const run = conceptId ? runsByConcept.get(conceptId) : undefined;
    let lessonProgress: LearnPayload['tasks'][number]['lessonProgress'];
    let remainingStageXp = 0;
    if (lessonState && lesson && 'id' in activity && activity.status === 'in_progress') {
      const stepCount = lessonState.points.length;
      const quizPassed = Boolean(run?.quizPassedAt || run?.status === 'completed');
      const passedSteps = quizPassed
        ? stepCount
        : lessonState.points.filter((point) => point.status === 'passed').length;
      const finalExerciseId = lesson.final;
      const progress = activity.progress as { completedExerciseIds?: string[] } | null;
      const explanationRemaining = Boolean(
        finalExerciseId &&
          !quizPassed &&
          !progress?.completedExerciseIds?.includes(finalExerciseId),
      );
      const totalStages = stepCount + Number(Boolean(finalExerciseId)) + 1;
      const remainingStages =
        stepCount - passedSteps + Number(explanationRemaining) + Number(!quizPassed);
      lessonProgress = {
        percent: Math.round(((totalStages - remainingStages) / totalStages) * 100),
        ...(remainingStages > 0
          ? {
              next:
                passedSteps < stepCount
                  ? { kind: 'step', number: passedSteps + 1 }
                  : { kind: explanationRemaining ? 'explain' : 'quiz' },
            }
          : {}),
      };
      remainingStageXp =
        (explanationRemaining ? LESSON_EXPLANATION_XP : 0) +
        (quizPassed ? 0 : stepCount * quizQuestionsPerStep(stepCount));
    }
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
      ...('id' in activity &&
      activity.id === selected?.id &&
      activity.status !== 'planned' &&
      (activity.kind !== 'mixed_quiz' || selectedQuizStarted)
        ? { inProgress: true }
        : {}),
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
      xp: estimateTaskXp(activity, lessonState) + remainingStageXp,
      ...(lessonProgress ? { lessonProgress } : {}),
      prerequisites,
    };
  });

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
    const runXp = xpBySource.get(`mixed-quiz:${run.id}`) ?? 0;
    mixedQuizXpByActivity.set(
      run.activityId,
      (mixedQuizXpByActivity.get(run.activityId) ?? 0) + runXp,
    );
  }
  const doneToday = todayDone.map((activity) => {
    const reviewTopics = activity.kind === 'review' ? reviewTopicsForActivity(activity, index) : [];
    const run =
      activity.kind === 'learn' && activity.conceptId
        ? runsByConcept.get(activity.conceptId)
        : undefined;
    const activityXp = xpBySource.get(`activity:${activity.id}`) ?? 0;
    const lessonXp =
      run?.completedAt &&
      activity.completedAt &&
      run.completedAt.getTime() === activity.completedAt.getTime()
        ? (xpBySource.get(`kp:${run.id}`) ?? 0) +
          (xpBySource.get(`explain:${run.id}`) ?? 0) +
          (xpBySource.get(`quiz:${run.id}`) ?? 0)
        : 0;
    const mixedQuizXp =
      activity.kind === 'mixed_quiz' ? (mixedQuizXpByActivity.get(activity.id) ?? 0) : 0;
    return {
      activityId: activity.id,
      label: activityLabel(activity.kind),
      title:
        reviewTopics.length > 1
          ? 'Mixed review'
          : (reviewTopics[0]?.title ??
            (activity.conceptId && index.conceptsById.get(activity.conceptId)?.title) ??
            (activity.projectId && index.projectsById.get(activity.projectId)?.title) ??
            titleForKind(activity.kind)),
      ...(reviewTopics.length > 1 ? { reviewTopics } : {}),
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
    deferredReviewId: deferred.values().next().value,
    reviewsPaused: reviewsPaused ?? schedulerState?.reviewsPaused,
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
