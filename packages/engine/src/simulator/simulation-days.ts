import type { LearnPayload } from '../api/course.js';
import type { SessionActivity, TodayPayload } from '../api/sessions.js';
import type { ContentIndex } from '../course/types.js';
import { isDueToday } from '../memory/fsrs.js';
import { SCHEDULER_CONFIG } from '../planner/config.js';
import { explainReviewSelection } from '../planner/scheduler.js';
import type { SimulatorAudit } from './audit.js';
import { runDailySessions } from './daily-sessions.js';
import { decisionRandom } from './decisions.js';
import type { SimulatorDriver } from './driver.js';
import { emptyViolationEvidence, schedulerCardEvidence } from './evidence.js';
import { addViolation, markChecked } from './invariants/audit-support.js';
import {
  auditCoursePage,
  coursePageTopics,
  isDone,
  offerProject,
} from './invariants/course-page.js';
import { p5HasNoWorkWindow } from './invariants/review-plan.js';
import { auditPlacementGrants } from './placement.js';
import { maybeSwitchGraphContent, seedScriptedScenario } from './profile-scenarios.js';
import { isScriptedScenarioProfile, type SimulationProfile } from './profiles.js';
import { readProgress } from './reads.js';
import type { DailySimulationStats, LearnerSimulationOptions } from './report-types.js';
import { isReviewActivity, type ProfileRuntime } from './runtime-types.js';
import { auditHome, reviewCardAudit, setP5EvidenceContext } from './simulation-audits.js';
import {
  courseRows,
  fetchCourseCatalog,
  fetchCoursePage,
  incompleteCourse,
  isCourseComplete,
  newTopicsCompleted,
  nextCourseInHomeOrder,
  startCourse,
  syncCourseSummaries,
} from './simulation-courses.js';
import { dateAfter, localDate, localNoon } from './time.js';

function studySkipped(profile: SimulationProfile, day: number): boolean {
  return (profile === 'average' || profile === 'placement') && day % 5 === 0;
}

