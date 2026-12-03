import {
  filterMasteryRecordsForContent,
  sessionActivityIsInContent,
} from '../graph/content-filters.js';
import { buildCourseStartState, needsCourseChoice } from '../graph/course-start.js';
import { topicIsComplete } from '../graph/course-status.js';
import { courseFoundationIds } from '../graph/prerequisites.js';
import { isDueToday, startOfNextCalendarDay } from '../memory/fsrs.js';
import { masteryRank } from '../memory/types.js';
import { activePlacementRuns } from '../placement/diagnostic-commands.js';
import {
  currentLearnerUnit,
  effectiveFocusSubjectId,
  schedulerRecentLearnMinutesBySubject,
} from '../planner/course-context.js';
import { type ProjectionCourse, projectCourseFinishes } from '../planner/finish-projection.js';
import type { SessionPreferences } from '../planner/session-budget.js';
import type { SchedulerState } from '../planner/types.js';
import { buildStreak } from '../progress/streak.js';
import {
  averageDailyXp,
  coursePercent,
  defaultAverageDailyXp,
  localDateKey,
  sessionKindForDate,
  shiftLocalDate,
  weekXp,
  xpGoalFor,
} from '../progress/xp.js';
import type { CourseStore } from '../store/course-store.js';
import type { LessonProblem } from '../store/lesson-store.js';
import { orderCourseIdsBySubject } from './course-order.js';
import { courseTopicState, placedOutConceptsFromGrants } from './course-payload.js';
import { buildCoursePayload } from './course-payload-build.js';
import { CourseReader, type CourseReadInput } from './course-reader.js';
import { subjectForCourse } from './index.js';
import { getLearnHomeActivities } from './learn-home-activities.js';
import { activeLearnTopics, buildProjectionCourses } from './learn-home-projections.js';

