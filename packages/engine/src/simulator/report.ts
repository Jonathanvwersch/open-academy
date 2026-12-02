import { checkedInvariantIds, invariants } from './invariants/identifiers.js';
import type {
  CheckedInvariantId,
  LearnerSimulationReport,
  SimulationViolation,
} from './report-types.js';

function durationText(milliseconds: number): string {
  const seconds = milliseconds / 1_000;
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  return `${Math.floor(seconds / 60)}m ${(seconds % 60).toFixed(0)}s`;
}

function exampleText(violation: SimulationViolation): string {
  const missing =
    violation.missingAncestors.length > 0
      ? `; missing ancestors: ${violation.missingAncestors.join(', ')}`
      : '';
  const startable =
    violation.startable === undefined
      ? ''
      : `; API startable: ${violation.startable ? 'yes' : 'no'}`;
  const context = violation.courseId ? ` in ${violation.courseId}` : '';
  const details = violation.details ? ` (${violation.details})` : '';
  const evidence = violation.evidence;
  const evidenceText = JSON.stringify({
    beforeCards: evidence.beforeCards,
    afterCards: evidence.afterCards,
    activityLogs: evidence.activityLogs,
    mastery: evidence.mastery,
    schedulerExplanations: evidence.schedulerExplanations,
    retryDecisions: evidence.retryDecisions,
    implicitRepetitionTrace: evidence.implicitRepetitionTrace,
    prerequisiteResetEvidence: evidence.prerequisiteResetEvidence,
    budgetMinutes: evidence.budgetMinutes,
    reviewCapMinutes: evidence.reviewCapMinutes,
    usedMinutes: evidence.usedMinutes,
    remainingMinutes: evidence.remainingMinutes,
    remainingReviewCapMinutes: evidence.remainingReviewCapMinutes,
    behaviors: evidence.behaviors,
    planActivities: evidence.planActivities,
    lessonRuns: evidence.lessonRuns,
    planHistory: evidence.planHistory,
    quiz: evidence.quiz,
  });
  return `Day ${violation.day}: \`${violation.entityId}\`${context}${missing}${startable}${details}; evidence: ${evidenceText}`;
}

