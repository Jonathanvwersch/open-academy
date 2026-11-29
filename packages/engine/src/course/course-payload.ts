import type { CourseQueueStatus } from '../api/course.js';
import { orderCourseIdsBySubject } from '../course/course-order.js';
import { subjectForCourse } from '../course/index.js';
import type { ContentIndex, IndexedConcept, IndexedCourse } from '../course/types.js';
import { topicStatus } from '../graph/course-status.js';
import {
  courseFoundationIds,
  createPrerequisiteChecker,
  masteryKey,
} from '../graph/prerequisites.js';
import type { MasteryRecord } from '../memory/types.js';
import {
  currentPlacementCredit,
  type PlacementGrantSnapshot,
  withdrawnPlacementCredit,
} from '../placement/grants.js';
import type { SchedulerState } from '../planner/types.js';
import type { StoredReviewCard } from '../store/learner-store.js';
import type { LessonRun } from '../store/lesson-store.js';

export type MasteryRecords = MasteryRecord[];
export type RunRecords = LessonRun[];
export type PaperStatuses = Map<string, 'not_started' | 'reading' | 'completed'>;
export type ProjectStatuses = Map<string, 'not_started' | 'in_progress' | 'completed'>;
type EnrollmentStatus = 'not_started' | 'active' | 'paused' | 'completed';
export type ReviewCardsByConcept = ReadonlyMap<string, readonly StoredReviewCard[]>;

export function groupActiveReviewCards(cards: readonly StoredReviewCard[]): ReviewCardsByConcept {
  const byConcept = new Map<string, StoredReviewCard[]>();
  for (const card of cards) {
    if (card.suspendedAt !== null) continue;
    const conceptCards = byConcept.get(card.conceptId) ?? [];
    conceptCards.push(card);
    byConcept.set(card.conceptId, conceptCards);
  }
  return byConcept;
}

export function nextReviewAt(cards: readonly StoredReviewCard[]): string | undefined {
  const earliest = cards.reduce<Date | undefined>(
    (current, card) => (!current || card.dueAt < current ? card.dueAt : current),
    undefined,
  );
  return earliest?.toISOString();
}

export type PlacementCreditSet = ReadonlySet<string> & {
  readonly withdrawn?: ReadonlySet<string>;
};

export function placedOutConceptsFromGrants(
  grants: readonly PlacementGrantSnapshot[],
): PlacementCreditSet {
  return Object.assign(currentPlacementCredit(grants), {
    withdrawn: withdrawnPlacementCredit(grants),
  });
}

export function suggestedNextCourses(
  index: ContentIndex,
  completedCourseId: string,
  statuses: ReadonlyMap<string, EnrollmentStatus>,
) {
  const completedCourse = index.coursesById.get(completedCourseId);
  if (!completedCourse) return [];
  const completedConceptIds = new Set(completedCourse.units.flatMap((unit) => unit.concepts));
  const courseOrder = orderCourseIdsBySubject(index);
  return courseOrder
    .flatMap((courseId, order) => {
      const course = index.coursesById.get(courseId);
      if (!course || !['not_started', 'paused'].includes(statuses.get(courseId) ?? 'not_started')) {
        return [];
      }
      const topicsWithCompletedPrerequisite = new Set(
        course.units.flatMap((unit) =>
          unit.concepts.filter(
            (conceptId) =>
              !completedConceptIds.has(conceptId) &&
              index.conceptsById.get(conceptId)?.status !== 'stub' &&
              index.conceptsById
                .get(conceptId)
                ?.prereqs.some(
                  (prerequisite) =>
                    prerequisite.strength === 'hard' && completedConceptIds.has(prerequisite.id),
                ),
          ),
        ),
      ).size;
      return topicsWithCompletedPrerequisite > 0
        ? [{ id: course.id, title: course.title, order, topicsWithCompletedPrerequisite }]
        : [];
    })
    .sort(
      (left, right) =>
        right.topicsWithCompletedPrerequisite - left.topicsWithCompletedPrerequisite ||
        left.order - right.order,
    )
    .slice(0, 2)
    .map(({ id, title }) => ({
      id,
      title,
      reason: `Builds on ${completedCourse.title}`,
    }));
}

export function courseTopicState(
  index: ContentIndex,
  masteryRecords: MasteryRecords,
  runs: RunRecords,
  placedOutConcepts: PlacementCreditSet,
  remediationFlags: SchedulerState['remediationFlags'] = [],
) {
  const masteryByKey = new Map(
    masteryRecords.map((record) => [masteryKey(record.conceptId, record.dimension), record]),
  );
  const runsByConcept = new Map(runs.map((run) => [run.conceptId, run]));
  const prerequisiteChecker = createPrerequisiteChecker(masteryByKey, runs, index);
  return (concept: IndexedConcept) => {
    const dimensionStates = concept.dimensions.map(
      (dimension) => masteryByKey.get(masteryKey(concept.id, dimension))?.state ?? 'not_assessed',
    );
    const run = runsByConcept.get(concept.id);
    const runStatus = run?.status;
    const status = topicStatus({
      lessonRunStatus: runStatus,
      dimensionStates,
      chainReady: prerequisiteChecker.chainReady(concept.id),
    });
    return {
      status,
      ...(runStatus === 'needs_retry'
        ? {
            retry: {
              after: run?.retryAfter?.toISOString() ?? null,
              reviewFirst: [
                ...new Set(
                  remediationFlags
                    .filter(
                      (flag) =>
                        flag.conceptId === concept.id &&
                        (flag.status === undefined || flag.status === 'open'),
                    )
                    .map((flag) => flag.targetPrereqId ?? concept.id),
                ),
              ].map((id) => ({
                id,
                title: index.conceptsById.get(id)?.title ?? id,
              })),
            },
          }
        : {}),
      dimensionStates,
      placedOut:
        status === 'complete' && runStatus === undefined && placedOutConcepts.has(concept.id),
      ...(status !== 'complete' && placedOutConcepts.withdrawn?.has(concept.id)
        ? { movedBack: true as const }
        : {}),
      missingPrereqs: prerequisiteChecker.missingFrontier(concept.id).map((id) => ({
        id,
        strength: 'hard' as const,
        done: false,
      })),
    };
  };
}

