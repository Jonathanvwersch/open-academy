import type { CourseTopic } from '../api/course.js';
import { orderCourseIdsBySubject } from '../course/course-order.js';
import type { ContentIndex, IndexedCourse } from '../course/types.js';
import { lowestMasteryState, masteryLabel } from '../graph/course-status.js';
import { courseTopicPosition } from '../graph/lesson-course-context.js';
import {
  activeCourseFor,
  compareOutlinePosition,
  courseFoundations,
  masteryKey,
  projectReady,
} from '../graph/prerequisites.js';
import { hasFullMastery } from '../memory/mastery-level.js';
import { currentLearnerUnit } from '../planner/course-context.js';
import type { SchedulerState } from '../planner/types.js';
import { skillLevelLabel, skillMapText, topicSkillLevel } from '../skills/gauge.js';
import type { StoredReviewCard } from '../store/learner-store.js';
import {
  courseTopicState,
  foundationSourceCourse,
  groupActiveReviewCards,
  type MasteryRecords,
  nextReviewAt,
  type PaperStatuses,
  type PlacementCreditSet,
  type ProjectStatuses,
  type RunRecords,
} from './course-payload.js';
import { completedTopicIds, countCourseTopics } from './course-topic-counts.js';

export function buildCoursePayload(
  index: ContentIndex,
  activeCourseId: string | null | undefined,
  masteryRecords: MasteryRecords,
  runs: RunRecords,
  paperStatuses: PaperStatuses = new Map(),
  projectStatuses: ProjectStatuses = new Map(),
  placedOutConcepts: PlacementCreditSet = new Set(),
  startedCourseIds: ReadonlySet<string> = new Set(),
  courseStart: { courseId: string | null; needed: boolean; placementRunId: string | null } = {
    courseId: null,
    needed: false,
    placementRunId: null,
  },
  remediationFlags: SchedulerState['remediationFlags'] = [],
  reviewCards: readonly StoredReviewCard[] = [],
) {
  const activeCourse = activeCourseFor(index, activeCourseId);
  const resolvedCourseId = activeCourse?.id;
  const reviewCardsByConcept = groupActiveReviewCards(reviewCards);
  const topicState = courseTopicState(
    index,
    masteryRecords,
    runs,
    placedOutConcepts,
    remediationFlags,
  );
  const masteryByKey = new Map(
    masteryRecords.map((record) => [masteryKey(record.conceptId, record.dimension), record]),
  );
  const runsByConcept = new Map(runs.map((run) => [run.conceptId, run]));
  const buildTopic = (conceptId: string, course: IndexedCourse, number: string): CourseTopic => {
    const concept = index.conceptsById.get(conceptId);
    if (!concept) {
      return {
        number,
        conceptId,
        title: conceptId,
        hasLesson: false,
        status: 'not_started' as const,
        mastery: 'Not started' as const,
        placedOut: false,
        buildsOn: [],
        leadsTo: [],
        leadsToMore: 0,
      };
    }
    const { status, dimensionStates, placedOut, movedBack, missingPrereqs, retry } =
      topicState(concept);
    const reviewCards = reviewCardsByConcept.get(conceptId) ?? [];
    const nextReview = nextReviewAt(reviewCards);
    const needs = missingPrereqs
      .sort((left, right) => compareOutlinePosition(left.id, right.id, index, course.id))
      .map((prerequisite) => ({
        id: prerequisite.id,
        title: index.conceptsById.get(prerequisite.id)?.title ?? prerequisite.id,
        ...(runsByConcept.get(prerequisite.id)?.status === 'quiz' ? { quiz: true } : {}),
      }));
    const buildsOn = [...concept.prereqs]
      .sort((left, right) => compareOutlinePosition(left.id, right.id, index, course.id))
      .map((prerequisite) => ({
        id: prerequisite.id,
        title: index.conceptsById.get(prerequisite.id)?.title ?? prerequisite.id,
      }));
    const nextConcepts = index.outlineDependentsById.get(concept.id) ?? [];
    const mastery: CourseTopic['mastery'] =
      status === 'complete'
        ? hasFullMastery(reviewCards)
          ? 'Full mastery'
          : 'Baseline mastery'
        : masteryLabel(lowestMasteryState(dimensionStates));
    const skillLevel = topicSkillLevel(
      concept.dimensions.flatMap((dimension) => {
        const record = masteryByKey.get(masteryKey(concept.id, dimension));
        return record ? [record] : [];
      }),
      concept.dimensions,
    );
    return {
      number,
      conceptId,
      title: concept.title,
      ...(concept.supplemental ? { supplemental: true as const } : {}),
      hasLesson: index.lessonsByConcept.has(concept.id),
      status,
      ...(retry ? { retry } : {}),
      mastery,
      ...(skillLevel === null ? {} : { skillLevel, skillLevelLabel: skillLevelLabel(skillLevel) }),
      ...(nextReview ? { nextReviewAt: nextReview } : {}),
      placedOut,
      ...(movedBack ? { movedBack } : {}),
      buildsOn,
      leadsTo: nextConcepts.slice(0, 3).map((candidate) => ({
        id: candidate.id,
        title: candidate.title,
      })),
      leadsToMore: Math.max(0, nextConcepts.length - 3),
      ...(status === 'locked' ? { needs } : {}),
    };
  };
  const activeUnits =
    activeCourse?.units.map((unit, unitIndex) => {
      const project = unit.project ? index.projectsById.get(unit.project) : undefined;
      return {
        unit: unitIndex + 1,
        title: unit.title,
        intro: unit.intro ?? '',
        project: project
          ? {
              id: project.id,
              title: project.title,
              authored: project.status === 'authored' && project.tests.length > 0,
              available: projectReady(project, masteryByKey, runs, index),
              status: projectStatuses.get(project.id) ?? 'not_started',
            }
          : null,
        papers: (unit.papers ?? []).flatMap((paperId) => {
          const paper = index.papersById.get(paperId);
          return paper
            ? [
                {
                  id: paper.id,
                  title: paper.title,
                  authors: paper.authors,
                  year: paper.year,
                  estMinutes: paper.est_minutes,
                  status: paperStatuses.get(paper.id) ?? 'not_started',
                },
              ]
            : [];
        }),
        topics: unit.concepts.map((id, topicIndex) =>
          buildTopic(id, activeCourse, courseTopicPosition(unitIndex, topicIndex)),
        ),
      };
    }) ?? [];
  const complete = completedTopicIds(index, masteryRecords, runs);
  const courses = index.courses.map((course) => ({
    id: course.id,
    title: course.title,
    description: course.description,
    ...countCourseTopics(
      index,
      course.units.flatMap((unit) => unit.concepts),
      complete,
    ),
    active: course.id === resolvedCourseId,
    started: startedCourseIds.has(course.id),
  }));
  const allFoundations = activeCourse ? courseFoundations(index, resolvedCourseId) : [];
  const foundations = allFoundations
    .filter((concept) => topicState(concept).status !== 'complete')
    .map((concept, indexInFoundations): CourseTopic => {
      const source = foundationSourceCourse(index, concept.id);
      return source
        ? { ...buildTopic(concept.id, source, `F${indexInFoundations + 1}`), courseId: source.id }
        : {
            number: `F${indexInFoundations + 1}`,
            conceptId: concept.id,
            title: concept.title,
            hasLesson: index.lessonsByConcept.has(concept.id),
            status: 'not_started' as const,
            mastery: 'Not started' as const,
            placedOut: false,
            buildsOn: [],
            leadsTo: [],
            leadsToMore: 0,
          };
    });
  const buildsOnByCourse = new Map<
    string,
    { courseId: string; title: string; topicCount: number; remaining: number }
  >();
  for (const concept of allFoundations) {
    const conceptId = concept.id;
    const source = foundationSourceCourse(index, conceptId);
    if (!source) continue;
    const group = buildsOnByCourse.get(source.id) ?? {
      courseId: source.id,
      title: source.title,
      topicCount: 0,
      remaining: 0,
    };
    group.topicCount += 1;
    if (topicState(concept).status !== 'complete') group.remaining += 1;
    buildsOnByCourse.set(source.id, group);
  }
  const courseOrder = new Map(
    orderCourseIdsBySubject(index).map((courseId, position) => [courseId, position]),
  );
  const buildsOn = [...buildsOnByCourse.values()].sort(
    (left, right) =>
      (courseOrder.get(left.courseId) ?? Number.POSITIVE_INFINITY) -
      (courseOrder.get(right.courseId) ?? Number.POSITIVE_INFINITY),
  );
  const state = {
    activeCourseId: activeCourse?.id ?? null,
    mastery: masteryRecords,
    lessonRuns: runs.map(({ conceptId, status }) => ({ conceptId, status })),
  };
  const gaugedTopics = [...foundations, ...activeUnits.flatMap((unit) => unit.topics)].filter(
    (topic, index, topics) =>
      topic.skillLevel !== undefined &&
      topics.findIndex((item) => item.conceptId === topic.conceptId) === index,
  );
  const skillMap =
    activeCourse && gaugedTopics.length > 0
      ? skillMapText(
          activeCourse.title,
          gaugedTopics.map((topic) => ({
            id: topic.conceptId,
            label: topic.title,
            level: topic.skillLevel ?? null,
            labelText: topic.skillLevelLabel ?? 'not checked',
          })),
        )
      : undefined;
  return {
    courseStart,
    course: activeCourse
      ? {
          id: activeCourse.id,
          title: activeCourse.title,
          description: activeCourse.description,
          outcomes: activeCourse.outcomes,
          entrySkills: activeCourse.entrySkills?.map((entry) => ({
            ...entry,
            demonstrated: entry.topicId ? complete.has(entry.topicId) : undefined,
          })),
          ...(skillMap ? { skillMap } : {}),
        }
      : { id: '', title: '', description: '' },
    courses,
    currentUnit: currentLearnerUnit(state, index),
    buildsOn,
    foundations,
    units: activeUnits,
  };
}