export function renderMarkdownReport(report: LearnerSimulationReport): string {
  const lines = [
    '# Learner simulation report',
    '',
    `- Generated: ${report.generatedAt}`,
    `- Runtime: ${durationText(report.runtimeMs)}`,
    `- Time zone: ${report.timeZone}`,
    `- Day cap: ${report.dayCap}`,
    '',
    '## Summary',
    '',
    '| Profile | Courses finished | Days simulated | Lessons/day mean / max | Reviews/day mean / max | Explicit reviews | Implicit + / − | Covered skips | P11 checks | P11 ambiguous | Activity penalties | Wrong |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
    ...report.profiles.map(
      (profile) =>
        `| ${profile.profile} | ${profile.courses.filter((course) => course.finishedDay !== null).length}/${profile.courses.length} | ${profile.daysSimulated} | ${profile.totals.lessonsPerDayMean.toFixed(2)} / ${profile.totals.lessonsPerDayMax} | ${profile.totals.reviewsPerDayMean.toFixed(2)} / ${profile.totals.reviewsPerDayMax} | ${profile.totals.explicitReviews} | ${profile.totals.positiveImplicitCredits} / ${profile.totals.negativeImplicitCredits} | ${profile.totals.coveredSkips} | ${profile.p11CheckedEvents} | ${profile.p11AmbiguousEvents} | ${profile.totals.activityPenalties} | ${profile.totals.wrongPercent.toFixed(1)}% |`,
    ),
    '',
  ];
  if (report.skippedProfiles.length > 0) {
    lines.push(
      '## Skipped profiles',
      '',
      ...report.skippedProfiles.map(({ profile, reason }) => `- ${profile}: ${reason}.`),
      '',
    );
  }
  for (const profile of report.profiles) {
    lines.push(
      `## ${profile.profile}`,
      '',
      `Seed: \`${profile.seed}\`. Finished all selected courses: **${profile.finishedAllCourses}**.`,
    );
    if (profile.scenarioTarget) {
      const { courseId, conceptId, prerequisiteId } = profile.scenarioTarget;
      lines.push(`Scenario target in ${courseId}: ${conceptId} uses ${prerequisiteId}.`);
    }
    if (profile.graphChangeDay !== undefined) {
      lines.push(`Graph-change content switched on day ${profile.graphChangeDay}.`);
    }
    const remediation = profile.remediation;
    const speed = profile.p28;
    lines.push(
      `P28: ${speed.successfulReviewsChecked} logged successful reviews checked; ${speed.initialSchedulesChecked} unlogged initial schedules checked; ${speed.positiveTargetsChecked} positive FIRe targets checked; ${speed.slowTargetsGated} gated. Final learner-topic speeds: ${speed.topicsBelowOne} below 1, ${speed.topicsAboveOne} above 1.`,
    );
    const flagList =
      remediation.flagsOpened
        .map((event) => `day ${event.day} ${event.conceptId} → ${event.prerequisiteId}`)
        .join('; ') || 'none';
    lines.push(
      '',
      '| Course | Started day | Finished day | Days to finish |',
      '| --- | ---: | ---: | ---: |',
      ...profile.courses.map(
        (course) =>
          `| ${course.title} (\`${course.courseId}\`) | ${course.startedDay ?? 'not started'} | ${course.finishedDay ?? 'not finished'} | ${course.daysToFinish ?? 'n/a'} |`,
      ),
      '',
      `Lessons/day: mean ${profile.totals.lessonsPerDayMean.toFixed(2)}, max ${profile.totals.lessonsPerDayMax}.`,
      `Reviews/day: mean ${profile.totals.reviewsPerDayMean.toFixed(2)}, max ${profile.totals.reviewsPerDayMax}.`,
      `P11 checked events: ${profile.p11CheckedEvents}.`,
      `P11 ambiguous events: ${profile.p11AmbiguousEvents}.`,
      `Activity penalties: ${profile.totals.activityPenalties}. Wrong answers: ${profile.totals.wrongAnswers}/${profile.totals.answers} (${profile.totals.wrongPercent.toFixed(1)}%).`,
      `Remediation: ${remediation.totals.halts} halts (${remediation.totals.noProgressHalts} no-progress); ${remediation.totals.remediationFlagsOpened} flags opened [${flagList}]; ${remediation.totals.remedialReviewsCompleted} remedial reviews completed; ${remediation.totals.retriesStarted} retries started; ${remediation.totals.lessonsCompletedAfterRetry} lessons completed after retry.`,
      '',
    );
    if (profile.profile === 'gap') {
      lines.push('### Gap lesson timelines', '');
      if (remediation.gapTimeline?.length) {
        for (const timeline of remediation.gapTimeline) {
          const flags = timeline.flagsOpened
            .map((event) => `day ${event.day} ${event.prerequisiteId}`)
            .join(', ');
          const reviews = timeline.prereqsReviewed
            .map((event) => `day ${event.day} ${event.prerequisiteId}`)
            .join(', ');
          lines.push(
            `- **${timeline.title}** (\`${timeline.conceptId}\`): halted ${timeline.haltDays.map((day) => `day ${day}`).join(', ') || 'never'}; retried ${timeline.retryDays.map((day) => `day ${day}`).join(', ') || 'never'}; flags opened ${flags || 'none'}; prereqs reviewed ${reviews || 'none'}; completed ${timeline.completionDays.map((day) => `day ${day}`).join(', ') || 'not after a retry'}.`,
          );
        }
      } else {
        lines.push('No affected lessons halted.', '');
      }
      lines.push('');
    }
    lines.push('### Violations', '');
    lines.push(
      '| Invariant | Violations | Checked |',
      '| --- | ---: | ---: |',
      ...invariants.map(
        (invariant) =>
          `| ${invariant} | ${profile.violationCounts[invariant]} | ${checkedInvariantIds.includes(invariant as CheckedInvariantId) ? profile.checkedCounts[invariant as CheckedInvariantId] : '—'} |`,
      ),
      '',
    );
    for (const invariant of invariants) {
      const violations = profile.violations.filter((item) => item.invariant === invariant);
      lines.push(`#### ${invariant} (${violations.length})`, '');
      if (violations.length === 0) {
        lines.push('No violations observed.', '');
        continue;
      }
      lines.push(...violations.slice(0, 10).map((violation) => `- ${exampleText(violation)}`), '');
    }
    const p5Violations = profile.violations.filter((item) => item.invariant === 'P5');
    if (p5Violations.length > 0) {
      lines.push('### P5 daily offers and course state', '');
      for (const violation of p5Violations) {
        const firstDay = Math.max(1, violation.day - 6);
        for (const daily of profile.dailyStats.filter(
          (item) => item.day >= firstDay && item.day <= violation.day,
        )) {
          const offers =
            daily.offers
              .map((offer) => {
                const id = offer.conceptId ?? offer.projectId ?? offer.paperId;
                const reviewTopics = offer.reviewTopics?.map((topic) => topic.conceptId).join(', ');
                return id
                  ? `${offer.kind} ${id}`
                  : reviewTopics
                    ? `${offer.kind} ${reviewTopics}`
                    : offer.kind;
              })
              .join('; ') || 'no session activities';
          lines.push(`- Day ${daily.day} (${daily.courseId ?? 'no course'}): ${offers}.`);
          for (const plan of daily.plans) {
            const activities =
              plan.activities
                .map(
                  (activity) =>
                    `${activity.kind} ${activity.conceptId ?? activity.projectId ?? ''} (${activity.plannedMinutes}m${activity.status ? `, ${activity.status}` : ''})`,
                )
                .join('; ') || 'no activities';
            lines.push(
              `  - ${plan.label} ${plan.path}, effective budget ${plan.budgetMinutes}m, focus ${plan.requestBody.focusConceptId ?? 'none'}: ${activities}.`,
            );
            lines.push(
              `  - Scheduler: ${plan.schedulerExplanations.map((item) => `${item.conceptId}=${item.result}${item.coveringConceptId ? `:${item.coveringConceptId}` : ''}`).join('; ') || 'no due-review explanations'}.`,
            );
            lines.push(`  - Behaviors: ${JSON.stringify(plan.behaviors)}.`);
          }
          lines.push(
            `  - Lesson runs: ${daily.lessonRunStatuses.map((run) => `${run.conceptId}=${run.status}`).join('; ') || 'none'}.`,
          );
        }
        const evidence = profile.dailyStats.find((item) => item.day === violation.day);
        if (evidence) {
          lines.push(
            `- Day ${violation.day} topics remaining: ${
              evidence.courseTopics
                .filter((topic) => topic.status !== 'complete')
                .map(
                  (topic) =>
                    `\`${topic.conceptId}\` (${topic.status}; missingPrereqs: ${topic.missingPrereqs.map((prereq) => prereq.id).join(', ') || 'none'})`,
                )
                .join('; ') || 'none'
            }.`,
          );
          for (const topic of evidence.courseTopics.filter((item) => item.retry)) {
            lines.push(
              `- Day ${violation.day} retry state for \`${topic.conceptId}\`: after ${topic.retry?.after ?? 'no delay'}; review first ${topic.retry?.reviewFirst.map((item) => item.id).join(', ') || 'none'}.`,
            );
          }
        }
      }
      lines.push('');
    }
    lines.push('### Project and paper activity', '');
    lines.push(
      `Projects offered: ${profile.projectsOffered.length === 0 ? 'none' : profile.projectsOffered.map((item) => `day ${item.day} ${item.projectId}`).join(', ')}.`,
    );
    lines.push(
      `Papers recorded: ${profile.papersRecorded.length === 0 ? 'none' : profile.papersRecorded.map((item) => `day ${item.day} ${item.paperId}`).join(', ')}.`,
      '',
    );
  }
  return `${lines.join('\n')}\n`;
}
