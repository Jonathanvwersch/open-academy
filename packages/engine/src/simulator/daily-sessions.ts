import type { CoursePayload, LearnPayload } from '../api/course.js';
import type { SessionActivity, TodayPayload } from '../api/sessions.js';
import type { ContentIndex } from '../course/types.js';
import { explainReviewSelectionForReplan } from '../planner/scheduler.js';
import type { PlannedActivity, SchedulerState } from '../planner/types.js';
import { activityWasSkipped, processActivityWithMetrics } from './activity-metrics.js';
import type { SimulatorAudit } from './audit.js';
import { decisionRandom } from './decisions.js';
import type { SimulatorDriver } from './driver.js';
import { auditCompressionPlan } from './invariants/compression-plan.js';
import { auditQuizOffer } from './invariants/quiz.js';
import { newActivitiesForReplan } from './invariants/review-plan.js';
import { auditSavedSessionPlan } from './invariants/saved-plan.js';
import { readProgress } from './reads.js';
import type { DailySimulationStats, SimulatedSessionOffer } from './report-types.js';
import type { ProfileRuntime, SimActivity } from './runtime-types.js';
import { auditSessionActivity } from './simulation-audits.js';
import { list, object, text } from './value.js';

function sessionOffer(activity: SimActivity): SimulatedSessionOffer {
  return {
    kind: activity.kind,
    ...(activity.conceptId ? { conceptId: activity.conceptId } : {}),
    ...(activity.projectId ? { projectId: activity.projectId } : {}),
    ...(activity.paperId ? { paperId: activity.paperId } : {}),
    ...(activity.reviewTopics ? { reviewTopics: activity.reviewTopics } : {}),
  };
}