export async function simulateDays(
  api: SimulatorDriver,
  audit: SimulatorAudit,
  runtime: ProfileRuntime,
  options: LearnerSimulationOptions,
  {
    initialContent,
    realContent,
    graphContent,
    startDate,
    timeZone,
    selectedCourseIds,
    setAuditDay,
  }: {
    initialContent: ContentIndex;
    realContent: ContentIndex;
    graphContent: ContentIndex;
    startDate: string;
    timeZone: string;
    selectedCourseIds: readonly string[];
    setAuditDay: (day: number) => void;
  },
): Promise<void> {
  const { profile, report } = runtime;
  let activeContent = initialContent;
  let currentCourseId: string | undefined;
  const noProgressDays = new Map<string, number>();
  const overdueReported = new Set<string>();

  const dayLimit =
    isScriptedScenarioProfile(profile) || profile === 'scenario-quizzes' ? 1 : options.days;
  for (let day = 1; day <= dayLimit; day += 1) {
    setAuditDay(day);
    let now = localNoon(dateAfter(startDate, day - 1), timeZone);
    const currentCatalog = await fetchCourseCatalog(api, now);
    syncCourseSummaries(runtime, currentCatalog, day - 1);
    const next = nextCourseInHomeOrder(
      currentCatalog,
      selectedCourseIds,
      currentCourseId,
      noProgressDays,
    );
    if (!next) break;
    const courseId = next.id;
    currentCourseId = courseId;
    const skip = studySkipped(profile, day);
    const summary = report.courses.find((item) => item.courseId === courseId);
    if (!skip && summary?.startedDay === null) {
      if (profile !== 'graph-change' || runtime.report.graphChangeDay !== undefined) {
        activeContent = realContent;
      }
      await startCourse(api, activeContent, runtime, courseId, now, day);
      if (summary) summary.startedDay = day;
    } else {
      await api.require({ kind: 'setActiveCourse', body: { courseId } }, now);
    }

    if (day === 1 && isScriptedScenarioProfile(profile)) {
      const userId = api.userId;
      if (!userId) throw new Error('Simulation API did not create a learner');
      await seedScriptedScenario(api.fixtures, userId, profile, activeContent, now);
    }
    if (profile === 'scenario-quizzes') {
      const userId = api.userId;
      if (!userId) throw new Error('Simulation API did not create a learner');
      await api.fixtures.seedCompletedLessons({
        userId,
        conceptIds: activeContent.lessons.map(({ concept }) => concept),
        now,
        xp: { sourceKey: 'scenario:quiz-xp', amount: 150, localDate: localDate(now, timeZone) },
      });
    }
    const today = await api.require<TodayPayload>({ kind: 'today' }, now);
    const learn = await api.require<LearnPayload>({ kind: 'learn' }, now);
    const userId = api.userId;
    if (!userId) throw new Error('Simulation API did not create a learner');
    const budgetChoices: Array<number | undefined> = [10, 20, 30, 45, 60, undefined];
    const scriptedScenario = isScriptedScenarioProfile(profile);
    const selectedBudget =
      profile === 'scenario-quizzes'
        ? 60
        : scriptedScenario
          ? 20
          : budgetChoices[
              Math.floor(
                decisionRandom(profile, day, 'daily-session', 'budget', 1) * budgetChoices.length,
              )
            ];
    const budgetRequest = selectedBudget === undefined ? {} : { budgetMinutes: selectedBudget };
    const stateBeforeSession = await audit.schedulerState(userId, now, activeContent);
    const hadDueReviews = stateBeforeSession.cards.some((card) =>
      isDueToday(card.dueAt, now, stateBeforeSession.timezone ?? timeZone),
    );
    const shouldReplan =
      !scriptedScenario && decisionRandom(profile, day, 'daily-session', 'replan', 1) < 0.2;
    const shouldFocusDueReview =
      !scriptedScenario &&
      hadDueReviews &&
      decisionRandom(profile, day, 'daily-session', 'due-review-focus', 1) < 0.3;
    runtime.activeBehaviors = {
      B1BudgetMinutes: selectedBudget ?? null,
      B2FocusConceptId: null,
      B3PartialExplain: false,
      B4Replan: shouldReplan,
    };
    const progress = await readProgress(audit, userId);
    const initialBudgetMinutes = selectedBudget ?? today.budgetMinutes;
    const initialExplanations = explainReviewSelection(
      stateBeforeSession,
      activeContent,
      now,
      initialBudgetMinutes,
    );
    const homePlanActivities = today.plan.activities.map((activity) => {
      const sessionActivity = activity as Partial<SessionActivity>;
      return {
        kind: activity.kind,
        ...(activity.conceptId ? { conceptId: activity.conceptId } : {}),
        ...(sessionActivity.projectId ? { projectId: sessionActivity.projectId } : {}),
        exerciseIds: sessionActivity.exerciseIds ?? [],
        plannedMinutes: activity.plannedMinutes,
      };
    });
    const homeUsedMinutes = homePlanActivities.reduce(
      (total, activity) => total + activity.plannedMinutes,
      0,
    );
    const homeReviewCap =
      initialExplanations[0]?.reviewCap ??
      Math.floor(initialBudgetMinutes * SCHEDULER_CONFIG.weekday.reviewBudgetRatio);
    const homeReviewMinutes = homePlanActivities
      .filter(isReviewActivity)
      .reduce((total, activity) => total + activity.plannedMinutes, 0);
    runtime.violationEvidenceContext = {
      ...emptyViolationEvidence(),
      beforeCards: schedulerCardEvidence(stateBeforeSession, now),
      mastery: [...progress.masteryByKey].map(([key, record]) => {
        const separator = key.lastIndexOf(':');
        return {
          conceptId: key.slice(0, separator),
          dimension: key.slice(separator + 1),
          state: record.state,
          inferred: record.inferred,
        };
      }),
      schedulerExplanations: initialExplanations,
      budgetMinutes: initialBudgetMinutes,
      reviewCapMinutes: homeReviewCap,
      usedMinutes: homeUsedMinutes,
      remainingMinutes: Math.max(0, initialBudgetMinutes - homeUsedMinutes),
      remainingReviewCapMinutes: Math.max(0, homeReviewCap - homeReviewMinutes),
      behaviors: { ...runtime.activeBehaviors, B2FocusConceptId: null },
      planActivities: homePlanActivities,
      lessonRuns: progress.lessonRuns.map((run) => ({
        conceptId: run.conceptId,
        status: run.status,
        ...(run.retryAfter ? { retryAfter: run.retryAfter.toISOString() } : {}),
      })),
    };
    await auditHome(api, now, runtime, day, courseId, today, learn, progress, activeContent);
    const pageBefore = await fetchCoursePage(api, now, courseId);
    auditCoursePage(runtime, day, courseId, pageBefore, progress, activeContent);
    for (const unit of pageBefore.units) {
      if (unit.project?.available) offerProject(runtime, day, courseId, unit.project.id);
    }

    const daily: DailySimulationStats = {
      day,
      date: localDate(now, timeZone),
      courseId,
      studied: !skip,
      lessons: 0,
      reviews: 0,
      reviewAttempts: 0,
      explicitReviews: 0,
      positiveImplicitCredits: 0,
      negativeImplicitCredits: 0,
      coveredSkips: 0,
      newTopicsCompleted: 0,
      offers: [],
      plans: [],
      lessonRunStatuses: [],
      courseTopics: coursePageTopics(pageBefore).map((topic) => ({
        conceptId: topic.conceptId,
        title: topic.title,
        status: topic.status,
        missingPrereqs: (topic.needs ?? []).map(({ id, title }) => ({ id, title })),
        ...(topic.retry ? { retry: topic.retry } : {}),
      })),
    };
    now = await runDailySessions({
      api,
      audit,
      activeContent,
      runtime,
      now,
      timeZone,
      day,
      courseId,
      userId,
      today,
      learn,
      pageBefore,
      stateBeforeSession,
      skip,
      selectedBudget,
      budgetRequest,
      shouldReplan,
      shouldFocusDueReview,
      daily,
    });
    const pageAfter = await fetchCoursePage(api, now, courseId);
    daily.newTopicsCompleted = newTopicsCompleted(pageBefore, pageAfter);
    daily.plans = runtime.planEvidenceByDay.get(day) ?? [];
    const endOfDayProgress = await readProgress(audit, userId);
    daily.lessonRunStatuses = endOfDayProgress.lessonRuns.map((run) => ({
      conceptId: run.conceptId,
      status: run.status,
      ...(run.retryAfter ? { retryAfter: run.retryAfter.toISOString() } : {}),
    }));
    report.dailyStats.push(daily);

    for (const [conceptId, halt] of runtime.noProgressHalts) {
      if (day > halt.day + 1 && !halt.reviewed && !halt.violationReported) {
        halt.violationReported = true;
        addViolation(runtime, day, 'P9', conceptId, halt.targetPrereqIds, {
          courseId,
          conceptId,
          details: 'no-progress halt lacked a key-prerequisite review within one day',
        });
      }
    }

    const afterStudyCatalog = await fetchCourseCatalog(api, now);
    const currentCourse = courseRows(afterStudyCatalog).find((course) => course.id === courseId);
    const courseComplete = currentCourse ? isCourseComplete(currentCourse) : false;
    const noProgress =
      !courseComplete && daily.newTopicsCompleted === 0 && daily.reviewAttempts === 0;
    noProgressDays.set(courseId, noProgress ? (noProgressDays.get(courseId) ?? 0) + 1 : 0);
    if (
      day >= 7 &&
      courseRows(afterStudyCatalog).some(
        (course) => selectedCourseIds.includes(course.id) && !isCourseComplete(course),
      )
    ) {
      const firstDay = day - 6;
      const remedialReviewDays = new Set(runtime.remedialReviewEvents.map((event) => event.day));
      if (p5HasNoWorkWindow(report.dailyStats, day, remedialReviewDays)) {
        setP5EvidenceContext(runtime, day);
        addViolation(runtime, day, 'P5', courseId, [], {
          courseId,
          details: `days ${firstDay}-${day} had no lesson attempts, review attempts, or remedial reviews`,
        });
      }
    }

    await reviewCardAudit(runtime, audit, userId, now, day, timeZone, overdueReported);
    await auditPlacementGrants({
      audit,
      userId,
      content: activeContent,
      day,
      state: runtime.placement,
      coursePageTopics: coursePageTopics(pageAfter),
      plannedLearnConceptIds: daily.plans.flatMap((plan) =>
        plan.activities.flatMap((activity) =>
          activity.kind === 'learn' && activity.conceptId ? [activity.conceptId] : [],
        ),
      ),
      countsComplete: (conceptId) => isDone(conceptId, endOfDayProgress, activeContent),
      markChecked: (invariant) => markChecked(runtime, invariant),
      addViolation: (invariant, conceptId, details, evidenceConceptIds, grants) =>
        addViolation(runtime, day, invariant, conceptId, [], {
          courseId,
          conceptId,
          details,
          evidenceConceptIds,
          placementGrants: grants,
        }),
    });
    const switchedContent = await maybeSwitchGraphContent(
      api,
      audit,
      runtime,
      day,
      courseId,
      realContent,
      graphContent,
      now,
    );
    if (switchedContent === realContent) activeContent = realContent;
    const catalog = await fetchCourseCatalog(api, now);
    syncCourseSummaries(runtime, catalog, day);
    report.daysSimulated = day;
    options.onProgress?.(
      `${profile}: day ${day}/${options.days}, ${courseId}, ` +
        `${report.courses.filter((item) => item.finishedDay !== null).length}/` +
        `${report.courses.length} courses complete`,
    );
    if (!incompleteCourse(catalog, selectedCourseIds)) break;
  }
}
