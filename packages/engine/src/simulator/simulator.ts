import type { ContentIndex } from '../course/types.js';
import type { SimulatorDriverFactory } from './driver.js';
import { emptyViolationEvidence } from './evidence.js';
import { addViolation } from './invariants/audit-support.js';
import { P28Audit } from './invariants/quiz.js';
import {
  scenarioCourseFilterSkipReason,
  validateSimulationCourseIds,
} from './invariants/review-plan.js';
import { emptyPlacementAuditState, recordLessonRunsAtWithdrawal } from './placement.js';
import { createProfileReport, finishProfileReport } from './profile-report.js';
import {
  scriptedScenarioContent,
  selectScenarioTarget,
  toGraphChangeContent,
} from './profile-scenarios.js';
import { isScriptedScenarioProfile, type SimulationProfile } from './profiles.js';
import type {
  LearnerSimulationOptions,
  LearnerSimulationReport,
  ProfileSimulationReport,
} from './report-types.js';
import type { ProfileRuntime } from './runtime-types.js';
import {
  courseRows,
  fetchCourseCatalog,
  isCourseComplete,
  syncCourseSummaries,
} from './simulation-courses.js';
import { simulateDays } from './simulation-days.js';
import { dateAfter, localNoon } from './time.js';

function seedFor(profile: SimulationProfile): number {
  let seed = 2_166_136_261;
  for (const character of profile) {
    seed = Math.imul(seed ^ character.charCodeAt(0), 16_777_619);
  }
  return seed >>> 0;
}

async function simulateProfile(
  createDriver: SimulatorDriverFactory,
  realContent: ContentIndex,
  options: LearnerSimulationOptions,
  profile: SimulationProfile,
  target: ProfileSimulationReport['scenarioTarget'],
): Promise<ProfileSimulationReport> {
  const scriptedScenario = isScriptedScenarioProfile(profile);
  const timeZone = options.timeZone ?? (scriptedScenario ? 'UTC' : 'America/Los_Angeles');
  const startDate = options.startDate ?? (scriptedScenario ? '2026-01-14' : '2026-01-01');
  const seed = seedFor(profile);
  const graphContent =
    profile === 'graph-change' && target ? toGraphChangeContent(realContent, target) : realContent;
  const initialContent = profile === 'graph-change' ? graphContent : realContent;
  const firstNow = localNoon(startDate, timeZone);
  const api = createDriver({ content: initialContent, timeZone, initialNow: firstNow, profile });
  const audit = api.audit;
  const report = createProfileReport(profile, seed, options);
  if (target) report.scenarioTarget = target;
  const runtime: ProfileRuntime = {
    profile,
    seed,
    report,
    violationKeys: new Set(),
    offeredProjectKeys: new Set(),
    lastPracticed: new Map(),
    choiceStartability: new Map(),
    answered: 0,
    wrongAnswers: 0,
    weakPrereqs: profile === 'gap' && target ? [target.prerequisiteId] : [],
    completedRemedialReviews: new Set(),
    lastHaltedPointIndex: new Map(),
    haltEvents: [],
    remediationFlagEvents: [],
    remedialReviewEvents: [],
    retryEvents: [],
    postRetryCompletionEvents: [],
    openFlagKeys: new Set(),
    awaitingRetryStart: new Set(),
    retriedConcepts: new Set(),
    completedAfterRetryConcepts: new Set(),
    noProgressHalts: new Map(),
    overdueRetryReported: new Set(),
    activityKeyById: new Map(),
    decisionAttempts: new Map(),
    checkedReviewLogIds: new Set(),
    pendingP18: [],
    violationEvidenceContext: emptyViolationEvidence(),
    planEvidenceByDay: new Map(),
    activeBehaviors: {
      B1BudgetMinutes: null,
      B2FocusConceptId: null,
      B3PartialExplain: false,
      B4Replan: false,
    },
    reviewActivityDimensionOrder: new Map(),
    reviewActivityAttemptIndex: new Map(),
    placement: emptyPlacementAuditState(),
    p28Audit: new P28Audit(),
  };
  let auditDay = 0;
  api.afterCall = async (method, path, now, trace) => {
    if (!api.userId) return;
    await recordLessonRunsAtWithdrawal(audit, api.userId, runtime.placement);
    if (
      trace.length > 0 ||
      (method === 'POST' &&
        (path === '/attempts' ||
          /^\/sessions\/[^/]+\/activities\/[^/]+\/progress$/.test(path) ||
          /^\/placement\/[^/]+\/answer$/.test(path) ||
          path === '/placement' ||
          /^\/lessons\/[^/]+\/(run\/answer|quiz\/submit)$/.test(path) ||
          /^\/quizzes\/[^/]+\/finalize$/.test(path)))
    ) {
      await runtime.p28Audit.audit(audit, runtime, api.userId, now, timeZone, auditDay, trace);
    }
  };

  try {
    let catalog = await fetchCourseCatalog(api, firstNow);
    const allCourseIds = courseRows(catalog).map((course) => course.id);
    const selectedCourseIds = options.courseIds
      ? allCourseIds.filter((courseId) => options.courseIds?.includes(courseId))
      : allCourseIds;
    for (const courseId of options.courseIds ?? []) {
      if (!allCourseIds.includes(courseId)) {
        throw new Error(`Unknown course ${courseId}`);
      }
    }
    report.courses = courseRows(catalog)
      .filter((course) => selectedCourseIds.includes(course.id))
      .map((course) => ({
        courseId: course.id,
        title: course.title,
        startedDay: null,
        finishedDay: null,
        daysToFinish: null,
      }));
    syncCourseSummaries(runtime, catalog, 0);

    await simulateDays(api, audit, runtime, options, {
      initialContent,
      realContent,
      graphContent,
      startDate,
      timeZone,
      selectedCourseIds,
      setAuditDay: (day) => {
        auditDay = day;
      },
    });

    const finalNow = localNoon(
      dateAfter(startDate, Math.max(report.daysSimulated - 1, 0)),
      timeZone,
    );
    catalog = await fetchCourseCatalog(api, finalNow);
    syncCourseSummaries(runtime, catalog, report.daysSimulated);
    if (profile === 'diligent') {
      for (const course of courseRows(catalog)) {
        if (!selectedCourseIds.includes(course.id) || isCourseComplete(course)) continue;
        addViolation(runtime, options.days, 'P7', course.id, [], { courseId: course.id });
      }
    }
    return await finishProfileReport(api, audit, runtime, realContent);
  } finally {
    await api.cleanup();
  }
}

