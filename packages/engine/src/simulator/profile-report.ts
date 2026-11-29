import type { ContentIndex } from '../course/types.js';
import type { SimulatorAudit } from './audit.js';
import type { SimulatorDriver } from './driver.js';
import { checkedInvariantIds, invariants } from './invariants/identifiers.js';
import type { SimulationProfile } from './profiles.js';
import type {
  CheckedInvariantCounts,
  DailySimulationStats,
  GapLessonTimeline,
  InvariantId,
  LearnerSimulationOptions,
  ProfileSimulationReport,
  RemediationSimulationReport,
  SimulationViolation,
} from './report-types.js';
import type { ProfileRuntime } from './runtime-types.js';

function getViolationCounts(violations: SimulationViolation[]): Record<InvariantId, number> {
  return Object.fromEntries(
    invariants.map((invariant) => [
      invariant,
      violations.filter((violation) => violation.invariant === invariant).length,
    ]),
  ) as Record<InvariantId, number>;
}

function summarizeDailyStats(stats: DailySimulationStats[]) {
  const mean = (values: number[]) =>
    values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
  return {
    lessonsPerDayMean: mean(stats.map((item) => item.lessons)),
    lessonsPerDayMax: Math.max(0, ...stats.map((item) => item.lessons)),
    reviewsPerDayMean: mean(stats.map((item) => item.reviews)),
    reviewsPerDayMax: Math.max(0, ...stats.map((item) => item.reviews)),
    explicitReviews: stats.reduce((total, item) => total + item.explicitReviews, 0),
    positiveImplicitCredits: stats.reduce((total, item) => total + item.positiveImplicitCredits, 0),
    negativeImplicitCredits: stats.reduce((total, item) => total + item.negativeImplicitCredits, 0),
    coveredSkips: stats.reduce((total, item) => total + item.coveredSkips, 0),
  };
}

function remediationReport(
  runtime: ProfileRuntime,
  content: ContentIndex,
): RemediationSimulationReport {
  const report: RemediationSimulationReport = {
    totals: {
      halts: runtime.haltEvents.length,
      noProgressHalts: runtime.haltEvents.filter((event) => event.noProgress).length,
      remediationFlagsOpened: runtime.remediationFlagEvents.length,
      remedialReviewsCompleted: new Set(
        runtime.remedialReviewEvents.map((event) => `${event.day}|${event.prerequisiteId}`),
      ).size,
      retriesStarted: runtime.retryEvents.length,
      lessonsCompletedAfterRetry: runtime.postRetryCompletionEvents.length,
    },
    halts: runtime.haltEvents,
    flagsOpened: runtime.remediationFlagEvents,
    remedialReviewsCompleted: runtime.remedialReviewEvents,
    retriesStarted: runtime.retryEvents,
    lessonsCompletedAfterRetry: runtime.postRetryCompletionEvents,
  };
  if (runtime.profile !== 'gap') return report;

  const timelines = new Map<string, GapLessonTimeline>();
  const timelineFor = (conceptId: string) => {
    let timeline = timelines.get(conceptId);
    if (!timeline) {
      timeline = {
        conceptId,
        title: content.conceptsById.get(conceptId)?.title ?? conceptId,
        haltDays: [],
        retryDays: [],
        flagsOpened: [],
        prereqsReviewed: [],
        completionDays: [],
      };
      timelines.set(conceptId, timeline);
    }
    return timeline;
  };
  for (const event of runtime.haltEvents) timelineFor(event.conceptId).haltDays.push(event.day);
  for (const event of runtime.retryEvents) timelineFor(event.conceptId).retryDays.push(event.day);
  for (const event of runtime.remediationFlagEvents) {
    timelineFor(event.conceptId).flagsOpened.push({
      day: event.day,
      prerequisiteId: event.prerequisiteId,
    });
  }
  for (const event of runtime.remedialReviewEvents) {
    timelineFor(event.conceptId).prereqsReviewed.push({
      day: event.day,
      prerequisiteId: event.prerequisiteId,
    });
  }
  for (const event of runtime.postRetryCompletionEvents) {
    timelineFor(event.conceptId).completionDays.push(event.day);
  }
  report.gapTimeline = [...timelines.values()].sort(
    (left, right) =>
      (left.haltDays[0] ?? 0) - (right.haltDays[0] ?? 0) ||
      left.conceptId.localeCompare(right.conceptId),
  );
  return report;
}

export function createProfileReport(
  profile: SimulationProfile,
  seed: number,
  options: LearnerSimulationOptions,
): ProfileSimulationReport {
  return {
    profile,
    seed,
    dayCap: options.days,
    daysSimulated: 0,
    finishedAllCourses: false,
    courses: [],
    dailyStats: [],
    projectsOffered: [],
    papersRecorded: [],
    remediation: {
      totals: {
        halts: 0,
        noProgressHalts: 0,
        remediationFlagsOpened: 0,
        remedialReviewsCompleted: 0,
        retriesStarted: 0,
        lessonsCompletedAfterRetry: 0,
      },
      halts: [],
      flagsOpened: [],
      remedialReviewsCompleted: [],
      retriesStarted: [],
      lessonsCompletedAfterRetry: [],
    },
    p11CheckedEvents: 0,
    p11AmbiguousEvents: 0,
    p28: {
      successfulReviewsChecked: 0,
      initialSchedulesChecked: 0,
      positiveTargetsChecked: 0,
      slowTargetsGated: 0,
      topicsBelowOne: 0,
      topicsAboveOne: 0,
    },
    checkedCounts: Object.fromEntries(
      checkedInvariantIds.map((id) => [id, 0]),
    ) as CheckedInvariantCounts,
    totals: {
      lessonsPerDayMean: 0,
      lessonsPerDayMax: 0,
      reviewsPerDayMean: 0,
      reviewsPerDayMax: 0,
      answers: 0,
      explicitReviews: 0,
      positiveImplicitCredits: 0,
      negativeImplicitCredits: 0,
      coveredSkips: 0,
      wrongAnswers: 0,
      wrongPercent: 0,
      activityPenalties: 0,
    },
    violationCounts: getViolationCounts([]),
    violations: [],
  };
}

export async function finishProfileReport(
  api: SimulatorDriver,
  audit: SimulatorAudit,
  runtime: ProfileRuntime,
  realContent: ContentIndex,
): Promise<ProfileSimulationReport> {
  const { report } = runtime;
  report.finishedAllCourses = report.courses.every((course) => course.finishedDay !== null);
  report.totals = {
    ...summarizeDailyStats(report.dailyStats),
    answers: runtime.answered,
    wrongAnswers: runtime.wrongAnswers,
    wrongPercent: runtime.answered === 0 ? 0 : (runtime.wrongAnswers / runtime.answered) * 100,
    activityPenalties: api.userId ? await audit.activityPenaltyCount(api.userId) : 0,
  };
  report.remediation = remediationReport(runtime, realContent);
  for (const speed of runtime.p28Audit.speeds().values()) {
    if (speed < 1) report.p28.topicsBelowOne += 1;
    if (speed > 1) report.p28.topicsAboveOne += 1;
  }
  report.violationCounts = getViolationCounts(report.violations);
  return report;
}