export async function getLearnHome(store: CourseStore, input: CourseReadInput) {
  const { userId, content: index, timeZone } = input;
  const now = input.now();
  const todayLocal = localDateKey(now, timeZone);
  const reader = new CourseReader(store, input);
  const recentLearnCutoff = new Date(now.getTime() - 7 * 86_400_000);
  const [runRowsRaw, completedRowsRaw, projectRowsRaw] = await Promise.all([
    store.listLessonRuns(userId),
    store.listCompletedActivities(userId, recentLearnCutoff),
    store.listProjectProgress(userId),
  ]);
  const runRows = runRowsRaw.filter((run) => index.conceptsById.has(run.conceptId));
  const completedRows = completedRowsRaw.filter((activity) =>
    sessionActivityIsInContent(index, activity),
  );
  const recentLearnMinutesByConcept: Record<string, number> = {};
  for (const activity of completedRows) {
    if (
      activity.kind !== 'learn' ||
      !activity.conceptId ||
      !activity.completedAt ||
      activity.completedAt < recentLearnCutoff ||
      activity.completedAt > now
    ) {
      continue;
    }
    recentLearnMinutesByConcept[activity.conceptId] =
      (recentLearnMinutesByConcept[activity.conceptId] ?? 0) + activity.plannedMinutes;
  }
  const projectRows = projectRowsRaw.filter((project) => index.projectsById.has(project.projectId));
  const [masteryRows, user, xpRows, active, placementRuns, enrollments, completedPlacementRuns] =
    await Promise.all([
      store.listMastery(userId),
      reader.settings(),
      store.listXpSummary(userId, todayLocal),
      reader.activeSession(now),
      activePlacementRuns(store, userId),
      reader.enrollments(),
      store.listPlacementGrants(userId),
    ]);
  const mastery = filterMasteryRecordsForContent(index, masteryRows);
  const activeCourseId = index.coursesById.has(user?.activeCourseId ?? '')
    ? (user?.activeCourseId ?? null)
    : null;
  const studyCourseIds = await reader.studyCourseIds();
  const prefs = (user?.prefs ?? {}) as SessionPreferences & { focusSubjectId?: unknown };
  const activeSubjectIds = new Set(
    studyCourseIds.map((courseId) => subjectForCourse(index, courseId).id),
  );
  const subjectHasLessons = (subjectId: string) =>
    studyCourseIds.some((courseId) => {
      if (subjectForCourse(index, courseId).id !== subjectId) return false;
      const course = index.coursesById.get(courseId);
      return (
        course?.units.some((unit) =>
          unit.concepts.some((conceptId) => {
            const concept = index.conceptsById.get(conceptId);
            return (
              concept !== undefined &&
              concept.status !== 'stub' &&
              index.lessonsByConcept.has(conceptId)
            );
          }),
        ) ?? false
      );
    });
  const activeSubjects = (index.curriculum?.subjects ?? [])
    .filter((subject) => activeSubjectIds.has(subject.id))
    .map(({ id, title }) => ({ id, title, hasLessons: subjectHasLessons(id) }));
  if (activeSubjects.length === 0 && studyCourseIds.length > 0) {
    const subject = subjectForCourse(index, studyCourseIds[0] ?? '');
    activeSubjects.push({ ...subject, hasLessons: subjectHasLessons(subject.id) });
  }
  const focusSubjectId = effectiveFocusSubjectId(prefs, studyCourseIds, index);
  const placementCourseId = placementRuns
    .map((run) => (run.state as { courseId?: unknown }).courseId)
    .find((id): id is string => typeof id === 'string' && index.coursesById.has(id));
  const currentCourseId = placementCourseId ?? studyCourseIds[0] ?? activeCourseId;
  const startState = buildCourseStartState({
    content: index,
    activeCourseId: currentCourseId,
    mastery,
    lessonRuns: runRows,
    enrollments,
    placementRuns,
  });
  const needsChoice = needsCourseChoice({
    activeCourseId,
    studyCourseIds,
    mastery,
    lessonRuns: runRows,
    activePlacementRuns: placementRuns,
  });
  const placedOutConcepts = placedOutConceptsFromGrants(completedPlacementRuns);
  let totalXp = 0;
  let todayXp = 0;
  const xpBySource = new Map<string, number>();
  for (const { sourceKey, amount } of xpRows) {
    totalXp += amount;
    if (sourceKey === null) continue;
    todayXp += amount;
    // Each knowledge point contributes to the same lesson run's XP.
    const key = sourceKey.startsWith('kp:')
      ? sourceKey.slice(0, sourceKey.lastIndexOf(':'))
      : sourceKey;
    xpBySource.set(key, (xpBySource.get(key) ?? 0) + amount);
  }
  const projectStatuses = new Map(projectRows.map((row) => [row.projectId, row.status]));
  const runsByConcept = new Map(runRows.map((run) => [run.conceptId, run]));
  const problemsByRun = await getProblemsByRun(
    store,
    userId,
    runRows.map((run) => run.id),
  );
  const masteryByConcept = new Map<string, typeof mastery>();
  for (const record of mastery) {
    const conceptRecords = masteryByConcept.get(record.conceptId) ?? [];
    conceptRecords.push(record);
    masteryByConcept.set(record.conceptId, conceptRecords);
  }
  const completedConcept = (conceptId: string | null | undefined) => {
    if (!conceptId) return false;
    const concept = index.conceptsById.get(conceptId);
    if (!concept) return false;
    const states = concept.dimensions.map(
      (dimension) =>
        masteryByConcept.get(conceptId)?.find((record) => record.dimension === dimension)?.state ??
        'not_assessed',
    );
    return topicIsComplete(runsByConcept.get(conceptId)?.status, states);
  };

  const {
    activeActivities,
    activities,
    schedulerState,
    tasks,
    choices,
    doneToday,
    activeSessionId,
  } = await getLearnHomeActivities({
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
    problemsByRun,
    completedConcept,
  });

  const courseRemediationFlags = runRows.some((run) => run.status === 'needs_retry')
    ? await store.listRemediationFlags(userId, { status: 'open' })
    : [];
  const coursePayload = buildCoursePayload(
    index,
    currentCourseId,
    mastery,
    runRows,
    new Map(),
    projectStatuses,
    placedOutConcepts,
    startState.startedCourseIds,
    startState.courseStart,
    courseRemediationFlags,
  );
  await reader.completePayloadCourses(coursePayload, now);
  const topics = coursePayload.units
    .flatMap((unit) => unit.topics)
    .filter((topic) => index.conceptsById.get(topic.conceptId)?.status !== 'stub');
  const focusedCourseIds = focusSubjectId
    ? studyCourseIds.filter((courseId) => subjectForCourse(index, courseId).id === focusSubjectId)
    : studyCourseIds;
  const topicState = courseTopicState(index, mastery, runRows, placedOutConcepts);
  const latestRunsByConcept = new Map<string, (typeof runRows)[number]>();
  for (const run of runRows) {
    const current = latestRunsByConcept.get(run.conceptId);
    if (!current || run.startedAt >= current.startedAt) {
      latestRunsByConcept.set(run.conceptId, run);
    }
  }
  const completionDates = new Map<string, string>();
  for (const run of latestRunsByConcept.values()) {
    if (run.completedAt) {
      completionDates.set(run.conceptId, localDateKey(run.completedAt, timeZone));
    }
  }
  const projectionConceptIds = new Set(
    studyCourseIds.flatMap((courseId) => {
      const activeCourse = index.coursesById.get(courseId);
      return activeCourse
        ? [
            ...activeCourse.units.flatMap((unit) => unit.concepts),
            ...courseFoundationIds(index, courseId),
          ]
        : [];
    }),
  );
  const conceptsWithoutRunDates = [...projectionConceptIds].filter((conceptId) => {
    const concept = index.conceptsById.get(conceptId);
    return (
      !completionDates.has(conceptId) &&
      concept !== undefined &&
      topicState(concept).status === 'complete'
    );
  });
  if (conceptsWithoutRunDates.length > 0) {
    const completionEvents = await store.listCourseMasteryEvents(userId, conceptsWithoutRunDates);
    const earliestEvents = new Map<string, Date>();
    for (const event of completionEvents) {
      if (
        masteryRank(event.toState) < masteryRank('assisted') ||
        masteryRank(event.fromState) >= masteryRank('assisted')
      ) {
        continue;
      }
      const earliest = earliestEvents.get(event.conceptId);
      if (!earliest || event.createdAt < earliest) {
        earliestEvents.set(event.conceptId, event.createdAt);
      }
    }
    for (const [conceptId, completedAt] of earliestEvents) {
      completionDates.set(conceptId, localDateKey(completedAt, timeZone));
    }
  }
  const projectionCourses = buildProjectionCourses(
    index,
    studyCourseIds,
    topicState,
    completionDates,
    focusSubjectId,
  );
  const finishProjectionCourses = focusSubjectId
    ? buildProjectionCourses(index, focusedCourseIds, topicState, completionDates, focusSubjectId)
    : projectionCourses;
  const projectionSchedulerState: Pick<
    SchedulerState,
    | 'activeCourseId'
    | 'studyCourseIds'
    | 'focusSubjectId'
    | 'mastery'
    | 'lessonRuns'
    | 'recentLearnMinutesByConcept'
  > = schedulerState ?? {
    activeCourseId,
    studyCourseIds,
    focusSubjectId: focusSubjectId ?? undefined,
    mastery,
    lessonRuns: runRows,
    recentLearnMinutesByConcept,
  };
  const recentLearnMinutesBySubject = schedulerRecentLearnMinutesBySubject(
    projectionSchedulerState,
    index,
  );
  const averageXp = averageDailyXp(xpRows, todayLocal);
  const dailyXpAtGoal = defaultAverageDailyXp(prefs);
  const dailyXpAtPace = averageXp > 0 ? averageXp : dailyXpAtGoal;
  const finishesAtPace = projectCourseFinishes({
    courses: finishProjectionCourses,
    dailyXp: dailyXpAtPace,
    today: todayLocal,
    spentBySubject: recentLearnMinutesBySubject,
  });
  const finishesAtGoal =
    dailyXpAtGoal === dailyXpAtPace
      ? finishesAtPace
      : projectCourseFinishes({
          courses: finishProjectionCourses,
          dailyXp: dailyXpAtGoal,
          today: todayLocal,
          spentBySubject: recentLearnMinutesBySubject,
        });
  const todayTopics = activeLearnTopics(activities, projectionCourses, index, todayLocal);
  const projectUpcoming = (
    courses: ProjectionCourse[],
    topicsForToday: typeof todayTopics,
    spentBySubject: Record<string, number>,
  ) => {
    const todayConceptIds = new Set(topicsForToday.map((topic) => topic.conceptId));
    const projection = projectCourseFinishes({
      courses,
      dailyXp: dailyXpAtPace,
      today: shiftLocalDate(todayLocal, 1),
      assumedDoneConceptIds: todayConceptIds,
      spentBySubject,
    });
    return [
      ...topicsForToday,
      ...projection.upcoming.map((topic) => ({
        ...topic,
        dayLabel: projectedDayLabel(topic.date, todayLocal),
      })),
    ];
  };
  const allSubjectsProjectionCourses = focusSubjectId
    ? buildProjectionCourses(index, studyCourseIds, topicState, completionDates, null)
    : projectionCourses;
  const allSubjectsRecentLearnMinutesBySubject = focusSubjectId
    ? schedulerRecentLearnMinutesBySubject(
        { ...projectionSchedulerState, focusSubjectId: undefined },
        index,
      )
    : recentLearnMinutesBySubject;
  const allSubjectsTodayTopics = focusSubjectId
    ? activeLearnTopics(activeActivities, allSubjectsProjectionCourses, index, todayLocal)
    : todayTopics;
  const upNext = {
    upcoming: projectUpcoming(finishProjectionCourses, todayTopics, recentLearnMinutesBySubject),
    allSubjects: focusSubjectId
      ? projectUpcoming(
          allSubjectsProjectionCourses,
          allSubjectsTodayTopics,
          allSubjectsRecentLearnMinutesBySubject,
        )
      : null,
    finished: finishesAtPace.finished,
  };
  const studyCourses = orderCourseIdsBySubject(index, studyCourseIds).flatMap((courseId) => {
    const course = index.coursesById.get(courseId);
    const progress = coursePayload.courses.find((item) => item.id === courseId);
    if (!course || !progress) return [];
    const unit = currentLearnerUnit(
      { activeCourseId: courseId, mastery, lessonRuns: runRows },
      index,
    );
    return [
      {
        id: course.id,
        title: course.title,
        subjectId: subjectForCourse(index, courseId).id,
        topicsDone: progress.topicsDone,
        topicsTotal: progress.topicsTotal,
        unitTitle: course.units[unit - 1]?.title ?? `Unit ${unit}`,
        estimatedFinish: finishesAtPace.byCourse.get(courseId) ?? null,
        estimatedFinishAtGoal: finishesAtGoal.byCourse.get(courseId) ?? null,
      },
    ];
  });
  const topicsDone = topics.filter((topic) => topic.status === 'complete').length;
  const estimatedFinish = finishesAtPace.byCourse.get(currentCourseId ?? '') ?? null;
  const estimatedFinishAtGoal = finishesAtGoal.byCourse.get(currentCourseId ?? '') ?? null;
  const focusedConceptIds = focusSubjectId
    ? new Set(
        studyCourseIds
          .filter((courseId) => subjectForCourse(index, courseId).id === focusSubjectId)
          .flatMap((courseId) => {
            const course = index.coursesById.get(courseId);
            return [
              ...(course?.units.flatMap((unit) => unit.concepts) ?? []),
              ...courseFoundationIds(index, courseId),
            ];
          }),
      )
    : new Set<string>();
  const dueReviewsOutsideFocus = focusSubjectId
    ? new Set(
        (schedulerState
          ? schedulerState.cards
              .filter((card) => isDueToday(card.dueAt, now, timeZone))
              .map((card) => card.conceptId)
          : await store.listDueReviewConcepts(userId, startOfNextCalendarDay(now, timeZone))
        )
          .filter((conceptId) => {
            const concept = index.conceptsById.get(conceptId);
            return concept !== undefined && concept.status !== 'stub';
          })
          .filter((conceptId) => !focusedConceptIds.has(conceptId)),
      ).size
    : 0;
  return {
    streak: buildStreak(xpRows, todayLocal),
    today: {
      needsCourseChoice: needsChoice,
      courseStart: startState.courseStart,
      studyCourses,
      studyFinish: {
        atPace: finishesAtPace.overall,
        atGoal: finishesAtGoal.overall,
      },
      sessionKind: sessionKindForDate(todayLocal),
    },
    activeSubjects,
    focusSubjectId,
    dueReviewsOutsideFocus,
    upNext,
    xp: {
      total: totalXp,
      today: todayXp,
      goal: xpGoalFor(todayLocal, prefs),
      week: weekXp(xpRows, todayLocal, prefs),
    },
    course: {
      title: coursePayload.course.title,
      percentComplete: coursePercent(topicsDone, topics.length),
      topicsDone,
      topicsTotal: topics.length,
      estimatedFinish,
      estimatedFinishAtGoal,
    },
    studyCourses,
    tasks,
    choices,
    doneToday,
    activeSessionId,
  };
}

function projectedDayLabel(date: string, today: string): string {
  const days = Math.round(
    (Date.parse(`${date}T00:00:00.000Z`) - Date.parse(`${today}T00:00:00.000Z`)) / 86_400_000,
  );
  if (days <= 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  const value = new Date(`${date}T12:00:00.000Z`);
  if (days < 7)
    return new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' }).format(value);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(value);
}

async function getProblemsByRun(store: CourseStore, userId: string, runIds: string[]) {
  const rows = await store.listCourseLessonProblems(userId, runIds);
  const byRun = new Map<string, LessonProblem[]>();
  for (const row of rows) {
    const runRows = byRun.get(row.runId) ?? [];
    runRows.push(row);
    byRun.set(row.runId, runRows);
  }
  return byRun;
}