export async function simulateLearners(
  createDriver: SimulatorDriverFactory,
  content: ContentIndex,
  options: LearnerSimulationOptions,
): Promise<LearnerSimulationReport> {
  validateSimulationCourseIds(
    options.courseIds,
    new Set(content.coursesById.keys()),
    options.scenarioContent?.courses.map(({ id }) => id),
  );
  const startedAt = performance.now();
  const profiles: ProfileSimulationReport[] = [];
  const skippedProfiles: LearnerSimulationReport['skippedProfiles'] = [];
  const previousNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'test';
  try {
    for (const profile of options.profiles) {
      options.onProgress?.(`Starting ${profile}`);
      const scenarioProfile = isScriptedScenarioProfile(profile);
      if (scenarioProfile && !options.scenarioContent) {
        throw new Error(`Scripted scenario ${profile} requires fixture content`);
      }
      const target = selectScenarioTarget(content, profile, options.courseIds);
      const skipReason =
        (profile === 'gap' || profile === 'graph-change') && !target
          ? 'No eligible prerequisite in the selected courses for this scenario'
          : scenarioCourseFilterSkipReason(
              profile,
              options.courseIds,
              options.scenarioContent?.courses[0]?.id,
            );
      if (skipReason) {
        skippedProfiles.push({ profile, reason: skipReason });
        options.onProgress?.(`Skipping ${profile}: ${skipReason}`);
        continue;
      }
      const profileContent = scenarioProfile
        ? scriptedScenarioContent(profile, options.scenarioContent ?? content)
        : content;
      profiles.push(await simulateProfile(createDriver, profileContent, options, profile, target));
    }
  } finally {
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
  }
  return {
    generatedAt: new Date().toISOString(),
    timeZone: options.timeZone ?? 'America/Los_Angeles',
    dayCap: options.days,
    runtimeMs: Math.round(performance.now() - startedAt),
    profiles,
    skippedProfiles,
  };
}
