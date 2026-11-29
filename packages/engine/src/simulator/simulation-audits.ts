import type { LearnPayload } from '../api/course.js';
import type { SessionPayload, TodayPayload } from '../api/sessions.js';
import type { ContentIndex } from '../course/types.js';
import { topicIsComplete } from '../graph/course-status.js';
import { masteryKey } from '../graph/prerequisites.js';
import type { SchedulerState } from '../planner/scheduler.js';
import type { SimulatorAudit } from './audit.js';
import type { SimulatorDriver } from './driver.js';
import { schedulerCardEvidence } from './evidence.js';
import { addViolation } from './invariants/audit-support.js';
import {
  checkLessonReadiness,
  checkProjectReadiness,
  hardAncestorClosure,
  isDone,
  offerProject,
} from './invariants/course-page.js';
import { p6HasFeasibleOverdueReview } from './invariants/review-plan.js';
import type { LearnerProgress, ProfileRuntime, SimActivity } from './runtime-types.js';
import { localDate } from './time.js';
import { object, text } from './value.js';

export function setP5EvidenceContext(runtime: ProfileRuntime, day: number) {
  const firstDay = Math.max(1, day - 6);
  runtime.violationEvidenceContext = {
    ...runtime.violationEvidenceContext,
    planHistory: runtime.report.dailyStats
      .filter((daily) => daily.day >= firstDay && daily.day <= day)
      .map((daily) => ({
        day: daily.day,
        courseId: daily.courseId,
        plans: daily.plans,
        lessonRunStatuses: daily.lessonRunStatuses,
      })),
  };
}

async function choiceIsStartable(
  api: SimulatorDriver,
  now: Date,
  sessionKind: TodayPayload['sessionKind'],
  conceptId: string,
): Promise<boolean> {
  const result = await api.call(
    {
      kind: 'createSession',
      body: {
        kind: sessionKind,
        focusConceptId: conceptId,
      },
    },
    now,
  );
  if (!result.ok) {
    if (result.status === 409) return false;
    throw new Error(
      `Focused session for ${conceptId} failed (${result.status}): ${JSON.stringify(result.data)}`,
    );
  }
  const sessionId = text(object(result.data).id);
  if (!sessionId) throw new Error(`Focused session for ${conceptId} returned no id`);
  await api.require({ kind: 'endSession', sessionId: sessionId }, now);
  return true;
}

export async function auditHome(
  api: SimulatorDriver,
  now: Date,
  runtime: ProfileRuntime,
  day: number,
  courseId: string | undefined,
  today: TodayPayload,
  learn: LearnPayload,
  progress: LearnerProgress,
  content: ContentIndex,
) {
  runtime.activeBehaviors.B3PartialExplain = false;
  runtime.violationEvidenceContext = {
    ...runtime.violationEvidenceContext,
    mastery: [...progress.masteryByKey].map(([key, record]) => {
      const separator = key.lastIndexOf(':');
      return {
        conceptId: key.slice(0, separator),
        dimension: key.slice(separator + 1),
        state: record.state,
        inferred: record.inferred,
      };
    }),
  };
  const planActivities = today.plan.activities as unknown as Array<{
    kind: string;
    conceptId?: string | null;
    projectId?: string;
  }>;
  const plannedLessons = planActivities
    .filter((activity) => activity.kind === 'learn' && activity.conceptId)
    .map((activity) => activity.conceptId as string);
  const taskLessons = learn.tasks
    .filter((task) => task.conceptId && ['Lesson', 'Practice', 'Quiz'].includes(task.label))
    .map((task) => task.conceptId as string);
  for (const conceptId of new Set([...plannedLessons, ...taskLessons])) {
    const run = progress.lessonRuns.find((candidate) => candidate.conceptId === conceptId);
    const hasOpenFlag = progress.remediationFlags.some((flag) => flag.conceptId === conceptId);
    const retryTooSoon = Boolean(run?.retryAfter && run.retryAfter > now);
    if (run?.status === 'needs_retry' && (retryTooSoon || hasOpenFlag)) {
      addViolation(runtime, day, 'P8', conceptId, [], {
        ...(courseId ? { courseId } : {}),
        conceptId,
        details: retryTooSoon
          ? 'needs_retry lesson offered before retry_after'
          : 'needs_retry lesson offered with open remediation flags',
      });
    }
  }
  for (const choice of learn.choices) {
    const missing = hardAncestorClosure([choice.conceptId], content, false).filter(
      (ancestorId) => !isDone(ancestorId, progress, content),
    );
    if (missing.length === 0) continue;
    const cacheKey = `${now.toISOString()}|${today.sessionKind}|${choice.conceptId}|${missing.join(',')}`;
    let startable = runtime.choiceStartability.get(cacheKey);
    if (startable === undefined) {
      startable = await choiceIsStartable(api, now, today.sessionKind, choice.conceptId);
      runtime.choiceStartability.set(cacheKey, startable);
    }
    if (!startable) continue;
    runtime.violationEvidenceContext = {
      ...runtime.violationEvidenceContext,
      behaviors: {
        ...runtime.violationEvidenceContext.behaviors,
        B2FocusConceptId: choice.conceptId,
      },
    };
    addViolation(runtime, day, 'P1', choice.conceptId, missing, {
      ...(courseId ? { courseId } : {}),
      conceptId: choice.conceptId,
      startable,
      details: 'listed as a Home lesson choice',
    });
  }
  for (const activity of planActivities) {
    if (activity.projectId) {
      if (courseId) offerProject(runtime, day, courseId, activity.projectId);
    }
  }
  for (const task of learn.tasks) {
    if (task.label === 'Project' && content.projectsById.has(task.id)) {
      if (courseId) offerProject(runtime, day, courseId, task.id);
    }
  }
  const nextProject = object(object(learn.upNext).project);
  const projectId = text(nextProject.projectId) ?? text(nextProject.id);
  if (projectId) {
    if (courseId) offerProject(runtime, day, courseId, projectId);
  }
}