export function courseQueueStatus(
  content: ContentIndex,
  course: IndexedCourse,
  studyCourseIds: readonly string[],
  focusSubjectId: string | null,
  topicState: ReturnType<typeof courseTopicState>,
): CourseQueueStatus | null {
  if (!studyCourseIds.includes(course.id)) return null;

  const lessonedTopics = course.units.flatMap((unit) =>
    unit.concepts.flatMap((conceptId) => {
      const concept = content.conceptsById.get(conceptId);
      return concept && concept.status !== 'stub' && content.lessonsByConcept.has(conceptId)
        ? [{ concept, state: topicState(concept) }]
        : [];
    }),
  );
  if (lessonedTopics.length === 0) return { kind: 'soon' };
  if (lessonedTopics.every(({ state }) => state.status === 'complete')) {
    return { kind: 'done' };
  }

  const subject = subjectForCourse(content, course.id);
  if (focusSubjectId && focusSubjectId !== subject.id) {
    return {
      kind: 'paused',
      subjectTitle:
        content.curriculum?.subjects?.find((candidate) => candidate.id === focusSubjectId)?.title ??
        content.curriculum?.subject?.title ??
        'Courses',
    };
  }

  const orderedSubjectCourseIds = orderCourseIdsBySubject(content, studyCourseIds).filter(
    (courseId) => subjectForCourse(content, courseId).id === subject.id,
  );
  const frontCourseId = orderedSubjectCourseIds.find((courseId) => {
    const candidateCourse = content.coursesById.get(courseId);
    if (!candidateCourse) return false;
    const candidateConceptIds = new Set([
      ...candidateCourse.units.flatMap((unit) => unit.concepts),
      ...courseFoundationIds(content, courseId),
    ]);
    return [...candidateConceptIds].some((conceptId) => {
      const concept = content.conceptsById.get(conceptId);
      if (!concept || concept.status === 'stub' || !content.lessonsByConcept.has(conceptId)) {
        return false;
      }
      const status = topicState(concept).status;
      return status !== 'locked' && status !== 'complete';
    });
  });
  if (frontCourseId === course.id) return { kind: 'studying' };

  const frontCourseOrder = frontCourseId ? orderedSubjectCourseIds.indexOf(frontCourseId) : -1;
  const courseOrder = orderedSubjectCourseIds.indexOf(course.id);
  if (frontCourseId && frontCourseOrder < courseOrder) {
    const afterCourseId = orderedSubjectCourseIds
      .slice(frontCourseOrder, courseOrder)
      .reverse()
      .find((courseId) => {
        const candidateCourse = content.coursesById.get(courseId);
        return (
          candidateCourse?.units.some((unit) =>
            unit.concepts.some((conceptId) => {
              const concept = content.conceptsById.get(conceptId);
              return (
                concept !== undefined &&
                concept.status !== 'stub' &&
                content.lessonsByConcept.has(conceptId) &&
                topicState(concept).status !== 'complete'
              );
            }),
          ) ?? false
        );
      });
    const afterCourse = afterCourseId ? content.coursesById.get(afterCourseId) : undefined;
    if (afterCourse) {
      return { kind: 'after', courseId: afterCourse.id, courseTitle: afterCourse.title };
    }
  }

  const courseConceptIds = new Set(course.units.flatMap((unit) => unit.concepts));
  const unmetPrerequisiteIds = new Set(
    lessonedTopics
      .filter(({ state }) => state.status === 'locked')
      .flatMap(({ state }) =>
        state.missingPrereqs
          .filter(
            (prerequisite) =>
              prerequisite.strength === 'hard' &&
              !prerequisite.done &&
              !courseConceptIds.has(prerequisite.id),
          )
          .map((prerequisite) => prerequisite.id),
      ),
  );
  const courseTitles = [
    ...new Set(
      [...unmetPrerequisiteIds].flatMap((conceptId) => {
        const source = foundationSourceCourse(content, conceptId);
        return source ? [source.title] : [];
      }),
    ),
  ].slice(0, 3);
  return { kind: 'waiting', topicCount: unmetPrerequisiteIds.size, courseTitles };
}

export function foundationSourceCourse(content: ContentIndex, conceptId: string) {
  return content.courses.find((candidate) =>
    candidate.units.some((unit) => unit.concepts.includes(conceptId)),
  );
}
