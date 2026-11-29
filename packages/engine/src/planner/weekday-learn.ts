import type { ContentIndex } from '../course/types.js';
import { compareOutlinePosition } from '../graph/prerequisites.js';
import { localDateKey } from '../progress/xp.js';
import { SCHEDULER_CONFIG } from './config.js';
import {
  groupSchedulerCoursesBySubject,
  lessonRetryEligible,
  lessonRetryOverdue,
  recentLearnMinutesForSubjects,
  type SchedulerCourseContext,
  schedulerCourseContexts,
} from './course-context.js';
import type { Candidate, SchedulerState } from './types.js';
import type { WeekdayCoverage } from './weekday-coverage.js';
import { learnLookAheadScore } from './weekday-coverage.js';
import type { WeekdayPacking } from './weekday-packing.js';
import { byUrgency, type ReviewCandidateDetails } from './weekday-reviews.js';

export function selectInitialLessons(
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
  candidates: Candidate[],
  focusCandidate: Candidate | undefined,
  localToday: string,
  {
    selected,
    minutes,
    budget,
    selectedConcepts,
    selectedLearnConcepts,
    add,
    canAdd,
    recordReviewResult,
  }: WeekdayPacking,
) {
  let newConceptCount = 0;
  const timezone = state.timezone ?? 'UTC';
  const learnLookAheadScores = new Map<string, number>();
  const lookAheadScore = (conceptId: string) => {
    let score = learnLookAheadScores.get(conceptId);
    if (score === undefined) {
      score = learnLookAheadScore(conceptId, state, content, now);
      learnLookAheadScores.set(conceptId, score);
    }
    return score;
  };
  const lessonConceptsStartedToday = new Set(
    (state.lessonRuns ?? []).flatMap((run) => {
      if (!run.startedAt) return [];
      const startedAt = typeof run.startedAt === 'string' ? new Date(run.startedAt) : run.startedAt;
      return localDateKey(startedAt, timezone) === localToday ? [run.conceptId] : [];
    }),
  );
  const interferesWithLearn = (candidate: Candidate) => {
    const conceptId = candidate.activity.conceptId;
    if (candidate.activity.kind !== 'learn' || !conceptId) return false;
    for (const confusableId of content.confusablesById.get(conceptId) ?? []) {
      if (selectedLearnConcepts.has(confusableId) || lessonConceptsStartedToday.has(confusableId)) {
        return true;
      }
    }
    return false;
  };
  const canSelectLearn = (candidate: Candidate, learnBudget: number) =>
    canAdd(candidate) &&
    minutes.usedMinutes + candidate.adjustedMinutes <= learnBudget &&
    !interferesWithLearn(candidate);
  const resumedLessonConcepts = new Set(
    (state.lessonRuns ?? [])
      .filter((run) => run.status === 'in_progress' || run.status === 'quiz')
      .map((run) => run.conceptId),
  );
  const retryEligibleLessonConcepts = new Set(
    (state.lessonRuns ?? [])
      .filter((run) => lessonRetryEligible(state, run.conceptId, now))
      .map((run) => run.conceptId),
  );
  const overdueRetryLessonConcepts = new Set(
    [...retryEligibleLessonConcepts].filter((conceptId) =>
      lessonRetryOverdue(state, conceptId, now),
    ),
  );
  const haltedLessonConcepts = new Set(
    state.lessonRuns
      ?.filter(({ status }) => status === 'needs_retry')
      .map(({ conceptId }) => conceptId),
  );
  const haltedPrereqIds = new Set(
    state.remediationFlags.flatMap(({ conceptId, targetPrereqId, status }) =>
      status !== 'resolved' && targetPrereqId && haltedLessonConcepts.has(conceptId)
        ? [targetPrereqId]
        : [],
    ),
  );
  const priorityRemediation = new Set<Candidate>();
  let checkedPriorityRemediation = false;
  const unfinishedLessonConcepts = new Set([
    ...resumedLessonConcepts,
    ...retryEligibleLessonConcepts,
  ]);
  if (focusCandidate) {
    selected.push(focusCandidate);
    minutes.usedMinutes += focusCandidate.adjustedMinutes;
    if (focusCandidate.activity.conceptId) {
      selectedConcepts.add(focusCandidate.activity.conceptId);
      if (focusCandidate.activity.kind === 'learn') {
        selectedLearnConcepts.add(focusCandidate.activity.conceptId);
      }
    }
    if (focusCandidate.newConcept) newConceptCount += 1;
  }
  const courseContexts = schedulerCourseContexts(state, content);
  const courseOrder = new Map(courseContexts.map((course, index) => [course.course.id, index]));
  const compareLearnCandidates = (left: Candidate, right: Candidate) => {
    const leftInProgress = left.activity.conceptId === state.inProgressConceptId;
    const rightInProgress = right.activity.conceptId === state.inProgressConceptId;
    if (leftInProgress !== rightInProgress) return leftInProgress ? -1 : 1;
    const leftResumed = resumedLessonConcepts.has(left.activity.conceptId ?? '');
    const rightResumed = resumedLessonConcepts.has(right.activity.conceptId ?? '');
    if (leftResumed !== rightResumed) return leftResumed ? -1 : 1;
    const outlineOrder = compareOutlinePosition(
      left.activity.conceptId ?? '',
      right.activity.conceptId ?? '',
      content,
      left.courseId ?? state.activeCourseId,
    );
    const existingOrder =
      (courseOrder.get(left.courseId ?? '') ?? Infinity) -
        (courseOrder.get(right.courseId ?? '') ?? Infinity) ||
      outlineOrder ||
      right.score - left.score;
    if (existingOrder !== 0) return existingOrder;
    const leftConceptId = left.activity.conceptId ?? '';
    const rightConceptId = right.activity.conceptId ?? '';
    const leftFresh =
      left.newConcept &&
      !resumedLessonConcepts.has(leftConceptId) &&
      !retryEligibleLessonConcepts.has(leftConceptId);
    const rightFresh =
      right.newConcept &&
      !resumedLessonConcepts.has(rightConceptId) &&
      !retryEligibleLessonConcepts.has(rightConceptId);
    if (leftFresh && rightFresh) {
      return lookAheadScore(rightConceptId) - lookAheadScore(leftConceptId);
    }
    return 0;
  };
  for (const candidate of candidates
    .filter(
      (entry) =>
        entry.activity.kind === 'learn' &&
        entry.activity.conceptId &&
        (resumedLessonConcepts.has(entry.activity.conceptId) ||
          overdueRetryLessonConcepts.has(entry.activity.conceptId)),
    )
    .sort(compareLearnCandidates)) {
    if (newConceptCount >= SCHEDULER_CONFIG.weekday.maxNewConcepts) break;
    const conceptId = candidate.activity.conceptId;
    if (conceptId && overdueRetryLessonConcepts.has(conceptId) && !checkedPriorityRemediation) {
      checkedPriorityRemediation = true;
      for (const review of candidates
        .filter(
          ({ remediation, activity }) =>
            remediation && activity.conceptId && haltedPrereqIds.has(activity.conceptId),
        )
        .sort((left, right) => right.score - left.score)) {
        if (!add(review)) continue;
        priorityRemediation.add(review);
        minutes.reviewMinutes += review.adjustedMinutes;
        if (review.activity.conceptId)
          recordReviewResult(review.activity.conceptId, 'selected:overdue', review);
      }
    }
    const added =
      conceptId && overdueRetryLessonConcepts.has(conceptId)
        ? canSelectLearn(candidate, budget) && add(candidate)
        : add(candidate);
    if (added) newConceptCount += 1;
  }

  return {
    newConceptCount,
    courseContexts,
    compareLearnCandidates,
    canSelectLearn,
    interferesWithLearn,
    unfinishedLessonConcepts,
    resumedLessonConcepts,
    retryEligibleLessonConcepts,
    overdueRetryLessonConcepts,
    priorityRemediation,
  };
}