export async function auditSessionActivity(
  api: SimulatorDriver,
  runtime: ProfileRuntime,
  now: Date,
  day: number,
  courseId: string,
  sessionId: string,
  activity: SimActivity,
  progress: LearnerProgress,
  state: SchedulerState,
  content: ContentIndex,
) {
  if (activity.kind === 'multistep') {
    const multistep = activity.multistepId
      ? content.multistepsById.get(activity.multistepId)
      : undefined;
    const incompleteConceptIds =
      multistep?.parts.flatMap(({ concept }) => {
        const topic = content.conceptsById.get(concept);
        const run = progress.lessonRuns.find((item) => item.conceptId === concept);
        const states =
          topic?.dimensions.map(
            (dimension) =>
              progress.masteryByKey.get(masteryKey(concept, dimension))?.state ?? 'not_assessed',
          ) ?? [];
        return progress.placedOut.has(concept) || topicIsComplete(run?.status, states)
          ? []
          : [concept];
      }) ?? [];
    if (!multistep || incompleteConceptIds.length > 0) {
      const conceptId = incompleteConceptIds[0] ?? multistep?.parts[0]?.concept ?? '';
      addViolation(runtime, day, 'P1', multistep?.id ?? 'missing-multistep', incompleteConceptIds, {
        courseId,
        ...(conceptId ? { conceptId } : {}),
        evidenceConceptIds: multistep?.parts.map(({ concept }) => concept) ?? [],
        details: `Multistep ${multistep?.id ?? 'content'} was offered before every part concept was complete`,
      });
    }
  }
  if (activity.kind === 'lab') {
    const session = await api.require<SessionPayload>(
      { kind: 'session', sessionId: sessionId },
      now,
    );
    if (!session.activities.some(({ id }) => id === activity.id)) return false;
  }
  runtime.activeBehaviors.B3PartialExplain = false;
  runtime.violationEvidenceContext = {
    ...runtime.violationEvidenceContext,
    beforeCards: schedulerCardEvidence(state, now),
    afterCards: [],
    activityLogs: [],
    mastery: [...progress.masteryByKey].map(([key, record]) => {
      const separator = key.lastIndexOf(':');
      return {
        conceptId: key.slice(0, separator),
        dimension: key.slice(separator + 1),
        state: record.state,
        inferred: record.inferred,
      };
    }),
    lessonRuns: progress.lessonRuns.map((run) => ({
      conceptId: run.conceptId,
      status: run.status,
      ...(run.retryAfter ? { retryAfter: run.retryAfter.toISOString() } : {}),
    })),
  };
  if (activity.kind === 'learn' && activity.conceptId) {
    checkLessonReadiness(runtime, day, courseId, [activity.conceptId], progress, content);
  }
  if (activity.projectId) {
    checkProjectReadiness(runtime, day, activity.projectId, courseId, progress, content);
  }
  return true;
}

export async function reviewCardAudit(
  runtime: ProfileRuntime,
  audit: SimulatorAudit,
  userId: string,
  now: Date,
  day: number,
  timeZone: string,
  reportedCards: Set<string>,
) {
  const cards = await audit.reviewCards(userId);
  const today = localDate(now, timeZone);
  for (const card of cards) {
    const dueDate = localDate(card.dueAt, timeZone);
    const overdueDays =
      (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${dueDate}T00:00:00Z`)) / 86_400_000;
    const explanation = runtime.violationEvidenceContext.schedulerExplanations.find(
      (item) => item.conceptId === card.conceptId,
    );
    if (
      overdueDays > 7 &&
      explanation?.result.startsWith('rejected:') &&
      typeof explanation.candidateMinutes === 'number' &&
      p6HasFeasibleOverdueReview(
        overdueDays,
        explanation.candidateMinutes,
        Math.max(0, explanation.budget - explanation.usedMinutes),
        Math.max(0, explanation.reviewCap - explanation.reviewMinutes),
      ) &&
      !reportedCards.has(card.id)
    ) {
      reportedCards.add(card.id);
      addViolation(runtime, day, 'P6', card.conceptId, [], {
        conceptId: card.conceptId,
        details: `review card ${card.conceptId}/${card.dimension} is ${overdueDays} days overdue and its ${explanation.candidateMinutes}-minute review fits remaining capacity`,
      });
    }
  }
}
