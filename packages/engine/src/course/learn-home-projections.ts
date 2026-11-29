import { courseFoundationIds } from '../graph/prerequisites.js';
import { isLearnableConcept } from '../planner/course-context.js';
import { courseTopicAttribution, type ProjectionCourse } from '../planner/finish-projection.js';
import type { PlannedActivity } from '../planner/types.js';
import type { Activity } from '../store/session-store.js';
import { orderCourseIdsBySubject } from './course-order.js';
import type { courseTopicState } from './course-payload.js';
import { subjectForCourse } from './index.js';
import type { ContentIndex } from './types.js';

export function buildProjectionCourses(
  index: ContentIndex,
  courseIds: string[],
  topicState: ReturnType<typeof courseTopicState>,
  completionDates: ReadonlyMap<string, string>,
  preferredSubjectId: string | null,
): ProjectionCourse[] {
  const subjectOrder = new Map(
    (index.curriculum?.subjects ?? []).map((subject, position) => [subject.id, position]),
  );
  const orderedCourseIds = orderCourseIdsBySubject(index, courseIds);
  const preferredCourseIds = preferredSubjectId
    ? [
        ...orderedCourseIds.filter(
          (courseId) => subjectForCourse(index, courseId).id === preferredSubjectId,
        ),
        ...orderedCourseIds.filter(
          (courseId) => subjectForCourse(index, courseId).id !== preferredSubjectId,
        ),
      ]
    : orderedCourseIds;
  const attributionCourses = preferredCourseIds.flatMap((activeCourseId) => {
    const activeCourse = index.coursesById.get(activeCourseId);
    return activeCourse
      ? [
          {
            id: activeCourse.id,
            title: activeCourse.title,
            subjectId: subjectForCourse(index, activeCourseId).id,
            units: activeCourse.units.map(({ title, concepts }) => ({ title, concepts })),
          },
        ]
      : [];
  });
  const activeTopicIds = new Set(
    orderedCourseIds.flatMap((courseId) => {
      const course = index.coursesById.get(courseId);
      return (
        course?.units
          .flatMap((unit) => unit.concepts)
          .filter((conceptId) => index.conceptsById.get(conceptId)?.status !== 'stub') ?? []
      );
    }),
  );
  return orderedCourseIds.flatMap((courseId) => {
    const course = index.coursesById.get(courseId);
    if (!course) return [];
    const schedulableFoundations = courseFoundationIds(index, courseId);
    const visited = new Set<string>();
    const topics: ProjectionCourse['topics'] = [];
    const addTopic = (conceptId: string, unitTitle: string) => {
      const concept = index.conceptsById.get(conceptId);
      if (!concept || concept.status === 'stub' || visited.has(conceptId)) return;
      visited.add(conceptId);
      const state = topicState(concept);
      const hardPrereqIds = concept.prereqs
        .filter((prerequisite) => prerequisite.strength === 'hard')
        .map((prerequisite) => prerequisite.id);
      for (const prereqId of hardPrereqIds) {
        if (activeTopicIds.has(prereqId)) continue;
        const prerequisite = index.conceptsById.get(prereqId);
        if (!prerequisite) continue;
        const alreadyDone = topicState(prerequisite).status === 'complete';
        if (
          alreadyDone ||
          (schedulableFoundations.has(prereqId) && isLearnableConcept(prerequisite, index))
        ) {
          addTopic(prereqId, unitTitle);
        }
      }
      const attribution = courseTopicAttribution(
        conceptId,
        attributionCourses,
        {
          courseId,
          courseTitle: course.title,
          unitTitle,
        },
        preferredSubjectId ?? undefined,
      );
      const completionDate = completionDates.get(conceptId);
      topics.push({
        conceptId,
        status: concept.status,
        ...(concept.supplemental ? { supplemental: true as const } : {}),
        done: state.status === 'complete',
        hardPrereqIds,
        title: concept.title,
        unitTitle,
        ...(completionDate ? { completionDate } : {}),
        displayCourseId: attribution.courseId,
        displayCourseTitle: attribution.courseTitle,
        displayUnitTitle: attribution.unitTitle,
      });
    };
    for (const unit of course.units) {
      for (const conceptId of unit.concepts) addTopic(conceptId, unit.title);
    }
    const subject = subjectForCourse(index, courseId);
    return [
      {
        id: courseId,
        subjectId: subject.id,
        subjectOrder: subjectOrder.get(subject.id) ?? Infinity,
        title: course.title,
        topics,
      },
    ];
  });
}

export function activeLearnTopics(
  activities: readonly (Activity | PlannedActivity)[],
  courses: ProjectionCourse[],
  index: ContentIndex,
  date: string,
) {
  const added = new Set<string>();
  return activities.flatMap((activity) => {
    const conceptId = activity.conceptId;
    if (
      activity.kind !== 'learn' ||
      !conceptId ||
      added.has(conceptId) ||
      index.conceptsById.get(conceptId)?.status === 'stub'
    ) {
      return [];
    }
    const projectedCourse = courses.find((course) =>
      course.topics.some((topic) => topic.conceptId === conceptId),
    );
    const projectedTopic = projectedCourse?.topics.find((topic) => topic.conceptId === conceptId);
    if (!projectedCourse || !projectedTopic) return [];
    added.add(conceptId);
    return [
      {
        conceptId,
        courseId: projectedTopic.displayCourseId ?? projectedCourse.id,
        courseTitle:
          projectedTopic.displayCourseTitle ?? projectedCourse.title ?? projectedCourse.id,
        title: projectedTopic.title ?? conceptId,
        unitTitle: projectedTopic.displayUnitTitle ?? projectedTopic.unitTitle ?? '',
        date,
        dayLabel: 'Today',
      },
    ];
  });
}