export async function runDailySessions({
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
}: {
  api: SimulatorDriver;
  audit: SimulatorAudit;
  activeContent: ContentIndex;
  runtime: ProfileRuntime;
  now: Date;
  timeZone: string;
  day: number;
  courseId: string;
  userId: string;
  today: TodayPayload;
  learn: LearnPayload;
  pageBefore: CoursePayload;
  stateBeforeSession: SchedulerState;
  skip: boolean;
  selectedBudget: number | undefined;
  budgetRequest: { budgetMinutes?: number };
  shouldReplan: boolean;
  shouldFocusDueReview: boolean;
  daily: DailySimulationStats;
}): Promise<Date> {
  const { profile } = runtime;
  let ranDueFocus = false;
  if (!skip) {
    const session = object(
      await api.require(
        {
          kind: 'createSession',
          body: {
            kind: today.sessionKind,
            ...budgetRequest,
          },
        },
        now,
      ),
    );
    const sessionId = text(session.id);
    if (!sessionId) throw new Error('Session start did not return an id');
    const paperId = pageBefore.units
      .find((unit) => unit.unit === pageBefore.currentUnit)
      ?.papers.find((paper) => paper.status !== 'completed')?.id;
    const activities = list(session.activities).map((activity, index) => {
      const parsed = object(activity) as unknown as SimActivity;
      runtime.activityKeyById.set(
        parsed.id,
        `day:${day}|session:home|activity:${index}|${parsed.kind}|${parsed.conceptId ?? ''}`,
      );
      return parsed.kind === 'paper' && paperId ? { ...parsed, paperId } : parsed;
    });
    await auditQuizOffer(
      audit,
      runtime,
      day,
      userId,
      today.quizOffer,
      activities,
      selectedBudget ?? today.budgetMinutes,
    );
    auditSavedSessionPlan(
      runtime,
      day,
      courseId,
      'home plan',
      stateBeforeSession,
      activeContent,
      now,
      selectedBudget ?? today.budgetMinutes,
      learn,
      activities,
    );
    daily.coveredSkips += await auditCompressionPlan(
      audit,
      runtime,
      userId,
      activeContent,
      now,
      day,
      courseId,
      activities,
    );
    daily.offers.push(...activities.map(sessionOffer));
    for (const activity of activities) {
      if (await activityWasSkipped(audit, activity.id)) continue;
      const activityProgress = await readProgress(audit, userId);
      const activityState = await audit.schedulerState(userId, now, activeContent);
      if (
        !(await auditSessionActivity(
          api,
          runtime,
          now,
          day,
          courseId,
          sessionId,
          activity,
          activityProgress,
          activityState,
          activeContent,
        ))
      )
        continue;
      const result = await processActivityWithMetrics(
        api,
        audit,
        activeContent,
        runtime,
        now,
        timeZone,
        day,
        courseId,
        sessionId,
        activity,
      );
      if (activity.kind === 'mixed_quiz') now = api.nextQuizTime(now);
      daily.lessons += result.lessons;
      daily.reviews += result.reviews;
      daily.reviewAttempts += result.reviewAttempts;
      daily.explicitReviews += result.explicitReviews;
      daily.positiveImplicitCredits += result.positiveImplicitCredits;
      daily.negativeImplicitCredits += result.negativeImplicitCredits;
    }
    if (shouldReplan) {
      const stateBeforeReplan = await audit.schedulerState(userId, now, activeContent);
      const replanLearn = await api.require<LearnPayload>({ kind: 'learn' }, now);
      const originalActivityIds = new Set(activities.map((activity) => activity.id));
      const existingActivities = await audit.sessionActivities(sessionId);
      const existingPlannedActivities = existingActivities as unknown as PlannedActivity[];
      const remainingBudget = Math.max(
        0,
        (selectedBudget ?? today.budgetMinutes) -
          existingActivities
            .filter(
              (activity) => activity.status === 'completed' || activity.status === 'in_progress',
            )
            .reduce((total, activity) => total + activity.plannedMinutes, 0),
      );
      const reviewExplanations = explainReviewSelectionForReplan(
        stateBeforeReplan,
        activeContent,
        now,
        remainingBudget,
        existingPlannedActivities,
      ).results;
      const replanned = await api.require<{ activities: SessionActivity[] }>(
        { kind: 'replanSession', sessionId: sessionId },
        now,
      );
      const newActivities = newActivitiesForReplan(
        replanned.activities as SimActivity[],
        originalActivityIds,
      ).map((activity, index) => {
        const parsed = activity as SimActivity;
        runtime.activityKeyById.set(
          parsed.id,
          `day:${day}|session:replan|activity:${index}|${parsed.kind}|${parsed.conceptId ?? ''}`,
        );
        return parsed.kind === 'paper' && paperId ? { ...parsed, paperId } : parsed;
      });
      auditSavedSessionPlan(
        runtime,
        day,
        courseId,
        'replan',
        stateBeforeReplan,
        activeContent,
        now,
        remainingBudget,
        replanLearn,
        replanned.activities as SimActivity[],
        reviewExplanations,
      );
      daily.coveredSkips += await auditCompressionPlan(
        audit,
        runtime,
        userId,
        activeContent,
        now,
        day,
        courseId,
        newActivities,
        'replan',
      );
      daily.offers.push(...newActivities.map(sessionOffer));
      for (const activity of newActivities) {
        if (await activityWasSkipped(audit, activity.id)) continue;
        const activityProgress = await readProgress(audit, userId);
        const activityState = await audit.schedulerState(userId, now, activeContent);
        if (
          !(await auditSessionActivity(
            api,
            runtime,
            now,
            day,
            courseId,
            sessionId,
            activity,
            activityProgress,
            activityState,
            activeContent,
          ))
        )
          continue;
        const result = await processActivityWithMetrics(
          api,
          audit,
          activeContent,
          runtime,
          now,
          timeZone,
          day,
          courseId,
          sessionId,
          activity,
        );
        if (activity.kind === 'mixed_quiz') now = api.nextQuizTime(now);
        daily.lessons += result.lessons;
        daily.reviews += result.reviews;
        daily.reviewAttempts += result.reviewAttempts;
        daily.explicitReviews += result.explicitReviews;
        daily.positiveImplicitCredits += result.positiveImplicitCredits;
        daily.negativeImplicitCredits += result.negativeImplicitCredits;
      }
    }
    await api.require({ kind: 'endSession', sessionId: sessionId }, now);
  }
  if (!skip && shouldFocusDueReview) {
    const refreshedLearn = await api.require<LearnPayload>({ kind: 'learn' }, now);
    const choices = refreshedLearn.choices;
    if (choices.length > 0) {
      const choiceIndex = Math.floor(
        decisionRandom(profile, day, 'daily-session', 'due-review-choice', 1) * choices.length,
      );
      const choice = choices[choiceIndex];
      if (choice) {
        const stateBeforeFocus = await audit.schedulerState(userId, now, activeContent);
        stateBeforeFocus.inProgressConceptId = choice.conceptId;
        const focusedSession = object(
          await api.require(
            {
              kind: 'createSession',
              body: {
                kind: today.sessionKind,
                ...budgetRequest,
                focusConceptId: choice.conceptId,
              },
            },
            now,
          ),
        );
        const focusedSessionId = text(focusedSession.id);
        if (!focusedSessionId) {
          throw new Error(`Due-review focused session for ${choice.conceptId} returned no id`);
        }
        const focusedActivities = list(focusedSession.activities).map((activity, index) => {
          const parsed = object(activity) as unknown as SimActivity;
          runtime.activityKeyById.set(
            parsed.id,
            `day:${day}|session:due-focus:${choice.conceptId}|activity:${index}|${parsed.kind}|${parsed.conceptId ?? ''}`,
          );
          return parsed;
        });
        auditSavedSessionPlan(
          runtime,
          day,
          courseId,
          'due-review focus plan',
          stateBeforeFocus,
          activeContent,
          now,
          selectedBudget ?? today.budgetMinutes,
          refreshedLearn,
          focusedActivities,
          undefined,
          choice.conceptId,
        );
        daily.coveredSkips += await auditCompressionPlan(
          audit,
          runtime,
          userId,
          activeContent,
          now,
          day,
          courseId,
          focusedActivities,
        );
        daily.offers.push(...focusedActivities.map(sessionOffer));
        for (const activity of focusedActivities) {
          if (await activityWasSkipped(audit, activity.id)) continue;
          const activityProgress = await readProgress(audit, userId);
          const activityState = await audit.schedulerState(userId, now, activeContent);
          if (
            !(await auditSessionActivity(
              api,
              runtime,
              now,
              day,
              courseId,
              focusedSessionId,
              activity,
              activityProgress,
              activityState,
              activeContent,
            ))
          )
            continue;
          const result = await processActivityWithMetrics(
            api,
            audit,
            activeContent,
            runtime,
            now,
            timeZone,
            day,
            courseId,
            focusedSessionId,
            activity,
          );
          if (activity.kind === 'mixed_quiz') now = api.nextQuizTime(now);
          daily.lessons += result.lessons;
          daily.reviews += result.reviews;
          daily.reviewAttempts += result.reviewAttempts;
          daily.explicitReviews += result.explicitReviews;
          daily.positiveImplicitCredits += result.positiveImplicitCredits;
          daily.negativeImplicitCredits += result.negativeImplicitCredits;
        }
        await api.require({ kind: 'endSession', sessionId: focusedSessionId }, now);
        ranDueFocus = true;
      }
    }
  }
  if (!skip && !ranDueFocus && daily.lessons + daily.reviews === 0) {
    const refreshedLearn = await api.require<LearnPayload>({ kind: 'learn' }, now);
    const choice = refreshedLearn.choices[0];
    if (choice) {
      const stateBeforeFocus = await audit.schedulerState(userId, now, activeContent);
      stateBeforeFocus.inProgressConceptId = choice.conceptId;
      const focusedSession = object(
        await api.require(
          {
            kind: 'createSession',
            body: {
              kind: today.sessionKind,
              ...budgetRequest,
              focusConceptId: choice.conceptId,
            },
          },
          now,
        ),
      );
      const focusedSessionId = text(focusedSession.id);
      if (!focusedSessionId) {
        throw new Error(`Focused session for ${choice.conceptId} returned no id`);
      }
      const focusedActivities = list(focusedSession.activities).map((activity, index) => {
        const parsed = object(activity) as unknown as SimActivity;
        runtime.activityKeyById.set(
          parsed.id,
          `day:${day}|session:focus:${choice.conceptId}|activity:${index}|${parsed.kind}|${parsed.conceptId ?? ''}`,
        );
        return parsed;
      });
      auditSavedSessionPlan(
        runtime,
        day,
        courseId,
        'empty-day focus plan',
        stateBeforeFocus,
        activeContent,
        now,
        selectedBudget ?? today.budgetMinutes,
        refreshedLearn,
        focusedActivities,
        undefined,
        choice.conceptId,
      );
      daily.coveredSkips += await auditCompressionPlan(
        audit,
        runtime,
        userId,
        activeContent,
        now,
        day,
        courseId,
        focusedActivities,
      );
      daily.offers.push(...focusedActivities.map(sessionOffer));
      for (const activity of focusedActivities) {
        if (await activityWasSkipped(audit, activity.id)) continue;
        const activityProgress = await readProgress(audit, userId);
        const activityState = await audit.schedulerState(userId, now, activeContent);
        if (
          !(await auditSessionActivity(
            api,
            runtime,
            now,
            day,
            courseId,
            focusedSessionId,
            activity,
            activityProgress,
            activityState,
            activeContent,
          ))
        )
          continue;
        const result = await processActivityWithMetrics(
          api,
          audit,
          activeContent,
          runtime,
          now,
          timeZone,
          day,
          courseId,
          focusedSessionId,
          activity,
        );
        if (activity.kind === 'mixed_quiz') now = api.nextQuizTime(now);
        daily.lessons += result.lessons;
        daily.reviews += result.reviews;
        daily.reviewAttempts += result.reviewAttempts;
        daily.explicitReviews += result.explicitReviews;
        daily.positiveImplicitCredits += result.positiveImplicitCredits;
        daily.negativeImplicitCredits += result.negativeImplicitCredits;
      }
      await api.require({ kind: 'endSession', sessionId: focusedSessionId }, now);
    }
  }
  return now;
}