export type WeekdayLessonSelection = ReturnType<typeof selectInitialLessons>;

export function selectNewTopics(
  state: SchedulerState,
  content: ContentIndex,
  candidates: Candidate[],
  focusConceptId: string | undefined,
  reviewCandidateDetails: ReviewCandidateDetails,
  lessons: WeekdayLessonSelection,
  { selected, minutes, budget, reviewCap, add, canAdd }: WeekdayPacking,
  {
    dueConceptIds,
    learnTaskCanCoverDueReviews,
    coveredByTaskConcept,
    reviewCoverageForConcept,
  }: WeekdayCoverage,
) {
  const {
    courseContexts,
    compareLearnCandidates,
    canSelectLearn,
    interferesWithLearn,
    unfinishedLessonConcepts,
    retryEligibleLessonConcepts,
    overdueRetryLessonConcepts,
    priorityRemediation,
  } = lessons;
  let { newConceptCount } = lessons;
  const learnCandidates = candidates
    .filter((candidate) => candidate.activity.kind === 'learn')
    .filter((candidate) => candidate.activity.conceptId !== focusConceptId)
    .filter((candidate) => !unfinishedLessonConcepts.has(candidate.activity.conceptId ?? ''));
  const selectedLearnCoversDueConcept = (dueConceptId: string) =>
    selected.some(
      (candidate) =>
        candidate.activity.kind === 'learn' &&
        candidate.activity.conceptId &&
        learnTaskCanCoverDueReviews(candidate.activity.conceptId) &&
        coveredByTaskConcept(candidate.activity.conceptId).has(dueConceptId),
    );
  let reservedReviewMinutes = minutes.reviewMinutes;
  let reservedMinutes = 0;
  let fallbackReservation: Candidate | undefined;
  let fallbackReservationMinutes = 0;
  for (const detail of [...reviewCandidateDetails].sort(
    (left, right) =>
      right.candidate.activity.reason.terms.review - left.candidate.activity.reason.terms.review ||
      right.candidate.score - left.candidate.score ||
      left.index - right.index,
  )) {
    const candidate = detail.candidate;
    if (priorityRemediation.has(candidate)) continue;
    if (!candidate.remediation && !dueConceptIds.has(candidate.activity.conceptId ?? '')) {
      continue;
    }
    if (
      candidate.activity.conceptId &&
      selectedLearnCoversDueConcept(candidate.activity.conceptId)
    ) {
      continue;
    }
    const fitsReviewCap =
      candidate.remediation ||
      detail.overdue ||
      reservedReviewMinutes + candidate.adjustedMinutes <= reviewCap;
    if (
      fitsReviewCap &&
      minutes.usedMinutes + reservedMinutes + candidate.adjustedMinutes <= budget
    ) {
      reservedReviewMinutes += candidate.adjustedMinutes;
      reservedMinutes += candidate.adjustedMinutes;
    }
  }
  if (reservedReviewMinutes === 0) {
    fallbackReservation = [...reviewCandidateDetails]
      .filter(
        ({ candidate }) =>
          !candidate.remediation &&
          candidate.activity.conceptId &&
          dueConceptIds.has(candidate.activity.conceptId) &&
          !selectedLearnCoversDueConcept(candidate.activity.conceptId),
      )
      .sort(byUrgency)
      .find(
        ({ candidate }) =>
          minutes.usedMinutes + reservedMinutes + candidate.adjustedMinutes <= budget,
      )?.candidate;
    if (fallbackReservation) {
      fallbackReservationMinutes = fallbackReservation.adjustedMinutes;
      reservedReviewMinutes += fallbackReservationMinutes;
      reservedMinutes += fallbackReservationMinutes;
    }
  }
  let learnBudget = Math.max(0, budget - reservedMinutes);
  const canSelectWithFallbackReservation = (candidate: Candidate) => {
    const conceptId = candidate.activity.conceptId;
    const fallbackConceptId = fallbackReservation?.activity.conceptId;
    if (
      candidate.activity.kind !== 'learn' ||
      !conceptId ||
      !fallbackConceptId ||
      fallbackReservationMinutes <= 0
    ) {
      return false;
    }
    const fallbackCoverage = reviewCoverageForConcept(fallbackConceptId);
    const lessonCoverage = coveredByTaskConcept(conceptId);
    return (
      learnTaskCanCoverDueReviews(conceptId) &&
      [...fallbackCoverage].every((dueConceptId) => lessonCoverage.has(dueConceptId)) &&
      minutes.usedMinutes + candidate.adjustedMinutes <= learnBudget + fallbackReservationMinutes &&
      canAdd(candidate) &&
      !interferesWithLearn(candidate)
    );
  };
  const canSelectFreshLearn = (candidate: Candidate) =>
    !dueConceptIds.has(candidate.activity.conceptId ?? '') &&
    (canSelectLearn(candidate, learnBudget) || canSelectWithFallbackReservation(candidate));
  const releaseFallbackReservation = () => {
    reservedMinutes -= fallbackReservationMinutes;
    learnBudget += fallbackReservationMinutes;
    reservedReviewMinutes = 0;
    fallbackReservation = undefined;
    fallbackReservationMinutes = 0;
  };
  const candidatesByCourse = new Map<string, Candidate[]>();
  for (const candidate of learnCandidates) {
    if (!candidate.courseId) continue;
    const group = candidatesByCourse.get(candidate.courseId) ?? [];
    group.push(candidate);
    candidatesByCourse.set(candidate.courseId, group);
  }
  for (const group of candidatesByCourse.values()) group.sort(compareLearnCandidates);
  const isSupplementalCandidate = (candidate: Candidate) =>
    content.conceptsById.get(candidate.activity.conceptId ?? '')?.supplemental === true;
  const eligibleCandidatesForCourse = (course: SchedulerCourseContext, supplemental: boolean) =>
    (candidatesByCourse.get(course.course.id) ?? []).filter(
      (candidate) =>
        isSupplementalCandidate(candidate) === supplemental && canSelectFreshLearn(candidate),
    );
  const coursesBySubject = groupSchedulerCoursesBySubject(courseContexts, content);
  const subjectOrder = new Map(
    (content.curriculum?.subjects ?? []).map((subject, position) => [subject.id, position]),
  );
  const selectedLearnMinutesBySubject = new Map<string, number>();
  const subjectRecentMinutes = recentLearnMinutesForSubjects(state, coursesBySubject);
  for (const supplemental of [false, true]) {
    while (newConceptCount < SCHEDULER_CONFIG.weekday.maxNewConcepts) {
      const frontCourseBySubject = new Map<string, SchedulerCourseContext>();
      for (const [subjectId, courses] of coursesBySubject) {
        const frontCourse = courses.find(
          (course) => eligibleCandidatesForCourse(course, supplemental).length > 0,
        );
        if (frontCourse) frontCourseBySubject.set(subjectId, frontCourse);
      }
      const nextSubject = [...frontCourseBySubject.keys()]
        .filter((subjectId) => {
          const course = frontCourseBySubject.get(subjectId);
          return course && eligibleCandidatesForCourse(course, supplemental).length > 0;
        })
        .sort(
          (left, right) =>
            (subjectRecentMinutes.get(left) ?? 0) +
              (selectedLearnMinutesBySubject.get(left) ?? 0) -
              ((subjectRecentMinutes.get(right) ?? 0) +
                (selectedLearnMinutesBySubject.get(right) ?? 0)) ||
            (subjectOrder.get(left) ?? Infinity) - (subjectOrder.get(right) ?? Infinity),
        )[0];
      if (!nextSubject) break;
      const nextCourse = frontCourseBySubject.get(nextSubject);
      if (!nextCourse) break;
      const nextCandidates = candidatesByCourse.get(nextCourse.course.id) ?? [];
      const eligibleCandidates = eligibleCandidatesForCourse(nextCourse, supplemental);
      const selectedUnits = new Set(
        selected.flatMap((selectedCandidate) => {
          const conceptId = selectedCandidate.activity.conceptId;
          if (
            selectedCandidate.activity.kind !== 'learn' ||
            selectedCandidate.courseId !== nextCourse.course.id ||
            !conceptId
          ) {
            return [];
          }
          const unit = nextCourse.unitPositions.get(conceptId);
          return unit === undefined ? [] : [unit];
        }),
      );
      const candidate =
        eligibleCandidates.find((entry) => {
          const conceptId = entry.activity.conceptId;
          const unit = conceptId ? nextCourse.unitPositions.get(conceptId) : undefined;
          return unit !== undefined && !selectedUnits.has(unit);
        }) ?? eligibleCandidates[0];
      if (!candidate) break;
      if (!canSelectLearn(candidate, learnBudget)) {
        if (!canSelectWithFallbackReservation(candidate)) break;
        releaseFallbackReservation();
      }
      if (!canSelectLearn(candidate, learnBudget) || !add(candidate)) break;
      newConceptCount += 1;
      selectedLearnMinutesBySubject.set(
        nextSubject,
        (selectedLearnMinutesBySubject.get(nextSubject) ?? 0) + candidate.activity.plannedMinutes,
      );
      nextCandidates.splice(nextCandidates.indexOf(candidate), 1);
    }
  }

  for (const candidate of candidates
    .filter(
      (entry) =>
        entry.activity.kind === 'learn' &&
        entry.activity.conceptId &&
        retryEligibleLessonConcepts.has(entry.activity.conceptId) &&
        !overdueRetryLessonConcepts.has(entry.activity.conceptId),
    )
    .sort(compareLearnCandidates)) {
    if (newConceptCount >= SCHEDULER_CONFIG.weekday.maxNewConcepts) break;
    if (canSelectLearn(candidate, learnBudget) && add(candidate)) newConceptCount += 1;
  }
}
