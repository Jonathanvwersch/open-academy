import type { ContentIndex } from '../course/types.js';
import { masteryKey, projectReady } from '../graph/prerequisites.js';
import { staticReason } from './candidate-support.js';
import { SCHEDULER_CONFIG } from './config.js';
import { fallbackCourseContext } from './course-context.js';
import { mixReviewActivities } from './review-compression.js';
import type {
  Candidate,
  PlannedActivity,
  ReviewSelectionTrace,
  SchedulerState,
  SessionPlan,
} from './types.js';
import type { WeekdayPacking } from './weekday-packing.js';

export function finishWeekdayPlan(
  state: SchedulerState,
  content: ContentIndex,
  focusConceptId: string | undefined,
  quiz: PlannedActivity | undefined,
  {
    resumedLessonConcepts,
    retryEligibleLessonConcepts,
    overdueRetryLessonConcepts,
    priorityRemediation,
  }: {
    resumedLessonConcepts: ReadonlySet<string>;
    retryEligibleLessonConcepts: ReadonlySet<string>;
    overdueRetryLessonConcepts: ReadonlySet<string>;
    priorityRemediation: ReadonlySet<Candidate>;
  },
  { selected, budget, minutes, reservedSlots, metrics }: WeekdayPacking,
  reviewSelectionTrace?: ReviewSelectionTrace,
): SessionPlan {
  selected.sort((left, right) => {
    const priority = (candidate: Candidate) => {
      const conceptId = candidate.activity.conceptId ?? '';
      if (
        focusConceptId &&
        conceptId === focusConceptId &&
        (candidate.activity.kind === 'learn' || candidate.activity.kind === 'practice')
      ) {
        return -1;
      }
      if (candidate.activity.kind === 'learn' && resumedLessonConcepts.has(conceptId)) return 0;
      if (priorityRemediation.has(candidate)) return 1;
      if (candidate.activity.kind === 'learn' && overdueRetryLessonConcepts.has(conceptId))
        return 2;
      if (candidate.activity.kind === 'review') return 3;
      if (candidate.activity.kind === 'learn' && retryEligibleLessonConcepts.has(conceptId)) {
        return 5;
      }
      return candidate.activity.kind === 'learn' ? 4 : 6;
    };
    return priority(left) - priority(right);
  });
  const mixedReviewCandidates = mixReviewActivities(selected, content);
  const optionalActivities = optionalProjectAndPaperActivities(
    state,
    content,
    Math.max(0, budget - minutes.usedMinutes),
    reservedSlots + mixedReviewCandidates.length,
    selected.find((candidate) => candidate.activity.kind === 'learn')?.courseId,
  );
  const activities = [
    ...mixedReviewCandidates.map((candidate) => candidate.activity),
    ...optionalActivities,
  ];
  if (reviewSelectionTrace) {
    reviewSelectionTrace.finalMetrics = {
      ...metrics(),
      plannedActivityCount: reservedSlots + activities.length,
    };
  }
  const plan = quiz ? [quiz, ...activities] : activities;
  return { activities: plan, reasons: plan.map((activity) => activity.reason) };
}

function optionalProjectAndPaperActivities(
  state: SchedulerState,
  content: ContentIndex,
  budget: number,
  activityCount: number,
  courseId?: string,
): PlannedActivity[] {
  if (
    budget <= 0 ||
    activityCount >= SCHEDULER_CONFIG.weekday.maxActivities ||
    state.studyCourseIds.length === 0
  )
    return [];
  const courseContext = fallbackCourseContext(state, content, courseId);
  if (!courseContext) return [];
  const currentUnit = courseContext.course.units[courseContext.currentUnit - 1];
  const hasUnreadPaper = (currentUnit?.papers ?? []).some(
    (paperId) => !state.completedPaperIds.includes(paperId),
  );
  const paperMinutes = hasUnreadPaper ? Math.min(90, budget) : 0;
  const activities: PlannedActivity[] = [];
  let remainingMinutes = budget;
  if (paperMinutes >= 30) {
    activities.push({
      kind: 'paper',
      exerciseIds: [],
      plannedMinutes: paperMinutes,
      reason: staticReason(`Optional paper for ${courseContext.unitTitle}.`),
    });
    remainingMinutes -= paperMinutes;
  }
  const masteryByKey = new Map(
    state.mastery.map((record) => [masteryKey(record.conceptId, record.dimension), record]),
  );
  const lessonRuns = state.lessonRuns ?? [];
  const availableProjects = content.projects.filter((project) =>
    projectReady(project, masteryByKey, lessonRuns, content),
  );
  const courseProjectIds = courseContext.course.units
    .slice(0, courseContext.currentUnit)
    .flatMap((unit) => (unit.project ? [unit.project] : []));
  const activeProjectIds = new Set(courseProjectIds);
  const preferredProjectId =
    state.currentProjectId && activeProjectIds.has(state.currentProjectId)
      ? state.currentProjectId
      : currentUnit?.project;
  const currentProject =
    availableProjects.find((project) => project.id === preferredProjectId)?.id ??
    [...courseProjectIds]
      .reverse()
      .find(
        (projectId) =>
          availableProjects.some((project) => project.id === projectId) &&
          !state.projectProgress.some(
            (item) => item.projectId === projectId && item.status === 'completed',
          ),
      );
  const projectDone =
    currentProject &&
    state.projectProgress.some(
      (item) => item.projectId === currentProject && item.status === 'completed',
    );
  if (
    currentProject &&
    !projectDone &&
    remainingMinutes > 0 &&
    activityCount + activities.length < SCHEDULER_CONFIG.weekday.maxActivities
  ) {
    activities.push({
      kind: 'lab',
      projectId: currentProject,
      exerciseIds: [],
      plannedMinutes: remainingMinutes,
      reason: staticReason(`Lab activity references project ${currentProject}.`),
    });
  }
  return activities;
}
