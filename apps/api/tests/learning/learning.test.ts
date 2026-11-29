import { isTemplate } from '@open-academy/engine/internal/course/templates';
import type { ContentIndex } from '@open-academy/engine/internal/course/types';
import {
  compareOutlinePosition,
  courseFoundationIds,
  createPrerequisiteChecker,
  learnActivitiesWithUnmetPrerequisites,
  masteryKey,
  outlinePosition,
  prerequisiteMet,
} from '@open-academy/engine/internal/graph/prerequisites';
import { deriveLearningDebt } from '@open-academy/engine/internal/memory/debt';
import {
  mapReviewRating,
  newReviewCard,
  scheduleInitialReview,
  scheduleReview,
} from '@open-academy/engine/internal/memory/fsrs';
import { countHintsSincePreviousAttempt } from '@open-academy/engine/internal/memory/hints';
import {
  calculateCredit,
  DefaultMasteryModel,
  recordLessonViewed,
} from '@open-academy/engine/internal/memory/mastery';
import { initialMastery } from '@open-academy/engine/internal/memory/types';
import { SCHEDULER_CONFIG } from '@open-academy/engine/internal/planner/config';
import { currentLearnerUnit } from '@open-academy/engine/internal/planner/course-context';
import { loadSchedulerState } from '@open-academy/engine/internal/planner/load-scheduler-state';
import { buildReviewActivityForConcept } from '@open-academy/engine/internal/planner/review-candidates';
import {
  interleaveReviewExercises,
  mixReviewActivities,
} from '@open-academy/engine/internal/planner/review-compression';
import { reviewTopicsForActivity } from '@open-academy/engine/internal/planner/review-topics';
import {
  explainReviewSelection,
  planSession,
  replan,
} from '@open-academy/engine/internal/planner/scheduler';
import type {
  Candidate,
  PlannedActivity,
  SchedulerState,
} from '@open-academy/engine/internal/planner/types';
import {
  dueTopicsCoveredBy,
  learnLookAheadScore,
} from '@open-academy/engine/internal/planner/weekday-coverage';
import { memoryStore } from '@open-academy/engine/internal/store/memory-store';
import { fsrs, generatorParameters, Rating, State } from 'ts-fsrs';
import { beforeAll, expect, test } from 'vitest';
import { loadContent } from '../../src/content/load.js';
import { hardPrerequisiteAncestors, withStubConcept } from '../content-test-utils.js';

const now = new Date('2026-01-14T12:00:00.000Z');
let content: ContentIndex;
let courseContent: ContentIndex;

function required<T>(value: T | undefined, label: string): T {
  if (value === undefined) {
    throw new Error(`Missing fixture ${label}`);
  }
  return value;
}

function reviewCandidate(
  conceptId: string,
  courseId: string,
  score: number,
  exerciseIds = [`${conceptId}-1`, `${conceptId}-2`, `${conceptId}-3`],
): Candidate {
  return {
    activity: {
      kind: 'review',
      conceptId,
      exerciseIds,
      plannedMinutes: exerciseIds.length * 2,
      reason: {
        courseId,
        terms: {
          goal: 0,
          week_fit: 0,
          project: 0,
          unlock: 0,
          gap: 0,
          review: score,
          cost: 0,
        },
        summary: `Review ${conceptId}.`,
      },
    },
    score,
    adjustedMinutes: exerciseIds.length * 2,
    newConcept: false,
    courseId,
  };
}

beforeAll(async () => {
  content = await loadContent('tests/fixtures/content');
  courseContent = await loadContent('content');
});

function contentWithRecall(
  conceptId: string,
  pointIds = ['recall-kp-1', 'recall-kp-2', 'recall-kp-3'],
  dimensions: Array<'conceptual' | 'math'> = ['conceptual'],
) {
  const conceptExercises = content.exercisesByConcept.get(conceptId) ?? [];
  const recallExercises = pointIds.flatMap((pointId) =>
    dimensions.map((dimension) => {
      const source = required(
        conceptExercises.find(
          (exercise) =>
            exercise.dimension === dimension && !exercise.lesson_only && !isTemplate(exercise),
        ),
        `${conceptId} ${dimension} recall source`,
      );
      return {
        ...source,
        id: `${conceptId}-${pointId}-${dimension}-recall`,
        role: 'recall' as const,
        knowledge_point: pointId,
      };
    }),
  );
  const lesson = required(content.lessonsByConcept.get(conceptId), `${conceptId} lesson`);
  const knowledge_points = pointIds.map((id) => ({
    id,
    title: id,
    explain: 'Fixture explanation.',
    worked: 'Fixture worked example.',
    problems: [],
  }));
  const exercisesByConcept = new Map(content.exercisesByConcept).set(conceptId, [
    ...conceptExercises,
    ...recallExercises,
  ]);
  const exercisesById = new Map(content.exercisesById);
  for (const exercise of recallExercises) exercisesById.set(exercise.id, exercise);
  const exercisesByRole = new Map(content.exercisesByRole).set('recall', [
    ...(content.exercisesByRole.get('recall') ?? []),
    ...recallExercises,
  ]);
  return {
    index: {
      ...content,
      exercises: [...content.exercises, ...recallExercises],
      exercisesByConcept,
      exercisesById,
      exercisesByRole,
      lessonsByConcept: new Map(content.lessonsByConcept).set(conceptId, {
        ...lesson,
        knowledge_points,
      }),
    },
    recallExercises,
  };
}

test('in-progress review topics omit topics whose exercises have attempts', () => {
  const vectorsExercise = required(
    content.exercisesByConcept.get('vectors')?.[0],
    'vectors exercise',
  );
  const derivativesExercise = required(
    content.exercisesByConcept.get('derivatives')?.[0],
    'derivatives exercise',
  );
  const activity = {
    kind: 'review',
    status: 'in_progress',
    exerciseIds: [vectorsExercise.id, derivativesExercise.id],
  };

  expect(
    reviewTopicsForActivity(activity, content, new Set([vectorsExercise.id])).map(
      (topic) => topic.conceptId,
    ),
  ).toEqual(['derivatives']);
  expect(
    reviewTopicsForActivity(
      { ...activity, status: 'planned' },
      content,
      new Set(activity.exerciseIds),
    ).map((topic) => topic.conceptId),
  ).toEqual(['vectors', 'derivatives']);
});

function emptyState(): SchedulerState {
  return {
    activeCourseId: null,
    studyCourseIds: ['fixture-course'],
    recentLearnMinutesByConcept: {},
    mastery: [],
    cards: [],
    reviewedTodayConceptIds: [],
    recentAttempts: [],
    exerciseLastSeen: new Map(),
    remediationFlags: [],
    projectProgress: [],
    completedPaperIds: [],
    startDate: '2026-01-05T00:00:00.000Z',
  };
}

function studyState(courseIds: string[], index: ContentIndex = courseContent): SchedulerState {
  const courseConceptIds = new Set(
    courseIds.flatMap(
      (courseId) => index.coursesById.get(courseId)?.units.flatMap((unit) => unit.concepts) ?? [],
    ),
  );
  const hardPrerequisiteIds = new Set(
    courseIds.flatMap(
      (courseId) =>
        index.coursesById
          .get(courseId)
          ?.units.flatMap((unit) => unit.concepts)
          .flatMap(
            (conceptId) =>
              index.conceptsById
                .get(conceptId)
                ?.prereqs.filter((prerequisite) => prerequisite.strength === 'hard')
                .map((prerequisite) => prerequisite.id) ?? [],
          ) ?? [],
    ),
  );
  const mastery = [...hardPrerequisiteIds].flatMap((conceptId) => {
    const concept = index.conceptsById.get(conceptId);
    return (concept?.dimensions ?? []).map((dimension) => ({
      ...initialMastery(conceptId, dimension),
      state: 'independent' as const,
    }));
  });
  return {
    ...emptyState(),
    activeCourseId: courseIds[0] ?? null,
    studyCourseIds: courseIds,
    mastery: mastery.filter((record) => !courseConceptIds.has(record.conceptId)),
  };
}

function planWithRetryAndFreshTopics(
  budget: number,
  options: {
    courseId?: string;
    freshTopicIds?: string[];
    retryConceptId?: string;
    retryAfter?: Date;
    inProgressConceptId?: string;
    focusConceptId?: string;
    index?: ContentIndex;
    confusablePairs?: Array<[string, string]>;
  } = {},
) {
  const courseId = options.courseId ?? 'maths-for-ml';
  const freshTopicIds = options.freshTopicIds ?? ['probability-basics'];
  const retryConceptId = options.retryConceptId ?? 'vectors';
  const index = options.index ?? courseContent;
  const topicsContent = schedulerContentWithTopics(
    { [courseId]: [retryConceptId, ...freshTopicIds] },
    index,
  );
  const planContent =
    options.confusablePairs && options.confusablePairs.length > 0
      ? schedulerContentWithConfusables(topicsContent, options.confusablePairs)
      : topicsContent;
  const state = studyState([courseId], planContent);
  const course = required(planContent.coursesById.get(courseId), courseId);
  const candidateConceptIds = new Set([
    ...course.units.flatMap((unit) => unit.concepts),
    ...courseFoundationIds(planContent, courseId),
  ]);
  const masteryByKey = new Map(
    state.mastery.map((record) => [masteryKey(record.conceptId, record.dimension), record]),
  );
  for (const conceptId of candidateConceptIds) {
    if (freshTopicIds.includes(conceptId)) continue;
    const concept = planContent.conceptsById.get(conceptId);
    for (const dimension of concept?.dimensions ?? []) {
      masteryByKey.set(masteryKey(conceptId, dimension), {
        ...initialMastery(conceptId, dimension),
        state: 'retained',
      });
    }
  }
  state.mastery = [...masteryByKey.values()];
  state.lessonRuns = [
    {
      conceptId: retryConceptId,
      status: 'needs_retry',
      retryAfter: options.retryAfter ?? new Date(now.getTime() - 1_000),
    },
    ...(options.inProgressConceptId
      ? [{ conceptId: options.inProgressConceptId, status: 'in_progress' as const }]
      : []),
  ];
  state.inProgressConceptId = options.focusConceptId;
  return planSession(state, planContent, now, budget);
}

test('prerequisite checker follows hard ancestors and reports the missing frontier', () => {
  const concepts = [
    { id: 'a', status: 'authored', dimensions: ['conceptual'], prereqs: [] },
    {
      id: 'b',
      status: 'authored',
      dimensions: ['conceptual'],
      prereqs: [{ id: 'a', strength: 'hard' }],
    },
    {
      id: 'c',
      status: 'authored',
      dimensions: ['conceptual'],
      prereqs: [{ id: 'b', strength: 'hard' }],
    },
  ];
  const syntheticContent = {
    conceptsById: new Map(concepts.map((concept) => [concept.id, concept])),
  } as unknown as ContentIndex;
  const checker = createPrerequisiteChecker(
    new Map(),
    [{ conceptId: 'b', status: 'completed' }],
    syntheticContent,
  );

  expect(checker.met('b')).toBe(true);
  expect(checker.chainReady('b')).toBe(false);
  expect(checker.chainReady('c')).toBe(false);
  expect(checker.missingFrontier('c')).toEqual(['a']);
  expect(
    learnActivitiesWithUnmetPrerequisites(
      [
        { id: 'planned-c', kind: 'learn', status: 'planned', conceptId: 'c' },
        { id: 'planned-practice-c', kind: 'practice', status: 'planned', conceptId: 'c' },
      ],
      new Map(),
      [{ conceptId: 'b', status: 'completed' }],
      syntheticContent,
    ),
  ).toEqual(['planned-c', 'planned-practice-c']);
  expect(
    learnActivitiesWithUnmetPrerequisites(
      [{ id: 'planned-removed', kind: 'learn', status: 'planned', conceptId: 'removed' }],
      new Map(),
      [],
      syntheticContent,
    ),
  ).toEqual([]);
});

test('prerequisite checker guards cycles and ignores soft prerequisites', () => {
  const cyclicContent = {
    conceptsById: new Map([
      [
        'a',
        {
          id: 'a',
          status: 'authored',
          dimensions: ['conceptual'],
          prereqs: [{ id: 'b', strength: 'hard' }],
        },
      ],
      [
        'b',
        {
          id: 'b',
          status: 'authored',
          dimensions: ['conceptual'],
          prereqs: [{ id: 'a', strength: 'hard' }],
        },
      ],
    ]),
  } as unknown as ContentIndex;
  const cyclicChecker = createPrerequisiteChecker(new Map(), [], cyclicContent);
  expect(cyclicChecker.chainReady('a')).toBe(false);
  expect(cyclicChecker.missingFrontier('a')).toEqual([]);

  const softContent = {
    conceptsById: new Map([
      [
        'a',
        {
          id: 'a',
          status: 'authored',
          dimensions: ['conceptual'],
          prereqs: [],
        },
      ],
      [
        'b',
        {
          id: 'b',
          status: 'authored',
          dimensions: ['conceptual'],
          prereqs: [{ id: 'a', strength: 'soft' }],
        },
      ],
    ]),
  } as unknown as ContentIndex;
  const softChecker = createPrerequisiteChecker(new Map(), [], softContent);
  expect(softChecker.chainReady('b')).toBe(true);
  expect(softChecker.missingFrontier('b')).toEqual([]);
});

test('scheduler gates descendant and continuing lesson candidates on their full hard chain', () => {
  const descendantId = 'lora';
  const course = required(
    courseContent.coursesById.get('transformers-llms'),
    'Transformers and LLMs course',
  );
  const courseConceptIds = course.units.flatMap((unit) => unit.concepts);
  const descendantPosition = courseConceptIds.indexOf(descendantId);
  expect(descendantPosition).toBeGreaterThanOrEqual(0);
  const descendantAncestors = hardPrerequisiteAncestors(courseContent, descendantId);
  expect(descendantAncestors.has('orthogonality-projections')).toBe(true);
  const completedDescendantIds = new Set([
    ...descendantAncestors,
    ...courseConceptIds.slice(0, descendantPosition),
  ]);
  completedDescendantIds.delete('orthogonality-projections');
  const descendantState: SchedulerState = {
    ...emptyState(),
    activeCourseId: course.id,
    studyCourseIds: [course.id],
    lessonRuns: [...completedDescendantIds].map((conceptId) => ({
      conceptId,
      status: 'completed' as const,
    })),
  };
  const descendantPlan = planSession(descendantState, courseContent, now, 60, 'weekday');
  expect(
    descendantPlan.activities.some(
      (activity) =>
        activity.conceptId === descendantId &&
        (activity.kind === 'learn' || activity.kind === 'practice'),
    ),
  ).toBe(false);

  const placementCourse = required(
    courseContent.coursesById.get('transformers-llms'),
    'Transformers and LLMs course',
  );
  const placementCourseConceptIds = placementCourse.units.flatMap((unit) => unit.concepts);
  const placementTargetPosition = placementCourseConceptIds.indexOf(descendantId);
  const completedEigenIds = new Set([
    ...hardPrerequisiteAncestors(courseContent, descendantId),
    ...placementCourseConceptIds.slice(0, placementTargetPosition),
  ]);
  completedEigenIds.delete('orthogonality-projections');
  completedEigenIds.delete('eigen-svd');
  const eigenConcept = required(courseContent.conceptsById.get('eigen-svd'), 'eigen-svd');
  const placementState: SchedulerState = {
    ...emptyState(),
    activeCourseId: placementCourse.id,
    studyCourseIds: [placementCourse.id],
    inProgressConceptId: 'eigen-svd',
    lessonRuns: [...completedEigenIds].map((conceptId) => ({
      conceptId,
      status: 'completed' as const,
    })),
    mastery: eigenConcept.dimensions.map((dimension) => ({
      ...initialMastery('eigen-svd', dimension),
      state: 'introduced' as const,
    })),
  };
  const placementPlan = planSession(placementState, courseContent, now, 60, 'weekday');
  expect(
    placementPlan.activities.some(
      (activity) =>
        activity.conceptId === 'eigen-svd' &&
        (activity.kind === 'learn' || activity.kind === 'practice'),
    ),
  ).toBe(false);
});

function completedProjectPrerequisiteRuns(projectId: string) {
  const prerequisiteIds = new Set<string>();
  const visit = (conceptId: string) => {
    if (prerequisiteIds.has(conceptId)) return;
    prerequisiteIds.add(conceptId);
    const concept = content.conceptsById.get(conceptId);
    for (const prerequisite of concept?.prereqs ?? []) {
      if (prerequisite.strength === 'hard') visit(prerequisite.id);
    }
  };
  for (const prerequisiteId of content.projectsById.get(projectId)?.prereqs ?? []) {
    visit(prerequisiteId);
  }
  return [...prerequisiteIds].map((conceptId) => ({
    conceptId,
    status: 'completed' as const,
  }));
}

function reviewQueueFixture(
  topicCount: number,
  inUnitTopicCount: number,
  minutesPerExercise: number,
) {
  const conceptTemplate = required(content.conceptsById.get('vectors'), 'vectors concept');
  const exerciseTemplate = required(
    content.exercisesByConcept
      .get('vectors')
      ?.find((exercise) => exercise.dimension === 'math' && !exercise.lesson_only),
    'vectors math exercise',
  );
  const topicIds = Array.from(
    { length: topicCount },
    (_, index) => `review-queue-${String(index).padStart(2, '0')}`,
  );
  const concepts = topicIds.map((id, index) => ({
    ...conceptTemplate,
    id,
    title: id,
    goal_weight: index < inUnitTopicCount ? 100 : 0,
    dimensions: ['math'] as typeof conceptTemplate.dimensions,
    prereqs: [],
  }));
  const exercises = topicIds.flatMap((conceptId) =>
    Array.from({ length: 3 }, (_, index) => ({
      ...exerciseTemplate,
      id: `${conceptId}-review-${index + 1}`,
      concept: conceptId,
      dimension: 'math' as const,
      role: 'review' as const,
      est_minutes: minutesPerExercise,
      lesson_only: false,
    })),
  );
  const course = required(content.coursesById.get('fixture-course'), 'fixture course');
  const courses = content.courses.map((candidate) =>
    candidate.id === course.id
      ? {
          ...candidate,
          units: candidate.units.map((unit, index) => ({
            ...unit,
            concepts: index === 0 ? topicIds.slice(0, inUnitTopicCount) : [],
          })),
        }
      : candidate,
  );
  const conceptsById = new Map(content.conceptsById);
  for (const concept of concepts) conceptsById.set(concept.id, concept);
  const exercisesById = new Map(content.exercisesById);
  const exercisesByConcept = new Map(content.exercisesByConcept);
  for (const conceptId of topicIds) {
    const conceptExercises = exercises.filter((exercise) => exercise.concept === conceptId);
    exercisesByConcept.set(conceptId, conceptExercises);
    for (const exercise of conceptExercises) exercisesById.set(exercise.id, exercise);
  }
  return {
    index: {
      ...content,
      courses,
      coursesById: new Map(courses.map((candidate) => [candidate.id, candidate])),
      concepts: [...content.concepts, ...concepts],
      conceptsById,
      exercises: [...content.exercises, ...exercises],
      exercisesById,
      exercisesByConcept,
    } satisfies ContentIndex,
    topicIds,
    inUnitTopicIds: topicIds.slice(0, inUnitTopicCount),
    offPathTopicIds: topicIds.slice(inUnitTopicCount),
  };
}

function plannedReviewTopics(plan: ReturnType<typeof planSession>, index: ContentIndex) {
  return [
    ...new Set(
      plan.activities
        .filter((activity) => activity.kind === 'review')
        .flatMap((activity) =>
          activity.exerciseIds.flatMap((exerciseId) => {
            const conceptId = index.exercisesById.get(exerciseId)?.concept;
            return conceptId ? [conceptId] : [];
          }),
        ),
    ),
  ];
}

function studyCourseOwner(
  conceptId: string,
  courseIds: string[],
  index: ContentIndex = courseContent,
): string | undefined {
  return courseIds.find((courseId) => {
    const course = index.coursesById.get(courseId);
    return (
      course?.units.some((unit) => unit.concepts.includes(conceptId)) ||
      courseFoundationIds(index, courseId).has(conceptId)
    );
  });
}

function schedulerContentWithTopics(
  topicsByCourse: Record<string, string[]>,
  index: ContentIndex = content,
): ContentIndex {
  const courses = index.courses.map((course) => {
    const topics = topicsByCourse[course.id];
    if (!topics) return course;
    const firstUnit = course.units[0];
    if (!firstUnit) return course;
    return {
      ...course,
      units: [
        { ...firstUnit, concepts: topics },
        ...course.units.slice(1).map((unit) => ({ ...unit, concepts: [] })),
      ],
    };
  });
  return {
    ...index,
    courses,
    coursesById: new Map(courses.map((course) => [course.id, course])),
  };
}

function schedulerContentWithUnits(
  courseId: string,
  topicsByUnit: string[][],
  index: ContentIndex = content,
): ContentIndex {
  const courses = index.courses.map((course) =>
    course.id === courseId
      ? {
          ...course,
          units: course.units.map((unit, unitIndex) => ({
            ...unit,
            concepts: topicsByUnit[unitIndex] ?? [],
          })),
        }
      : course,
  );
  return {
    ...index,
    courses,
    coursesById: new Map(courses.map((course) => [course.id, course])),
  };
}

function schedulerContentWithConfusables(
  index: ContentIndex,
  pairs: Array<[string, string]>,
): ContentIndex {
  const confusablesById = new Map(
    [...index.confusablesById].map(
      ([conceptId, confusableIds]) => [conceptId, new Set(confusableIds)] as const,
    ),
  );
  for (const [left, right] of pairs) {
    const leftConfusables = confusablesById.get(left);
    const rightConfusables = confusablesById.get(right);
    if (!leftConfusables || !rightConfusables) {
      throw new Error(`Missing confusable fixture concepts: ${left}, ${right}`);
    }
    leftConfusables.add(right);
    rightConfusables.add(left);
  }
  return { ...index, confusablesById };
}

function schedulerContentWithSubjects(
  index: ContentIndex,
  subjects: Array<{ id: string; title: string }>,
  subjectByCourse: Record<string, string>,
  courseOrder?: string[],
): ContentIndex {
  if (!index.curriculum) throw new Error('Missing curriculum for scheduler fixture');
  const courses = index.courses.map((course) => ({
    ...course,
    ...(subjectByCourse[course.id] ? { subject: subjectByCourse[course.id] } : {}),
  }));
  const coursesById = new Map(courses.map((course) => [course.id, course]));
  const subjectsByCourseId = new Map(
    courses.map((course) => {
      const subject = subjects.find((candidate) => candidate.id === course.subject);
      return [
        course.id,
        subject
          ? { id: subject.id, title: subject.title }
          : { id: 'default', title: index.curriculum?.subject?.title ?? 'Courses' },
      ] as const;
    }),
  );
  return {
    ...index,
    courses,
    coursesById,
    subjectsByCourseId,
    curriculum: {
      ...index.curriculum,
      courses: courseOrder ?? index.curriculum.courses,
      subjects,
    },
  };
}

test('mastery credit follows hint, retry, LLM, and self caps', () => {
  expect(
    calculateCredit({ correct: 1, hintsUsed: 0, attemptNo: 1, gradedBy: 'deterministic' }),
  ).toBe(1);
  expect(
    calculateCredit({ correct: 1, hintsUsed: 1, attemptNo: 1, gradedBy: 'deterministic' }),
  ).toBe(0.7);
  expect(
    calculateCredit({ correct: 1, hintsUsed: 2, attemptNo: 2, gradedBy: 'deterministic' }),
  ).toBe(0.25);
  expect(
    calculateCredit({ correct: 1, hintsUsed: 5, attemptNo: 1, gradedBy: 'deterministic' }),
  ).toBe(0.1);
  expect(calculateCredit({ correct: 1, hintsUsed: 0, attemptNo: 1, gradedBy: 'llm' })).toBe(0.5);
  expect(calculateCredit({ correct: 1, hintsUsed: 0, attemptNo: 1, gradedBy: 'self' })).toBe(0.5);
});

test('mastery introduces attempts, requires distinct independent items, and retains delayed recall', () => {
  const model = new DefaultMasteryModel();
  const base = initialMastery('vectors', 'math');
  const first = model.applyAttempt(
    base,
    {
      conceptId: 'vectors',
      dimension: 'math' as const,
      attemptId: 'a1',
      exerciseId: 'vectors-magnitude',
      correct: 1,
      hintsUsed: 0,
      attemptNo: 1,
      mode: 'practice',
      itemRole: 'core',
      gradedBy: 'deterministic',
    },
    now,
  );
  expect(first.mastery.state).toBe('assisted');
  expect(first.event?.rule).toBe('independent_correct_assisted');
  const second = model.applyAttempt(
    first.mastery,
    {
      conceptId: 'vectors',
      dimension: 'math',
      attemptId: 'a2',
      exerciseId: 'vectors-component-sum',
      correct: 1,
      hintsUsed: 0,
      attemptNo: 1,
      mode: 'practice',
      itemRole: 'core',
      gradedBy: 'deterministic',
    },
    now,
  );
  expect(second.mastery.state).toBe('independent');
  expect(second.event?.rule).toBe('two_distinct_independent_items');
  const delayed = model.applyAttempt(
    second.mastery,
    {
      conceptId: 'vectors',
      dimension: 'math',
      attemptId: 'a3',
      exerciseId: 'vectors-magnitude',
      correct: 1,
      hintsUsed: 0,
      attemptNo: 1,
      mode: 'review',
      itemRole: 'review',
      gradedBy: 'deterministic',
    },
    new Date('2026-01-18T12:00:00.000Z'),
  );
  expect(delayed.mastery.state).toBe('retained');
  expect(delayed.event?.rule).toBe('delayed_recall_retained');
});

test('a hinted correct answer also raises introduced mastery to assisted', () => {
  const result = new DefaultMasteryModel().applyAttempt(
    initialMastery('vectors', 'math'),
    {
      conceptId: 'vectors',
      dimension: 'math',
      attemptId: 'hinted-1',
      exerciseId: 'vectors-magnitude',
      correct: 1,
      hintsUsed: 1,
      attemptNo: 1,
      mode: 'practice',
      itemRole: 'core',
      gradedBy: 'deterministic',
    },
    now,
  );

  expect(result.mastery.state).toBe('assisted');
});

test('hint counts reset after the previous attempt and respect activity scope', () => {
  const at = (minute: number) =>
    new Date(`2026-01-14T12:${minute.toString().padStart(2, '0')}:00.000Z`);
  const attempts = [
    {
      userId: 'learner',
      exerciseId: 'item',
      activityId: 'activity-1',
      createdAt: at(1),
    },
    {
      userId: 'learner',
      exerciseId: 'item',
      activityId: 'activity-2',
      createdAt: at(4),
    },
  ];
  const hints = [
    { userId: 'learner', exerciseId: 'item', activityId: 'activity-1', createdAt: at(0) },
    { userId: 'learner', exerciseId: 'item', activityId: 'activity-1', createdAt: at(2) },
    { userId: 'learner', exerciseId: 'item', activityId: 'activity-2', createdAt: at(3) },
    { userId: 'learner', exerciseId: 'item', activityId: 'activity-2', createdAt: at(5) },
    { userId: 'other', exerciseId: 'item', activityId: 'activity-1', createdAt: at(6) },
    { userId: 'learner', exerciseId: 'another-item', activityId: 'activity-1', createdAt: at(6) },
  ];

  expect(
    countHintsSincePreviousAttempt({ userId: 'learner', exerciseId: 'item', attempts, hints }),
  ).toBe(1);
  expect(
    countHintsSincePreviousAttempt({
      userId: 'learner',
      exerciseId: 'item',
      activityId: 'activity-1',
      attempts,
      hints,
    }),
  ).toBe(1);
});

test('placement success is provisional', () => {
  const model = new DefaultMasteryModel();
  const result = model.applyAttempt(
    undefined,
    {
      conceptId: 'matrix-products',
      dimension: 'math',
      attemptId: 'diagnostic-1',
      exerciseId: 'matrix-products-diagnostic',
      correct: 1,
      hintsUsed: 0,
      attemptNo: 1,
      mode: 'diagnostic',
      itemRole: 'diagnostic',
      gradedBy: 'deterministic',
    },
    now,
  );
  expect(result.mastery).toMatchObject({ state: 'independent', provisional: true });
  expect(recordLessonViewed(undefined, 'vectors', 'math', now).mastery.state).toBe('introduced');
});

test('independent failure demotes mastery and opens remediation after two failures', () => {
  const model = new DefaultMasteryModel();
  const mastered = {
    ...initialMastery('vectors', 'math'),
    state: 'independent' as const,
    independentItemIds: ['a', 'b'],
    independentDeterministicCount: 2,
    lastIndependentCorrect: true,
  };
  const failed = (attemptId: string) =>
    model.applyAttempt(
      mastered,
      {
        conceptId: 'vectors',
        dimension: 'math',
        attemptId,
        exerciseId: attemptId,
        correct: 0,
        hintsUsed: 0,
        attemptNo: 1,
        mode: 'assessment',
        itemRole: 'core',
        gradedBy: 'deterministic',
      },
      now,
    );
  const first = failed('failure-1');
  expect(first.mastery.state).toBe('assisted');
  expect(first.event?.rule).toBe('independent_failure_demotion');
  const second = model.applyAttempt(
    first.mastery,
    {
      conceptId: 'vectors',
      dimension: 'math',
      attemptId: 'failure-2',
      exerciseId: 'failure-2',
      correct: 0,
      hintsUsed: 0,
      attemptNo: 1,
      mode: 'assessment',
      itemRole: 'core',
      gradedBy: 'deterministic',
    },
    now,
  );
  expect(second.remediationFlagOpen).toBe(true);
  expect(second.remediationReason).toBe('independent_failure_streak');
});

test('FSRS rating mapping never assigns Easy and schedules a review card', () => {
  expect(mapReviewRating({ correct: 0, hintsUsed: 0, attemptNo: 1 })).toBe(1);
  expect(mapReviewRating({ correct: 1, hintsUsed: 1, attemptNo: 1 })).toBe(2);
  expect(mapReviewRating({ correct: 1, hintsUsed: 0, attemptNo: 1 })).toBe(3);
  const card = newReviewCard(now);
  const result = scheduleReview(card, now, 'good', 'UTC', false);
  expect(result.card.reps).toBeGreaterThan(0);
  expect(result.card.due.getTime()).toBeGreaterThan(now.getTime());
});

test('FSRS schedules new cards in day-scale intervals without short-term steps', () => {
  const day = 86_400_000;
  for (const [rating, expectedDays] of [
    ['again', 1],
    ['hard', 2],
    ['good', 3],
  ] as const) {
    const scheduled = scheduleReview(newReviewCard(now), now, rating, 'UTC', false);
    expect(scheduled.card.due.getTime() - now.getTime()).toBe(expectedDays * day);
  }
});

test('reviewing a stored learning-state card schedules at least a day ahead', () => {
  const shortTermScheduler = fsrs(generatorParameters({ enable_fuzz: false }));
  const learning = shortTermScheduler.next(newReviewCard(now), now, Rating.Again).card;
  expect(learning.state).toBe(State.Learning);

  const reviewNow = new Date(now.getTime() + 5 * 60_000);
  const scheduled = scheduleReview(learning, reviewNow, 'good', 'UTC', false);
  expect(scheduled.card.due.getTime()).toBeGreaterThanOrEqual(
    new Date('2026-01-15T00:00:00.000Z').getTime(),
  );
});

test('a newly scheduled review is due no earlier than the next learner calendar day', () => {
  const scheduled = scheduleInitialReview(newReviewCard(now), now, 'good', 'Europe/London', false);
  const dateInZone = (date: Date) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(date);

  expect(scheduled.card.reps).toBeGreaterThan(0);
  expect(scheduled.card.due.getTime()).toBeGreaterThan(now.getTime());
  expect(dateInZone(scheduled.card.due)).not.toBe(dateInZone(now));
});

test('learning debt derives implementation gaps, demotions, hints, and open flags', () => {
  const debt = deriveLearningDebt({
    mastery: [
      { ...initialMastery('gradients', 'conceptual'), state: 'independent' },
      { ...initialMastery('gradients', 'implementation'), state: 'introduced' },
    ],
    events: [
      {
        conceptId: 'vectors',
        dimension: 'math',
        fromState: 'independent',
        toState: 'assisted',
        rule: 'independent_failure_demotion',
        createdAt: now.toISOString(),
      },
    ],
    attempts: [
      { conceptId: 'vectors', dimension: 'conceptual', correct: 1, hintsUsed: 2 },
      { conceptId: 'vectors', dimension: 'conceptual', correct: 1, hintsUsed: 2 },
      { conceptId: 'vectors', dimension: 'conceptual', correct: 1, hintsUsed: 2 },
    ],
    remediationFlags: [{ conceptId: 'gradients', targetPrereqId: 'derivatives' }],
  });
  expect(debt.map((entry) => entry.reason)).toEqual(
    expect.arrayContaining([
      'implementation_below_assisted',
      'mastery_demotion',
      'high_hint_dependence',
      'open_remediation',
    ]),
  );
});

test('learning debt picks the first remediation target by topic regardless of flag order', () => {
  const remediationFlags = [
    { conceptId: 'gradients', targetPrereqId: 'partial-derivatives' },
    { conceptId: 'gradients', targetPrereqId: 'derivatives' },
  ];
  for (const flags of [remediationFlags, [...remediationFlags].reverse()]) {
    const debt = deriveLearningDebt({
      mastery: [initialMastery('gradients', 'math')],
      events: [],
      attempts: [],
      remediationFlags: flags,
    });
    expect(debt).toEqual([
      {
        conceptId: 'gradients',
        dimension: 'math',
        reason: 'open_remediation',
        remediationAction: 'Remediate derivatives before continuing.',
      },
    ]);
  }
});

test('No-knowledge user gets foundational concepts', () => {
  const plan = planSession(emptyState(), content, now, 60);
  expect(
    plan.activities.some(
      (activity) => activity.kind === 'learn' && activity.conceptId === 'vectors',
    ),
  ).toBe(true);
});

test('learn duration uses the concept estimate', () => {
  const concept = required(content.conceptsById.get('vectors'), 'vectors concept');
  const plan = planSession(emptyState(), content, now, concept.est_minutes);
  const learn = plan.activities.find(
    (activity) => activity.kind === 'learn' && activity.conceptId === concept.id,
  );

  expect(learn?.plannedMinutes).toBe(concept.est_minutes);
});

test('weekday planning never learns two unlocked confusable topics on the same day', () => {
  const topicsContent = schedulerContentWithTopics({
    'fixture-course': ['vectors', 'supervised-learning'],
  });
  const confusableContent = schedulerContentWithConfusables(topicsContent, [
    ['vectors', 'supervised-learning'],
  ]);
  const state = studyState(['fixture-course'], confusableContent);

  const plan = planSession(state, confusableContent, now, 120);
  const learnedConcepts = plan.activities
    .filter((activity) => activity.kind === 'learn')
    .map((activity) => activity.conceptId);

  expect(learnedConcepts).toHaveLength(1);
  expect(learnedConcepts[0]).toBe('vectors');
});

test('an interfering subject yields to the next subject with an eligible topic', () => {
  const topicsContent = schedulerContentWithTopics({
    'fixture-course': ['vectors', 'supervised-learning'],
    'fixture-switching-course': ['switching-topic'],
  });
  const subjectContent = schedulerContentWithSubjects(
    topicsContent,
    [
      { id: 'math', title: 'Mathematics' },
      { id: 'ml', title: 'Machine learning' },
    ],
    {
      'fixture-course': 'math',
      'fixture-switching-course': 'ml',
    },
    ['fixture-course', 'fixture-switching-course'],
  );
  const confusableContent = schedulerContentWithConfusables(subjectContent, [
    ['vectors', 'supervised-learning'],
  ]);
  const state = studyState(['fixture-course', 'fixture-switching-course'], confusableContent);

  const plan = planSession(state, confusableContent, now, 120);
  const learnedConcepts = plan.activities
    .filter((activity) => activity.kind === 'learn')
    .map((activity) => activity.conceptId);

  expect(learnedConcepts).toContain('vectors');
  expect(learnedConcepts).not.toContain('supervised-learning');
  expect(learnedConcepts).toContain('switching-topic');
});

test('weekday planning skips a confusable topic when its partner started a lesson earlier today', () => {
  const topicsContent = schedulerContentWithTopics({
    'fixture-course': ['vectors', 'supervised-learning'],
  });
  const confusableContent = schedulerContentWithConfusables(topicsContent, [
    ['vectors', 'supervised-learning'],
  ]);
  const state = studyState(['fixture-course'], confusableContent);
  state.timezone = 'America/Los_Angeles';
  state.lessonRuns = [
    {
      conceptId: 'vectors',
      status: 'completed',
      startedAt: '2026-01-13T23:00:00.000Z',
    },
  ];
  state.mastery.push(
    ...required(confusableContent.conceptsById.get('vectors'), 'vectors concept').dimensions.map(
      (dimension) => ({
        ...initialMastery('vectors', dimension),
        state: 'independent' as const,
      }),
    ),
  );

  const plan = planSession(state, confusableContent, new Date('2026-01-14T07:30:00.000Z'), 120);

  expect(
    plan.activities
      .filter((activity) => activity.kind === 'learn')
      .map((activity) => activity.conceptId),
  ).toEqual([]);
});

test('weekday planning prefers a different unit when another unlocked topic is available', () => {
  const index = schedulerContentWithUnits('fixture-course', [
    ['vectors', 'supervised-learning'],
    ['loss-functions'],
  ]);
  const state = studyState(['fixture-course'], index);
  state.lessonRuns = [...hardPrerequisiteAncestors(index, 'loss-functions')].map((conceptId) => ({
    conceptId,
    status: 'completed' as const,
  }));

  const plan = planSession(state, index, now, 120);
  const course = required(index.coursesById.get('fixture-course'), 'fixture course');
  const unitByConcept = new Map(
    course.units.flatMap((unit, unitIndex) =>
      unit.concepts.map((conceptId) => [conceptId, unitIndex + 1] as const),
    ),
  );
  const learnedUnits = plan.activities
    .filter((activity) => activity.kind === 'learn')
    .flatMap((activity) => {
      const unit = activity.conceptId ? unitByConcept.get(activity.conceptId) : undefined;
      return unit === undefined ? [] : [unit];
    });

  expect(learnedUnits).toHaveLength(2);
  expect(new Set(learnedUnits)).toEqual(new Set([1, 2]));
});

test('weekday planning still selects two topics when they are the only topics in one unit', () => {
  const index = schedulerContentWithTopics({
    'fixture-switching-course': ['linear-models', 'switching-topic'],
  });
  const state = studyState(['fixture-switching-course'], index);

  const plan = planSession(state, index, now, 120);
  const learnedConcepts = plan.activities
    .filter((activity) => activity.kind === 'learn')
    .map((activity) => activity.conceptId);

  expect(new Set(learnedConcepts)).toEqual(new Set(['linear-models', 'switching-topic']));
});

test('new lessons follow outline order even when a later candidate has a higher score', async () => {
  const fullContent = await loadContent();
  const ids = new Set(['vectors', 'derivatives', 'probability-basics', 'supervised-learning']);
  const probabilityExerciseTemplate = fullContent.exercisesByConcept
    .get('supervised-learning')
    ?.find((exercise) => exercise.dimension === 'conceptual' && exercise.role === 'core');
  if (!probabilityExerciseTemplate) throw new Error('Missing supervised-learning core exercise');
  const probabilityExercise = {
    ...probabilityExerciseTemplate,
    id: 'probability-basics-order-test',
    concept: 'probability-basics',
  };
  const concepts = fullContent.concepts
    .filter((concept) => ids.has(concept.id))
    .map((concept) => {
      if (concept.id === 'derivatives') return { ...concept, goal_weight: 100 };
      if (concept.id === 'probability-basics') return { ...concept, status: 'authored' as const };
      return concept;
    });
  const conceptsById = new Map(concepts.map((concept) => [concept.id, concept]));
  const exercises = [
    ...fullContent.exercises.filter((exercise) => ids.has(exercise.concept)),
    probabilityExercise,
  ];
  const defaultCourse = fullContent.coursesById.get('ml-foundations');
  const firstUnit = defaultCourse?.units[0];
  if (!defaultCourse || !firstUnit) throw new Error('Missing default course unit');
  const rankedCourse = {
    ...defaultCourse,
    units: [
      {
        ...firstUnit,
        concepts: [...firstUnit.concepts.filter((id) => ids.has(id)), 'probability-basics'],
      },
    ],
  };
  const courses = fullContent.courses.map((course) =>
    course.id === rankedCourse.id ? rankedCourse : course,
  );
  const rankedContent: ContentIndex = {
    ...fullContent,
    courses,
    coursesById: new Map(courses.map((course) => [course.id, course])),
    concepts,
    conceptsById,
    exercises,
    exercisesById: new Map(exercises.map((exercise) => [exercise.id, exercise])),
    exercisesByConcept: new Map(
      concepts.map((concept) => [
        concept.id,
        concept.id === 'probability-basics'
          ? [probabilityExercise]
          : (fullContent.exercisesByConcept.get(concept.id) ?? []),
      ]),
    ),
    lessons: fullContent.lessons.filter((lesson) => ids.has(lesson.concept)),
    lessonsByConcept: new Map(
      [...fullContent.lessonsByConcept].filter(([conceptId]) => ids.has(conceptId)),
    ),
  };
  const state = emptyState();
  state.studyCourseIds = ['ml-foundations'];
  state.mastery = [{ ...initialMastery('vectors', 'conceptual'), inferred: true }];
  const masteryByKey = new Map(
    state.mastery.map((record) => [masteryKey(record.conceptId, record.dimension), record]),
  );
  expect(
    [...ids].every((id) =>
      (conceptsById.get(id)?.prereqs ?? [])
        .filter((prerequisite) => prerequisite.strength === 'hard')
        .every((prerequisite) => prerequisiteMet(prerequisite.id, masteryByKey, [], rankedContent)),
    ),
  ).toBe(true);

  const plansByConcept = new Map(
    [...ids].map((conceptId) => [
      conceptId,
      planSession({ ...state, inProgressConceptId: conceptId }, rankedContent, now, 60),
    ]),
  );
  expect(
    [...plansByConcept].every(([conceptId, plan]) =>
      plan.activities.some(
        (activity) => activity.kind === 'learn' && activity.conceptId === conceptId,
      ),
    ),
  ).toBe(true);
  const plan = planSession(state, rankedContent, now, 60);
  const learnIds = plan.activities
    .filter((activity) => activity.kind === 'learn')
    .map((activity) => activity.conceptId);

  expect(conceptsById.get('derivatives')?.goal_weight).toBeGreaterThan(
    conceptsById.get('vectors')?.goal_weight ?? 0,
  );
  expect(learnIds).toEqual(['supervised-learning', 'vectors']);
  const score = (activity: PlannedActivity | undefined) => {
    if (!activity) throw new Error('Expected a planned lesson');
    const weighted = Object.entries(activity.reason.terms).reduce(
      (total, [term, value]) =>
        total + value * SCHEDULER_CONFIG.weights[term as keyof typeof SCHEDULER_CONFIG.weights],
      0,
    );
    return weighted / Math.sqrt(activity.plannedMinutes);
  };
  expect(
    score(
      plansByConcept
        .get('supervised-learning')
        ?.activities.find((activity) => activity.conceptId === 'supervised-learning'),
    ),
  ).toBeLessThan(
    score(
      plansByConcept
        .get('derivatives')
        ?.activities.find((activity) => activity.conceptId === 'derivatives'),
    ),
  );
});

test('outline positions place missing concepts last', async () => {
  const fullContent = await loadContent();
  expect(outlinePosition('vectors', fullContent)).toEqual([0, 2]);
  expect(compareOutlinePosition('vectors', 'not-in-outline', fullContent)).toBeLessThan(0);
});

test('a completed KP lesson satisfies a prerequisite despite introduced mastery', async () => {
  const fullContent = await loadContent();
  const masteryByKey = new Map([
    [
      masteryKey('supervised-learning', 'conceptual'),
      { ...initialMastery('supervised-learning', 'conceptual'), state: 'introduced' as const },
    ],
  ]);

  expect(
    prerequisiteMet(
      'supervised-learning',
      masteryByKey,
      [{ conceptId: 'supervised-learning', status: 'completed' }],
      fullContent,
    ),
  ).toBe(true);
});

test('stub concepts never satisfy a prerequisite', async () => {
  const fullContent = await loadContent();
  const source = required(fullContent.concepts[0], 'concept to mark as a stub');
  const contentWithStub = withStubConcept(fullContent, source.id);
  const stub = required(contentWithStub.conceptsById.get(source.id), 'stub concept');
  const masteryByKey = new Map([
    [
      masteryKey(stub.id, stub.dimensions[0] ?? 'conceptual'),
      { state: 'independent' as const, inferred: true },
    ],
  ]);

  expect(
    prerequisiteMet(
      stub.id,
      masteryByKey,
      [{ conceptId: stub.id, status: 'completed' }],
      contentWithStub,
    ),
  ).toBe(false);
});

test('an existing lesson run requires quiz completion regardless of assisted mastery', async () => {
  const fullContent = await loadContent();
  const masteryByKey = new Map([
    [
      masteryKey('supervised-learning', 'conceptual'),
      { ...initialMastery('supervised-learning', 'conceptual'), state: 'assisted' as const },
    ],
  ]);
  expect(
    prerequisiteMet(
      'supervised-learning',
      masteryByKey,
      [{ conceptId: 'supervised-learning', status: 'quiz' }],
      fullContent,
    ),
  ).toBe(false);
  expect(prerequisiteMet('supervised-learning', masteryByKey, [], fullContent)).toBe(true);
  expect(
    prerequisiteMet(
      'supervised-learning',
      masteryByKey,
      [{ conceptId: 'supervised-learning', status: 'completed' }],
      fullContent,
    ),
  ).toBe(true);
});

test('unfinished knowledge-point lessons are prioritized regardless of mastery, but completed ones are not relearned', () => {
  const concept = required(content.conceptsById.get('supervised-learning'), 'supervised-learning');
  const base = emptyState();
  base.mastery = [
    ...concept.dimensions.map((dimension) => ({
      ...initialMastery(concept.id, dimension),
      state: 'independent' as const,
    })),
    ...concept.prereqs
      .filter((prerequisite) => prerequisite.strength === 'hard')
      .flatMap((prerequisite) => {
        const requiredConcept = content.conceptsById.get(prerequisite.id);
        return (
          requiredConcept?.dimensions.map((dimension) => ({
            ...initialMastery(prerequisite.id, dimension),
            state: 'independent' as const,
          })) ?? []
        );
      }),
  ];
  for (const status of ['in_progress', 'needs_retry', 'quiz'] as const) {
    const state = {
      ...base,
      lessonRuns: [
        {
          conceptId: concept.id,
          status,
          ...(status === 'needs_retry' ? { retryAfter: new Date(now.getTime() - 1_000) } : {}),
        },
      ],
    };
    expect(
      planSession(state, content, now, 60).activities.find(
        (activity) => activity.conceptId === concept.id,
      )?.kind,
    ).toBe('learn');
  }
  expect(
    planSession(
      { ...base, lessonRuns: [{ conceptId: concept.id, status: 'completed' }] },
      content,
      now,
      60,
    ).activities.find((activity) => activity.conceptId === concept.id)?.kind,
  ).not.toBe('learn');
});

test('fresh lessons outrank retry-eligible lessons when only one lesson fits the budget', () => {
  const retryMinutes = required(courseContent.conceptsById.get('vectors'), 'vectors').est_minutes;
  const freshMinutes = required(
    courseContent.conceptsById.get('probability-basics'),
    'probability-basics',
  ).est_minutes;
  const oneLessonBudget = Math.max(retryMinutes, freshMinutes);
  expect(retryMinutes + freshMinutes).toBeGreaterThan(oneLessonBudget);

  const learned = planWithRetryAndFreshTopics(oneLessonBudget)
    .activities.filter((activity) => activity.kind === 'learn')
    .map((activity) => activity.conceptId);

  expect(learned).toEqual(['probability-basics']);
});

test('fresh and retry-eligible lessons are both selected when the budget fits two', () => {
  const retryMinutes = required(courseContent.conceptsById.get('vectors'), 'vectors').est_minutes;
  const freshMinutes = required(
    courseContent.conceptsById.get('probability-basics'),
    'probability-basics',
  ).est_minutes;

  const learned = planWithRetryAndFreshTopics(retryMinutes + freshMinutes)
    .activities.filter((activity) => activity.kind === 'learn')
    .map((activity) => activity.conceptId);

  expect(learned).toHaveLength(2);
  expect(learned).toEqual(expect.arrayContaining(['probability-basics', 'vectors']));
});

test('retry-eligible lessons are offered when no fresh topic is ready', () => {
  const retryMinutes = required(courseContent.conceptsById.get('vectors'), 'vectors').est_minutes;

  const learned = planWithRetryAndFreshTopics(retryMinutes, { freshTopicIds: [] })
    .activities.filter((activity) => activity.kind === 'learn')
    .map((activity) => activity.conceptId);

  expect(learned).toEqual(['vectors']);
});

test('retry-eligible lessons do not exceed the two-fresh-lesson cap', () => {
  const freshTopicIds = ['probability-basics', 'derivatives'];
  const lessonMinutes = [
    required(courseContent.conceptsById.get('vectors'), 'vectors').est_minutes,
    ...freshTopicIds.map(
      (conceptId) => required(courseContent.conceptsById.get(conceptId), conceptId).est_minutes,
    ),
  ];

  const learned = planWithRetryAndFreshTopics(
    lessonMinutes.reduce((sum, minutes) => sum + minutes),
    {
      freshTopicIds,
    },
  )
    .activities.filter((activity) => activity.kind === 'learn')
    .map((activity) => activity.conceptId);

  expect(learned).toHaveLength(2);
  expect(learned).toEqual(expect.arrayContaining(freshTopicIds));
  expect(learned).not.toContain('vectors');
});

test('a retry one day overdue waits behind two fresh lessons', () => {
  const freshTopicIds = ['probability-basics', 'derivatives'];
  const lessonMinutes = [
    required(courseContent.conceptsById.get('vectors'), 'vectors').est_minutes,
    ...freshTopicIds.map(
      (conceptId) => required(courseContent.conceptsById.get(conceptId), conceptId).est_minutes,
    ),
  ];

  const learned = planWithRetryAndFreshTopics(
    lessonMinutes.reduce((sum, minutes) => sum + minutes),
    {
      freshTopicIds,
      retryAfter: new Date(now.getTime() - 24 * 60 * 60 * 1_000),
    },
  )
    .activities.filter((activity) => activity.kind === 'learn')
    .map((activity) => activity.conceptId);

  expect(learned).toHaveLength(2);
  expect(learned).toEqual(expect.arrayContaining(freshTopicIds));
  expect(learned).not.toContain('vectors');
});

test('a retry two days overdue is selected before fresh lessons but respects the cap', () => {
  const freshTopicIds = ['probability-basics', 'derivatives'];
  const lessonMinutes = [
    required(courseContent.conceptsById.get('vectors'), 'vectors').est_minutes,
    ...freshTopicIds.map(
      (conceptId) => required(courseContent.conceptsById.get(conceptId), conceptId).est_minutes,
    ),
  ];

  const learned = planWithRetryAndFreshTopics(
    lessonMinutes.reduce((sum, minutes) => sum + minutes),
    {
      freshTopicIds,
      retryAfter: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1_000),
    },
  )
    .activities.filter((activity) => activity.kind === 'learn')
    .map((activity) => activity.conceptId);
  const freshLearnCount = learned.filter((conceptId) =>
    freshTopicIds.includes(conceptId ?? ''),
  ).length;

  expect(learned).toHaveLength(2);
  expect(learned).toContain('vectors');
  expect(freshLearnCount).toBe(1);
});

test('P9 schedules both stalled-lesson prerequisites before an unrelated overdue retry', () => {
  const courseId = 'ml-foundations';
  const stalled = 'gaussian-distribution';
  const overdue = 'train-test-split';
  const prerequisites = ['descriptive-statistics', 'probability-basics'];
  const state = studyState([courseId]);
  const course = required(courseContent.coursesById.get(courseId), courseId);
  state.lessonRuns = [...course.units.flatMap((unit) => unit.concepts)]
    .filter((id) => id !== stalled && id !== overdue)
    .map((conceptId) => ({ conceptId, status: 'completed' as const }));
  state.lessonRuns.push(
    { conceptId: stalled, status: 'needs_retry', retryAfter: now },
    {
      conceptId: overdue,
      status: 'needs_retry',
      retryAfter: new Date(now.getTime() - 3 * 86_400_000),
    },
  );
  state.remediationFlags = prerequisites.map((targetPrereqId) => ({
    conceptId: stalled,
    targetPrereqId,
    status: 'open',
  }));
  state.cards = prerequisites.map((conceptId) => ({
    conceptId,
    dimension: 'conceptual',
    dueAt: now.toISOString(),
  }));
  const tightPlan = planSession(state, courseContent, now, 20);
  expect(plannedReviewTopics(tightPlan, courseContent)).toEqual(
    expect.arrayContaining(prerequisites),
  );
  expect(tightPlan.activities.every(({ kind }) => kind === 'review')).toBe(true);

  const reviewMinutes = tightPlan.activities.reduce(
    (sum, activity) => sum + activity.plannedMinutes,
    0,
  );
  const plan = planSession(state, courseContent, now, 20 + reviewMinutes);
  expect(plan.activities.map(({ kind, conceptId }) => [kind, conceptId])).toEqual([
    ['review', null],
    ['learn', overdue],
  ]);
});

test('a focused overdue retry wins when the budget fits one lesson', () => {
  const retryConceptId = 'vectors';
  const inProgressConceptId = 'probability-basics';
  const budget = Math.max(
    required(courseContent.conceptsById.get(retryConceptId), retryConceptId).est_minutes,
    required(courseContent.conceptsById.get(inProgressConceptId), inProgressConceptId).est_minutes,
  );
  const plan = planWithRetryAndFreshTopics(budget, {
    freshTopicIds: [inProgressConceptId],
    retryConceptId,
    retryAfter: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1_000),
    inProgressConceptId,
    focusConceptId: retryConceptId,
  });
  const learned = plan.activities.filter((activity) => activity.kind === 'learn');

  expect(learned.map((activity) => activity.conceptId)).toContain(retryConceptId);
  expect(
    plan.activities.reduce((total, activity) => total + activity.plannedMinutes, 0),
  ).toBeLessThanOrEqual(budget);
});

test('a confusable retry is skipped when the fresh topic is selected', () => {
  const freshTopicId = 'supervised-learning';
  const retryConceptId = 'vectors';
  const budget =
    required(content.conceptsById.get(freshTopicId), freshTopicId).est_minutes +
    required(content.conceptsById.get(retryConceptId), retryConceptId).est_minutes;

  const learned = planWithRetryAndFreshTopics(budget, {
    courseId: 'fixture-course',
    freshTopicIds: [freshTopicId],
    retryConceptId,
    index: content,
    confusablePairs: [[retryConceptId, freshTopicId]],
  })
    .activities.filter((activity) => activity.kind === 'learn')
    .map((activity) => activity.conceptId);

  expect(learned).toEqual([freshTopicId]);
});

test('an overdue retry confusable with an in-progress resume is not offered', () => {
  const retryConceptId = 'vectors';
  const inProgressConceptId = 'supervised-learning';
  const budget =
    required(content.conceptsById.get(retryConceptId), retryConceptId).est_minutes +
    required(content.conceptsById.get(inProgressConceptId), inProgressConceptId).est_minutes;
  const learned = planWithRetryAndFreshTopics(budget, {
    courseId: 'fixture-course',
    freshTopicIds: [inProgressConceptId],
    retryConceptId,
    retryAfter: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1_000),
    inProgressConceptId,
    index: content,
    confusablePairs: [[retryConceptId, inProgressConceptId]],
  })
    .activities.filter((activity) => activity.kind === 'learn')
    .map((activity) => activity.conceptId);

  expect(learned).toEqual([inProgressConceptId]);
});

test('weekday plans avoid duplicate concepts, cap activities, and never add empty fillers', () => {
  const state = emptyState();
  state.cards = [{ conceptId: 'vectors', dimension: 'math', dueAt: '2026-01-14T11:00:00.000Z' }];
  state.mastery = [
    {
      ...initialMastery('vectors', 'math'),
      state: 'independent',
      provisional: true,
    },
  ];
  const plan = planSession(state, content, now, 90);
  const conceptIds = plan.activities
    .map((activity) => activity.conceptId)
    .filter((id): id is string => Boolean(id));

  expect(new Set(conceptIds).size).toBe(conceptIds.length);
  expect(plan.activities.length).toBeLessThanOrEqual(6);
  expect(
    plan.activities.every(
      (activity) => ['lab', 'paper'].includes(activity.kind) || activity.exerciseIds.length > 0,
    ),
  ).toBe(true);
});

test.each(['weekday', 'saturday', 'sunday', 'custom'] as const)(
  'the %s plan omits quick checks, standalone transfer, teachback, and reflection',
  (kind) => {
    const state = emptyState();
    state.mastery = [
      {
        ...initialMastery('vectors', 'math'),
        state: 'independent',
        provisional: true,
      },
    ];
    state.lessonRuns = [{ conceptId: 'linear-models', status: 'completed' }];
    state.cards = [{ conceptId: 'vectors', dimension: 'math', dueAt: now.toISOString() }];
    const plan = planSession(state, content, now, 300, kind);

    expect(
      plan.activities.some((activity) =>
        ['quick_check', 'transfer', 'teachback', 'reflect'].includes(activity.kind),
      ),
    ).toBe(false);
  },
);

test('a placed-out topic has no quick check candidate', () => {
  const state = emptyState();
  state.mastery = [
    { ...initialMastery('vectors', 'math'), state: 'independent', provisional: true },
  ];
  const plan = planSession(state, content, now, 60);
  expect(plan.activities.some((activity) => activity.kind === 'quick_check')).toBe(false);
});

test('Knowledgeable user skips mastered prerequisites', () => {
  const state = emptyState();
  const vectors = required(content.conceptsById.get('vectors'), 'vectors concept');
  state.mastery = vectors.dimensions.map((dimension) => ({
    ...initialMastery('vectors', dimension),
    state: 'retained',
  }));
  const plan = planSession(state, content, now, 60);
  expect(
    plan.activities.some(
      (activity) => activity.kind === 'learn' && activity.conceptId === 'vectors',
    ),
  ).toBe(false);
  expect(
    plan.activities.some(
      (activity) => activity.kind === 'learn' && activity.conceptId === 'derivatives',
    ),
  ).toBe(true);
});

test('Scheduler never assigns lessons or practice to stub concepts', () => {
  const contentWithStub = withStubConcept(content, 'matrix-products');
  const stub = required(contentWithStub.conceptsById.get('matrix-products'), 'stub concept');
  const coreExercise = required(
    content.exercisesByConcept.get('vectors')?.find((exercise) => exercise.role === 'core'),
    'core exercise',
  );
  const stubExercise = {
    ...coreExercise,
    id: 'matrix-products-core',
    concept: stub.id,
  };
  const schedulerContent = {
    ...contentWithStub,
    exercises: [...contentWithStub.exercises, stubExercise],
    exercisesByConcept: new Map(contentWithStub.exercisesByConcept).set(stub.id, [stubExercise]),
    exercisesById: new Map(contentWithStub.exercisesById).set(stubExercise.id, stubExercise),
  };
  const state = emptyState();
  const prerequisite = required(content.conceptsById.get('linear-algebra'), 'stub prerequisite');
  state.mastery = prerequisite.dimensions.map((dimension) => ({
    ...initialMastery(prerequisite.id, dimension),
    state: 'retained',
  }));
  state.inProgressConceptId = stub.id;

  const plan = planSession(state, schedulerContent, now, 60);

  expect(
    plan.activities.some(
      (activity) =>
        activity.conceptId === stub.id &&
        (activity.kind === 'learn' || activity.kind === 'practice'),
    ),
  ).toBe(false);
});

test.each([
  { sessionKind: 'weekday' as const, budget: 60 },
  { sessionKind: 'saturday' as const, budget: 300 },
  { sessionKind: 'sunday' as const, budget: 60 },
])(
  'open remediation flags schedule the prerequisite review and hold the lesson on $sessionKind',
  ({ sessionKind, budget }) => {
    const state = emptyState();
    const course = required(content.coursesById.get('fixture-course'), 'fixture course');
    const courseConceptIds = new Set([
      ...course.units.flatMap((unit) => unit.concepts),
      ...courseFoundationIds(content, course.id),
    ]);
    state.mastery = [...courseConceptIds].flatMap((conceptId) => {
      const concept = content.conceptsById.get(conceptId);
      return (
        concept?.dimensions.map((dimension) => ({
          ...initialMastery(conceptId, dimension),
          state: 'retained' as const,
        })) ?? []
      );
    });
    const prerequisiteRuns = [...hardPrerequisiteAncestors(content, 'gradient-descent')].map(
      (conceptId) => ({ conceptId, status: 'completed' as const }),
    );
    state.lessonRuns = [
      ...prerequisiteRuns,
      {
        conceptId: 'gradient-descent',
        status: 'needs_retry',
        retryAfter: new Date(now.getTime() - 1_000),
      },
    ];
    state.remediationFlags = [{ conceptId: 'gradient-descent', targetPrereqId: 'gradients' }];
    const prereqDimension = required(content.conceptsById.get('gradients'), 'gradients')
      .dimensions[0];
    if (!prereqDimension) throw new Error('Missing gradients dimension');
    state.cards = [
      {
        conceptId: 'gradients',
        dimension: prereqDimension,
        dueAt: new Date(now.getTime() + 10 * 24 * 60 * 60 * 1_000).toISOString(),
      },
    ];
    const plan = planSession(state, content, now, budget, sessionKind);
    const review = plan.activities.find(
      (activity) => activity.kind === 'review' && activity.conceptId === 'gradients',
    );
    expect(review?.reason.summary).toBe(
      `Review ${content.conceptsById.get('gradients')?.title} before retrying ${content.conceptsById.get('gradient-descent')?.title}`,
    );
    expect(
      plan.activities.some(
        (activity) => activity.kind === 'learn' && activity.conceptId === 'gradient-descent',
      ),
    ).toBe(false);

    state.remediationFlags = [];
    expect(
      planSession(state, content, now, budget, sessionKind).activities.some(
        (activity) => activity.kind === 'learn' && activity.conceptId === 'gradient-descent',
      ),
    ).toBe(true);
  },
);

test('remediation reviews outrank competing due reviews when the budget fits one', () => {
  const state = studyState(['fixture-course']);
  const course = required(content.coursesById.get('fixture-course'), 'fixture-course');
  state.lessonRuns = [
    ...course.units.flatMap((unit) => unit.concepts),
    ...courseFoundationIds(content, 'fixture-course'),
  ]
    .filter((conceptId) => conceptId !== 'gradient-descent')
    .map((conceptId) => ({ conceptId, status: 'completed' as const }));
  state.lessonRuns = [
    ...state.lessonRuns,
    {
      conceptId: 'gradient-descent',
      status: 'needs_retry',
      retryAfter: new Date(now.getTime() - 1_000),
    },
  ];
  state.remediationFlags = [{ conceptId: 'gradient-descent', targetPrereqId: 'gradients' }];
  state.cards = ['gradients', 'supervised-learning'].map((conceptId) => {
    const dimension = required(content.conceptsById.get(conceptId), conceptId).dimensions[0];
    if (!dimension) throw new Error(`Missing ${conceptId} dimension`);
    return {
      conceptId,
      dimension,
      dueAt:
        conceptId === 'gradients'
          ? new Date(now.getTime() + 10 * 24 * 60 * 60 * 1_000).toISOString()
          : now.toISOString(),
    };
  });

  const generousPlan = planSession(state, content, now, 600);
  const minutesByConcept = new Map<string, number>();
  for (const activity of generousPlan.activities) {
    if (activity.kind !== 'review') continue;
    for (const exerciseId of activity.exerciseIds) {
      const exercise = content.exercisesById.get(exerciseId);
      if (!exercise) continue;
      minutesByConcept.set(
        exercise.concept,
        (minutesByConcept.get(exercise.concept) ?? 0) + exercise.est_minutes,
      );
    }
  }
  const remediationMinutes = minutesByConcept.get('gradients') ?? 0;
  const competingMinutes = minutesByConcept.get('supervised-learning') ?? 0;
  const oneReviewBudget = Math.max(remediationMinutes, competingMinutes);
  expect(remediationMinutes).toBeGreaterThan(0);
  expect(competingMinutes).toBeGreaterThan(0);
  expect(remediationMinutes + competingMinutes).toBeGreaterThan(oneReviewBudget);

  const plan = planSession(state, content, now, oneReviewBudget);
  const selectedReviewConcepts = new Set(
    plan.activities
      .filter((activity) => activity.kind === 'review')
      .flatMap((activity) =>
        activity.exerciseIds.flatMap((exerciseId) => {
          const conceptId = content.exercisesById.get(exerciseId)?.concept;
          return conceptId ? [conceptId] : [];
        }),
      ),
  );
  expect(selectedReviewConcepts).toEqual(new Set(['gradients']));
});

test('a needs-retry lesson before retryAfter is not a candidate', () => {
  const state = emptyState();
  state.lessonRuns = [
    {
      conceptId: 'supervised-learning',
      status: 'needs_retry',
      retryAfter: new Date(now.getTime() + 60_000),
    },
  ];
  expect(
    planSession(state, content, now, 60).activities.some(
      (activity) => activity.conceptId === 'supervised-learning',
    ),
  ).toBe(false);
});

test('Independent success outranks hinted success', () => {
  const independent = calculateCredit({
    correct: 1,
    hintsUsed: 0,
    attemptNo: 1,
    gradedBy: 'deterministic',
  });
  const hinted = calculateCredit({
    correct: 1,
    hintsUsed: 2,
    attemptNo: 1,
    gradedBy: 'deterministic',
  });
  expect(independent).toBeGreaterThan(hinted);
});

test('Overdue reviews are scheduled', () => {
  const state = emptyState();
  state.cards = [
    {
      conceptId: 'vectors',
      dimension: 'math',
      dueAt: '2026-01-13T00:00:00.000Z',
      retrievability: 0.7,
    },
  ];
  const review = planSession(state, content, now, 60).activities.find(
    (activity) => activity.kind === 'review',
  );
  expect(review).toBeDefined();
  expect(review?.reason.summary).toContain('Due since 13 Jan 2026');
  expect(review?.reason.summary).toContain('~70% recall');
});

test('a Good-credited lesson covers its due prerequisite, which is due again if uncompleted', () => {
  const schedulerContent = schedulerContentWithTopics(
    { 'fixture-course': ['linear-models'] },
    content,
  );
  const state = studyState(['fixture-course'], schedulerContent);
  const reviewedAt = new Date('2025-12-01T12:00:00.000Z');
  const dueAt = new Date('2026-01-14T00:00:00.000Z');
  const fsrsCard = {
    ...scheduleReview(newReviewCard(reviewedAt), reviewedAt, Rating.Good, 'UTC', false).card,
    state: State.Review,
    stability: 12,
    due: dueAt,
  };
  state.cards = [
    {
      conceptId: 'vectors',
      dimension: 'math',
      dueAt: dueAt.toISOString(),
      retrievability: 0.5,
      fsrs: fsrsCard,
    },
  ];

  expect(dueTopicsCoveredBy('linear-models', state, schedulerContent, now)).toContain('vectors');
  const slowState = { ...state, topicSpeeds: { vectors: 0.99 } };
  expect(dueTopicsCoveredBy('linear-models', slowState, schedulerContent, now)).not.toContain(
    'vectors',
  );
  expect(learnLookAheadScore('linear-models', slowState, schedulerContent, now)).toBe(0);
  const explanations = explainReviewSelection(state, schedulerContent, now, 60);
  expect(explanations).toContainEqual(
    expect.objectContaining({
      conceptId: 'vectors',
      result: 'covered',
      coveringConceptId: 'linear-models',
    }),
  );
  const tomorrow = new Date('2026-01-15T12:00:00.000Z');
  const nextDayPlan = planSession(
    state,
    schedulerContent,
    tomorrow,
    60,
    'weekday',
    new Set(['linear-models']),
  );
  expect(
    nextDayPlan.activities.some(
      (activity) =>
        activity.kind === 'review' &&
        activity.exerciseIds.some(
          (exerciseId) => schedulerContent.exercisesById.get(exerciseId)?.concept === 'vectors',
        ),
    ),
  ).toBe(true);

  const remediationState = {
    ...state,
    remediationFlags: [
      { conceptId: 'linear-models', targetPrereqId: 'vectors', status: 'open' as const },
    ],
    lessonRuns: [{ conceptId: 'linear-models', status: 'needs_retry' as const }],
  };
  const remediationTrace = explainReviewSelection(remediationState, schedulerContent, now, 60);
  expect(remediationTrace.find((item) => item.conceptId === 'vectors')?.result).not.toBe('covered');
});

test('a low-credit review does not suppress coverage by a selected lesson', () => {
  const topicsContent = schedulerContentWithTopics(
    { 'deep-learning': ['backpropagation'] },
    courseContent,
  );
  const concepts = topicsContent.concepts.map((concept) =>
    concept.id === 'backpropagation'
      ? { ...concept, encompassings: [{ id: 'derivatives', weight: 1 }] }
      : concept,
  );
  const schedulerContent: ContentIndex = {
    ...topicsContent,
    concepts,
    conceptsById: new Map(concepts.map((concept) => [concept.id, concept])),
  };
  const state = studyState(['deep-learning'], schedulerContent);
  state.mastery = schedulerContent.concepts
    .filter((concept) => concept.id !== 'backpropagation')
    .flatMap((concept) =>
      concept.dimensions.map((dimension) => ({
        ...initialMastery(concept.id, dimension),
        state: 'independent' as const,
      })),
    );
  const reviewedAt = new Date('2025-12-01T12:00:00.000Z');
  const dueAt = new Date('2026-01-14T00:00:00.000Z');
  const fsrsCard = {
    ...scheduleReview(newReviewCard(reviewedAt), reviewedAt, Rating.Good, 'UTC', false).card,
    state: State.Review,
    stability: 12,
    due: dueAt,
  };
  state.cards = [
    {
      conceptId: 'derivatives',
      dimension: 'math',
      dueAt: dueAt.toISOString(),
      retrievability: 0.5,
      fsrs: fsrsCard,
    },
  ];
  state.completedReviewRatingsToday = [{ conceptId: 'gradient-descent', rating: Rating.Again }];

  expect(dueTopicsCoveredBy('gradient-descent', state, schedulerContent, now)).toContain(
    'derivatives',
  );
  const excludedLearnConcepts = new Set(
    schedulerContent.concepts
      .filter((concept) => concept.id !== 'backpropagation')
      .map((concept) => concept.id),
  );
  const plan = planSession(state, schedulerContent, now, 120, 'weekday', excludedLearnConcepts);
  expect(plan.activities).toContainEqual(
    expect.objectContaining({ kind: 'learn', conceptId: 'backpropagation' }),
  );
  expect(plannedReviewTopics(plan, schedulerContent)).not.toContain('derivatives');
  expect(explainReviewSelection(state, schedulerContent, now, 120)).toContainEqual(
    expect.objectContaining({
      conceptId: 'derivatives',
      result: 'covered',
      coveringConceptId: 'backpropagation',
    }),
  );
});

test('a due covering review replaces an overdue review that it covers', () => {
  const state = studyState(['maths-for-ml'], courseContent);
  state.activeCourseId = 'maths-for-ml';
  const reviewedAt = new Date('2025-12-01T12:00:00.000Z');
  const overdueAt = new Date('2026-01-12T00:00:00.000Z');
  const fsrsCard = {
    ...scheduleReview(newReviewCard(reviewedAt), reviewedAt, Rating.Good, 'UTC', false).card,
    state: State.Review,
    stability: 12,
    due: overdueAt,
  };
  state.cards = [
    {
      conceptId: 'dot-product',
      dimension: 'math',
      dueAt: overdueAt.toISOString(),
      retrievability: 0.5,
      fsrs: fsrsCard,
    },
    {
      conceptId: 'matrices',
      dimension: 'math',
      dueAt: now.toISOString(),
      retrievability: 0.7,
    },
  ];
  const excludedLearnConcepts = new Set(courseContent.concepts.map((concept) => concept.id));

  expect(dueTopicsCoveredBy('matrices', state, courseContent, now)).toContain('dot-product');
  const plan = planSession(state, courseContent, now, 200, 'weekday', excludedLearnConcepts);

  expect(plannedReviewTopics(plan, courseContent)).toEqual(['matrices']);
  expect(explainReviewSelection(state, courseContent, now, 200)).toContainEqual(
    expect.objectContaining({
      conceptId: 'dot-product',
      result: 'covered',
      coveringConceptId: 'matrices',
    }),
  );
});

test('compression refills a due review after dropping a covered review frees its budget', () => {
  const fixture = reviewQueueFixture(4, 4, 6);
  const coveredReview = required(fixture.topicIds[0], 'covered review topic');
  const coveringReview = required(fixture.topicIds[1], 'covering review topic');
  const refillReview = required(fixture.topicIds[2], 'refill review topic');
  const newlyCoveredReview = required(fixture.topicIds[3], 'newly covered review topic');
  const concepts = fixture.index.concepts.map((concept) => {
    if (concept.id === coveringReview) {
      return { ...concept, encompassings: [{ id: coveredReview, weight: 1 }] };
    }
    if (concept.id === refillReview) {
      return { ...concept, encompassings: [{ id: newlyCoveredReview, weight: 1 }] };
    }
    return concept;
  });
  const index: ContentIndex = {
    ...fixture.index,
    concepts,
    conceptsById: new Map(concepts.map((concept) => [concept.id, concept])),
  };
  const state = emptyState();
  state.activeCourseId = 'fixture-course';
  state.studyCourseIds = ['fixture-course'];
  state.mastery = fixture.topicIds.map((conceptId) => ({
    ...initialMastery(conceptId, 'math'),
    state: 'independent' as const,
  }));
  const dueAt = [
    new Date(now.getTime() - 5 * 86_400_000),
    new Date(now.getTime() - 4 * 86_400_000),
    new Date(now.getTime() - 3 * 86_400_000),
    new Date(now.getTime() - 2 * 86_400_000),
  ];
  const reviewedAt = new Date('2025-12-01T12:00:00.000Z');
  state.cards = fixture.topicIds.map((conceptId, index) => ({
    conceptId,
    dimension: 'math',
    dueAt: required(dueAt[index], `${conceptId} due date`).toISOString(),
    retrievability: 0.5,
    fsrs: {
      ...scheduleReview(newReviewCard(reviewedAt), reviewedAt, Rating.Good, 'UTC', false).card,
      state: State.Review,
      stability: 12,
      due: dueAt[index],
    },
  }));

  expect(dueTopicsCoveredBy(coveringReview, state, index, now)).toContain(coveredReview);
  const plan = planSession(state, index, now, 36);
  const reviewTopics = plannedReviewTopics(plan, index);
  const trace = explainReviewSelection(state, index, now, 36);

  expect(reviewTopics).toEqual(expect.arrayContaining([coveringReview, refillReview]));
  expect(reviewTopics).toHaveLength(2);
  expect(trace.find((result) => result.conceptId === coveredReview)).toEqual(
    expect.objectContaining({
      result: 'covered',
      coveringConceptId: coveringReview,
    }),
  );
  expect(trace.find((result) => result.conceptId === refillReview)?.result).toBe(
    'selected:overdue',
  );
  expect(trace.find((result) => result.conceptId === newlyCoveredReview)).toEqual(
    expect.objectContaining({
      result: 'covered',
      coveringConceptId: refillReview,
    }),
  );
});

test('a covered remediation review remains selected', () => {
  const schedulerContent = schedulerContentWithTopics(
    { 'fixture-course': ['linear-models'] },
    content,
  );
  const state = studyState(['fixture-course'], schedulerContent);
  const reviewedAt = new Date('2025-12-01T12:00:00.000Z');
  const dueAt = new Date('2026-01-14T00:00:00.000Z');
  const fsrsCard = {
    ...scheduleReview(newReviewCard(reviewedAt), reviewedAt, Rating.Good, 'UTC', false).card,
    state: State.Review,
    stability: 12,
    due: dueAt,
  };
  state.cards = [
    {
      conceptId: 'vectors',
      dimension: 'math',
      dueAt: dueAt.toISOString(),
      retrievability: 0.5,
      fsrs: fsrsCard,
    },
    {
      conceptId: 'linear-models',
      dimension: 'math',
      dueAt: dueAt.toISOString(),
      retrievability: 0.5,
      fsrs: fsrsCard,
    },
  ];
  state.remediationFlags = [
    { conceptId: 'linear-models', targetPrereqId: 'vectors', status: 'open' },
  ];
  state.lessonRuns = [{ conceptId: 'linear-models', status: 'needs_retry' }];
  const excludedLearnConcepts = new Set(schedulerContent.concepts.map((concept) => concept.id));

  const plan = planSession(state, schedulerContent, now, 120, 'weekday', excludedLearnConcepts);
  const reviewTopics = plannedReviewTopics(plan, schedulerContent);

  expect(reviewTopics).toEqual(expect.arrayContaining(['vectors', 'linear-models']));
  expect(reviewTopics).toHaveLength(2);
  expect(
    explainReviewSelection(state, schedulerContent, now, 120).find(
      (result) => result.conceptId === 'vectors',
    )?.result,
  ).not.toBe('covered');
});

test('fractional positive credit leaves a due-today card uncovered when it remains due today', () => {
  const concepts = content.concepts.map((concept) =>
    concept.id === 'linear-models'
      ? { ...concept, encompassings: [{ id: 'vectors', weight: 0.01 }] }
      : concept,
  );
  const index: ContentIndex = {
    ...content,
    concepts,
    conceptsById: new Map(concepts.map((concept) => [concept.id, concept])),
  };
  const state = studyState(['fixture-course'], index);
  const reviewedAt = new Date('2026-01-14T12:00:00.000Z');
  const dueAt = new Date('2026-01-14T12:00:00.000Z');
  const fsrsCard = {
    ...scheduleReview(newReviewCard(reviewedAt), reviewedAt, Rating.Good, 'UTC', false).card,
    state: State.Review,
    stability: 12,
    due: dueAt,
  };
  state.cards = [
    {
      conceptId: 'vectors',
      dimension: 'math',
      dueAt: dueAt.toISOString(),
      fsrs: fsrsCard,
    },
  ];

  expect(dueTopicsCoveredBy('linear-models', state, index, now)).not.toContain('vectors');
});

test('a not-due advanced review replaces two due ancestor reviews', () => {
  const advanced = courseContent.concepts.find(
    (concept) => concept.prereqs.filter((item) => item.strength === 'hard').length >= 2,
  );
  if (!advanced) throw new Error('Expected a concept with two hard prerequisites');
  const dueConceptIds = advanced.prereqs
    .filter((item) => item.strength === 'hard')
    .slice(0, 2)
    .map((item) => item.id);
  const concepts = courseContent.concepts.map((concept) =>
    concept.id === advanced.id
      ? {
          ...concept,
          encompassings: dueConceptIds.map((id) => ({ id, weight: 1 })),
        }
      : concept,
  );
  const indexedContent: ContentIndex = {
    ...courseContent,
    concepts,
    conceptsById: new Map(concepts.map((concept) => [concept.id, concept])),
  };
  const schedulerContent = schedulerContentWithTopics(
    { 'maths-for-ml': [advanced.id] },
    indexedContent,
  );
  const state = studyState(['maths-for-ml'], schedulerContent);
  const reviewedAt = new Date('2025-12-01T12:00:00.000Z');
  const dueAt = new Date('2026-01-14T00:00:00.000Z');
  const fsrsForDue = {
    ...scheduleReview(newReviewCard(reviewedAt), reviewedAt, Rating.Good, 'UTC', false).card,
    state: State.Review,
    stability: 12,
    due: dueAt,
  };
  state.cards = [
    ...dueConceptIds.map((conceptId) => ({
      conceptId,
      dimension: 'math' as const,
      dueAt: dueAt.toISOString(),
      retrievability: 0.5,
      fsrs: fsrsForDue,
    })),
    {
      conceptId: advanced.id,
      dimension: 'math' as const,
      dueAt: '2026-02-01T00:00:00.000Z',
      retrievability: 0.9,
      fsrs: {
        ...fsrsForDue,
        due: new Date('2026-02-01T00:00:00.000Z'),
      },
    },
  ];
  const excluded = new Set([advanced.id, ...courseFoundationIds(schedulerContent, 'maths-for-ml')]);
  const plan = planSession(state, schedulerContent, now, 60, 'weekday', excluded);
  const reviewedConceptIds = new Set(
    plan.activities
      .filter((activity) => activity.kind === 'review')
      .flatMap((activity) =>
        activity.exerciseIds.flatMap((exerciseId) => {
          const conceptId = schedulerContent.exercisesById.get(exerciseId)?.concept;
          return conceptId ? [conceptId] : [];
        }),
      ),
  );
  expect(reviewedConceptIds.has(advanced.id)).toBe(true);
  for (const dueConceptId of dueConceptIds) {
    expect(reviewedConceptIds.has(dueConceptId)).toBe(false);
  }
});

test('focus mode keeps coverage from a selected not-due review', () => {
  const advanced = courseContent.concepts.find(
    (concept) => concept.prereqs.filter((item) => item.strength === 'hard').length >= 2,
  );
  if (!advanced) throw new Error('Expected a concept with two hard prerequisites');
  const dueConceptIds = advanced.prereqs
    .filter((item) => item.strength === 'hard')
    .slice(0, 2)
    .map((item) => item.id);
  const focusedConceptId = courseContent.concepts.find(
    (concept) => concept.id !== advanced.id && !dueConceptIds.includes(concept.id),
  )?.id;
  if (!focusedConceptId) throw new Error('Expected an unrelated focus concept');
  const concepts = courseContent.concepts.map((concept) =>
    concept.id === advanced.id
      ? {
          ...concept,
          encompassings: dueConceptIds.map((id) => ({ id, weight: 1 })),
        }
      : concept,
  );
  const indexedContent: ContentIndex = {
    ...courseContent,
    concepts,
    conceptsById: new Map(concepts.map((concept) => [concept.id, concept])),
  };
  const schedulerContent = schedulerContentWithTopics(
    { 'maths-for-ml': [advanced.id] },
    indexedContent,
  );
  const state = studyState(['maths-for-ml'], schedulerContent);
  state.inProgressConceptId = focusedConceptId;
  const reviewedAt = new Date('2025-12-01T12:00:00.000Z');
  const dueAt = new Date('2026-01-14T00:00:00.000Z');
  const fsrsForDue = {
    ...scheduleReview(newReviewCard(reviewedAt), reviewedAt, Rating.Good, 'UTC', false).card,
    state: State.Review,
    stability: 12,
    due: dueAt,
  };
  state.cards = [
    ...dueConceptIds.map((conceptId) => ({
      conceptId,
      dimension: 'math' as const,
      dueAt: dueAt.toISOString(),
      retrievability: 0.5,
      fsrs: fsrsForDue,
    })),
    {
      conceptId: advanced.id,
      dimension: 'math' as const,
      dueAt: '2026-02-01T00:00:00.000Z',
      retrievability: 0.9,
      fsrs: {
        ...fsrsForDue,
        due: new Date('2026-02-01T00:00:00.000Z'),
      },
    },
  ];
  const excluded = new Set([
    advanced.id,
    focusedConceptId,
    ...courseFoundationIds(schedulerContent, 'maths-for-ml'),
  ]);
  const plan = planSession(state, schedulerContent, now, 60, 'weekday', excluded);
  const reviewedConceptIds = new Set(
    plan.activities
      .filter((activity) => activity.kind === 'review')
      .flatMap((activity) =>
        activity.exerciseIds.flatMap((exerciseId) => {
          const conceptId = schedulerContent.exercisesById.get(exerciseId)?.concept;
          return conceptId ? [conceptId] : [];
        }),
      ),
  );

  expect(reviewedConceptIds.has(advanced.id)).toBe(true);
  for (const dueConceptId of dueConceptIds) {
    expect(reviewedConceptIds.has(dueConceptId)).toBe(false);
  }
});

test('lesson look-ahead favors coverage of a weaker ancestor', () => {
  const concepts = content.concepts.map((concept) =>
    concept.id === 'linear-models'
      ? { ...concept, encompassings: [{ id: 'vectors', weight: 1 }] }
      : concept,
  );
  const index: ContentIndex = {
    ...content,
    concepts,
    conceptsById: new Map(concepts.map((concept) => [concept.id, concept])),
  };
  const reviewedAt = new Date('2025-12-01T12:00:00.000Z');
  const fsrsCard = {
    ...scheduleReview(newReviewCard(reviewedAt), reviewedAt, Rating.Good, 'UTC', false).card,
    state: State.Review,
    stability: 12,
    due: new Date('2026-02-01T00:00:00.000Z'),
  };
  const state = {
    ...emptyState(),
    cards: [
      {
        conceptId: 'vectors',
        dimension: 'math' as const,
        dueAt: '2026-02-01T00:00:00.000Z',
        retrievability: 0.1,
        fsrs: fsrsCard,
      },
    ],
  };
  expect(learnLookAheadScore('linear-models', state, index, now)).toBeGreaterThan(
    learnLookAheadScore('supervised-learning', state, index, now),
  );
});

test('neutral lesson look-ahead preserves credit for a prerequisite already scheduled far ahead', () => {
  const concepts = content.concepts.map((concept) =>
    concept.id === 'linear-models'
      ? { ...concept, encompassings: [{ id: 'vectors', weight: 1 }] }
      : concept,
  );
  const index = { ...content, concepts, conceptsById: new Map(concepts.map((c) => [c.id, c])) };
  const reviewedAt = new Date('2025-12-01T12:00:00.000Z');
  const due = new Date('2026-05-01T00:00:00.000Z');
  const prior = scheduleReview(newReviewCard(reviewedAt), reviewedAt, Rating.Good, 'UTC', false);
  const fsrs = { ...prior.card, state: State.Review, stability: 12, due };
  const state: SchedulerState = {
    ...emptyState(),
    cards: [
      {
        conceptId: 'vectors',
        dimension: 'math',
        dueAt: due.toISOString(),
        retrievability: 0.1,
        fsrs,
      },
    ],
  };
  expect(+scheduleReview(fsrs, now, Rating.Good, 'UTC', false).card.due).toBeLessThan(+due);
  expect(learnLookAheadScore('linear-models', state, index, now)).toBeGreaterThan(
    learnLookAheadScore('supervised-learning', state, index, now),
  );
});

test('three due topics from two courses become one interleaved mixed review', () => {
  const reviews = [
    reviewCandidate('vectors', 'fixture-course', 9, ['v1', 'v2', 'v3']),
    reviewCandidate('derivatives', 'fixture-course', 8, ['d1', 'd2', 'd3']),
    reviewCandidate('switching-topic', 'fixture-switching-course', 7, ['s1', 's2', 's3']),
  ];

  const [mixed] = mixReviewActivities(reviews, content);

  expect(mixed?.activity).toMatchObject({
    kind: 'review',
    conceptId: null,
    exerciseIds: ['v1', 's1', 'd1', 'v2', 's2', 'd2', 'v3', 's3', 'd3'],
    plannedMinutes: 18,
    reason: {
      summary: 'Mixed review: Vectors, Switching topic, Derivatives.',
      terms: { review: 9 },
    },
  });
});

test('mixed reviews keep the first remediation reason summary', () => {
  const reviews = [
    reviewCandidate('vectors', 'fixture-course', 9),
    reviewCandidate('derivatives', 'fixture-course', 8),
    reviewCandidate('switching-topic', 'fixture-course', 7),
  ];
  const firstRemedialReview = reviews[1];
  const secondRemedialReview = reviews[2];
  if (!firstRemedialReview || !secondRemedialReview) {
    throw new Error('Expected three mixed-review candidates');
  }
  firstRemedialReview.activity.reason.summary =
    'Review Derivatives before retrying Gradient descent';
  secondRemedialReview.activity.reason.summary =
    'Review Switching topic before retrying Gradient descent';

  const [mixed] = mixReviewActivities(reviews, content);

  expect(mixed?.activity.reason.summary).toBe(
    'Review Derivatives before retrying Gradient descent',
  );
});

test('one selected due topic stays a single-topic review', () => {
  const onlyReview = reviewCandidate('vectors', 'fixture-course', 4);
  const [result] = mixReviewActivities([onlyReview], content);
  expect(result).toBe(onlyReview);
  expect(result?.activity.conceptId).toBe('vectors');
});

test('a review alongside a lesson of the same concept stays separate', () => {
  const learn: Candidate = {
    ...reviewCandidate('vectors', 'fixture-course', 1, ['learn']),
    activity: {
      kind: 'learn',
      conceptId: 'vectors',
      exerciseIds: ['learn'],
      plannedMinutes: 5,
      reason: reviewCandidate('vectors', 'fixture-course', 1).activity.reason,
    },
  };
  const sameConceptReview = reviewCandidate('vectors', 'fixture-course', 10, ['vr']);
  const otherReviews = [
    reviewCandidate('derivatives', 'fixture-course', 8, ['d1', 'd2']),
    reviewCandidate('switching-topic', 'fixture-switching-course', 7, ['s1', 's2']),
  ];

  const result = mixReviewActivities([learn, sameConceptReview, ...otherReviews], content);

  expect(result[0]).toBe(learn);
  expect(result).toContain(sameConceptReview);
  expect(result.filter((candidate) => candidate.activity.kind === 'review')).toHaveLength(2);
  expect(result.find((candidate) => candidate.activity.kind === 'review')?.activity.conceptId).toBe(
    'vectors',
  );
  expect(
    result.find((candidate) => candidate.activity.conceptId === null)?.activity.exerciseIds,
  ).toEqual(['d1', 's1', 'd2', 's2']);
});

test('four due topics spread into two mixed reviews of two topics each', () => {
  const reviews = [
    reviewCandidate('vectors', 'fixture-course', 9),
    reviewCandidate('derivatives', 'fixture-course', 8),
    reviewCandidate('switching-topic', 'fixture-switching-course', 7),
    reviewCandidate('linear-models', 'fixture-switching-course', 6),
  ];

  const result = mixReviewActivities(reviews, content);

  expect(result).toHaveLength(2);
  expect(result.every((candidate) => candidate.activity.conceptId === null)).toBe(true);
  expect(result.map((candidate) => candidate.activity.exerciseIds)).toEqual([
    [
      'vectors-1',
      'switching-topic-1',
      'vectors-2',
      'switching-topic-2',
      'vectors-3',
      'switching-topic-3',
    ],
    [
      'derivatives-1',
      'linear-models-1',
      'derivatives-2',
      'linear-models-2',
      'derivatives-3',
      'linear-models-3',
    ],
  ]);
});

test('a due review remains planned on the day of an ungraded attempt', () => {
  const state = emptyState();
  state.timezone = 'UTC';
  state.cards = [
    {
      conceptId: 'vectors',
      dimension: 'math',
      dueAt: '2026-01-13T00:00:00.000Z',
      retrievability: 0.7,
    },
  ];
  state.recentAttempts = [
    {
      conceptId: 'vectors',
      exerciseId: 'vectors-magnitude',
      dimension: 'math',
      correct: 1,
      itemRole: 'core',
      createdAt: '2026-01-13T11:30:00.000Z',
    },
  ];

  const sameDayPlan = planSession(state, content, new Date('2026-01-13T12:00:00.000Z'), 60);
  expect(
    sameDayPlan.activities.some(
      (activity) => activity.kind === 'review' && activity.conceptId === 'vectors',
    ),
  ).toBe(true);

  const nextDayPlan = planSession(state, content, new Date('2026-01-14T00:30:00.000Z'), 60);
  expect(
    nextDayPlan.activities.some(
      (activity) => activity.kind === 'review' && activity.conceptId === 'vectors',
    ),
  ).toBe(true);
});

test('a prior-day London attempt does not suppress a review after local midnight', () => {
  const state = emptyState();
  state.timezone = 'Europe/London';
  state.cards = [
    {
      conceptId: 'vectors',
      dimension: 'math',
      dueAt: '2026-03-29T20:00:00.000Z',
      retrievability: 0.7,
    },
  ];
  state.recentAttempts = [
    {
      conceptId: 'vectors',
      exerciseId: 'vectors-magnitude',
      dimension: 'math',
      correct: 1,
      itemRole: 'core',
      createdAt: '2026-03-29T22:30:00.000Z',
    },
  ];

  const plan = planSession(state, content, new Date('2026-03-29T23:30:00.000Z'), 60);
  expect(
    plan.activities.some(
      (activity) => activity.kind === 'review' && activity.conceptId === 'vectors',
    ),
  ).toBe(true);
});

test('due review prefers a fresh practice exercise over a recent review exercise', () => {
  const vectorExercises = content.exercisesByConcept.get('vectors') ?? [];
  const reviewExercise = required(
    vectorExercises.find((exercise) => exercise.id === 'vectors-magnitude'),
    'vectors-magnitude exercise',
  );
  const practiceExercise = required(
    vectorExercises.find((exercise) => exercise.id === 'vectors-fixture-practice-1'),
    'vectors-fixture-practice-1 exercise',
  );
  const exercisesByConcept = new Map(content.exercisesByConcept);
  exercisesByConcept.set('vectors', [
    { ...reviewExercise, role: 'review' as const },
    { ...practiceExercise, role: 'practice' as const },
  ]);
  const reviewContent: ContentIndex = { ...content, exercisesByConcept };
  const state = emptyState();
  state.cards = [
    {
      conceptId: 'vectors',
      dimension: 'math',
      dueAt: '2026-01-13T00:00:00.000Z',
      retrievability: 0.7,
    },
  ];
  state.recentAttempts = [
    {
      conceptId: 'vectors',
      exerciseId: reviewExercise.id,
      dimension: 'math',
      correct: 1,
      itemRole: 'review',
      createdAt: '2026-01-13T12:00:00.000Z',
    },
  ];
  state.exerciseLastSeen = new Map([[reviewExercise.id, Date.parse('2026-01-13T12:00:00Z')]]);

  const review = planSession(state, reviewContent, now, 60).activities.find(
    (activity) => activity.kind === 'review' && activity.conceptId === 'vectors',
  );
  expect(review?.exerciseIds[0]).toBe(practiceExercise.id);
});

test('due reviews use the last attempt even after 120 answers on other exercises', async () => {
  const example = required(content.exercisesById.get('vectors-magnitude'), 'vectors exercise');
  const a = { ...example, id: 'vectors-a', role: 'review' as const };
  const b = { ...a, id: 'vectors-b' };
  const c = { ...a, id: 'vectors-c' };
  const reviewContent: ContentIndex = {
    ...content,
    exercisesByConcept: new Map(content.exercisesByConcept).set('vectors', [a, c, b]),
    exercisesById: new Map(content.exercisesById).set(a.id, a).set(b.id, b).set(c.id, c),
  };
  const store = memoryStore();
  const learnerId = 'review-history-learner';
  const answer = (exerciseId: string, n: number, conceptId: string, createdAt: string) =>
    store.insertAttempt(learnerId, {
      id: `history-${n}`,
      sessionId: null,
      activityId: null,
      exerciseId,
      exerciseVersion: '1',
      conceptId,
      dimension: 'math',
      mode: 'practice',
      answer: 1,
      correct: 1,
      credit: 1,
      hintsUsed: 0,
      attemptNo: 1,
      gradedBy: 'deterministic',
      feedback: {},
      mistakeCategory: null,
      durationMs: null,
      createdAt: new Date(createdAt),
    });
  await answer(a.id, 0, 'vectors', '2026-01-12T12:00:00Z');
  for (let n = 1; n <= 120; n += 1) {
    await answer('other-exercise', n, 'derivatives', '2026-01-13T12:00:00Z');
  }
  const state = () =>
    loadSchedulerState(store, learnerId, reviewContent, now, {
      studyCourseIds: ['fixture-course'],
    });
  const review = (state: SchedulerState) =>
    buildReviewActivityForConcept(state, reviewContent, now, 'vectors', [
      { conceptId: 'vectors', dimension: 'math', dueAt: '2026-01-13T00:00:00Z' },
    ]);
  const initial = await state();
  expect(initial.recentAttempts).toHaveLength(100);
  expect(initial.recentAttempts.some(({ exerciseId }) => exerciseId === a.id)).toBe(false);
  expect(review(initial)?.exerciseIds).toEqual([b.id, c.id, a.id]);

  await answer(b.id, 121, 'vectors', '2026-01-13T12:00:00Z');
  await answer(c.id, 122, 'vectors', '2026-01-11T12:00:00Z');
  expect(review(await state())?.exerciseIds).toEqual([c.id, a.id, b.id]);
});

test('spaced reviews cycle through review and practice questions with eight-day gaps', () => {
  const example = required(content.exercisesById.get('vectors-magnitude'), 'vectors exercise');
  const exercises = [
    { ...example, id: 'vectors-review-a', role: 'review' as const },
    { ...example, id: 'vectors-review-b', role: 'review' as const },
    { ...example, id: 'vectors-practice-a', role: 'practice' as const },
    { ...example, id: 'vectors-practice-b', role: 'practice' as const },
    { ...example, id: 'vectors-practice-c', role: 'practice' as const },
  ];
  const reviewContent: ContentIndex = {
    ...content,
    exercisesByConcept: new Map(content.exercisesByConcept).set(
      'vectors',
      [...exercises].reverse(),
    ),
    exercisesById: new Map([
      ...content.exercisesById,
      ...exercises.map((item) => [item.id, item] as const),
    ]),
  };
  const state = emptyState();
  const lastSeen = new Map<string, number>();
  state.exerciseLastSeen = lastSeen;
  const selected = Array.from({ length: 6 }, (_, n) => {
    const date = new Date(now.getTime() + n * 8 * 86_400_000);
    const review = buildReviewActivityForConcept(
      state,
      reviewContent,
      date,
      'vectors',
      (['math', 'conceptual', 'transfer'] as const).map((dimension) => ({
        conceptId: 'vectors',
        dimension,
        dueAt: date.toISOString(),
      })),
    );
    expect(review?.exerciseIds).toHaveLength(1);
    const id = required(review?.exerciseIds[0], 'selected review question');
    lastSeen.set(id, date.getTime());
    return id;
  });
  expect(selected).toEqual([...exercises.map(({ id }) => id), exercises[0]?.id]);
});

test('due reviews can select a basics exercise', () => {
  const basics = required(
    (content.exercisesByConcept.get('vectors') ?? []).find(
      (exercise) => exercise.id === 'vectors-fixture-1-basics',
    ),
    'vectors basics exercise',
  );
  const exercisesByConcept = new Map(content.exercisesByConcept);
  exercisesByConcept.set('vectors', [basics]);
  const reviewContent: ContentIndex = { ...content, exercisesByConcept };
  const state = emptyState();
  state.cards = [
    {
      conceptId: 'vectors',
      dimension: 'conceptual',
      dueAt: '2026-01-13T00:00:00.000Z',
      retrievability: 0.7,
    },
  ];

  const review = planSession(state, reviewContent, now, 60).activities.find(
    (activity) => activity.kind === 'review' && activity.conceptId === 'vectors',
  );
  expect(review?.exerciseIds).toContain(basics.id);
});

test('due review falls back to a recent exercise when no fresh choice exists', () => {
  const reviewExercise = required(
    (content.exercisesByConcept.get('vectors') ?? []).find(
      (exercise) => exercise.id === 'vectors-magnitude',
    ),
    'vectors-magnitude exercise',
  );
  const exercisesByConcept = new Map(content.exercisesByConcept);
  exercisesByConcept.set('vectors', [{ ...reviewExercise, role: 'review' as const }]);
  const reviewContent: ContentIndex = { ...content, exercisesByConcept };
  const state = emptyState();
  state.cards = [
    {
      conceptId: 'vectors',
      dimension: 'math',
      dueAt: '2026-01-13T00:00:00.000Z',
      retrievability: 0.7,
    },
  ];
  state.recentAttempts = [
    {
      conceptId: 'vectors',
      exerciseId: reviewExercise.id,
      dimension: 'math',
      correct: 1,
      itemRole: 'review',
      createdAt: '2026-01-13T12:00:00.000Z',
    },
  ];
  state.exerciseLastSeen = new Map([[reviewExercise.id, Date.parse('2026-01-13T12:00:00Z')]]);

  const review = planSession(state, reviewContent, now, 60).activities.find(
    (activity) => activity.kind === 'review' && activity.conceptId === 'vectors',
  );
  expect(review?.exerciseIds[0]).toBe(reviewExercise.id);
});

test('due reviews use non-template practice exercises when no higher-priority role exists', () => {
  const practiceOnlyContent: ContentIndex = {
    ...content,
    exercisesByConcept: new Map(content.exercisesByConcept),
  };
  const vectorExercises = content.exercisesByConcept.get('vectors') ?? [];
  const practiceOnlyExercises = vectorExercises.map((exercise) =>
    exercise.dimension === 'math' ? { ...exercise, role: 'practice' as const } : exercise,
  );
  const eligibleIds = new Set(
    practiceOnlyExercises
      .filter(
        (exercise) =>
          exercise.dimension === 'math' && exercise.role === 'practice' && !isTemplate(exercise),
      )
      .map((exercise) => exercise.id),
  );
  practiceOnlyContent.exercisesByConcept.set('vectors', practiceOnlyExercises);
  const state = emptyState();
  state.cards = [
    {
      conceptId: 'vectors',
      dimension: 'math',
      dueAt: new Date(now.getTime() - 86_400_000).toISOString(),
      retrievability: 0.7,
    },
  ];

  const review = planSession(state, practiceOnlyContent, now, 60).activities.find(
    (activity) => activity.kind === 'review',
  );
  const selectedId = review?.exerciseIds[0] ?? '';
  expect(eligibleIds.has(selectedId)).toBe(true);
  expect(
    practiceOnlyExercises.some((exercise) => exercise.id === selectedId && !isTemplate(exercise)),
  ).toBe(true);
});

test('due reviews skip lesson-only exercises even when they are the only practice item', () => {
  const practiceExercise = required(
    (content.exercisesByConcept.get('vectors') ?? []).find(
      (exercise) => exercise.dimension === 'math' && !isTemplate(exercise),
    ),
    'vector math practice exercise',
  );
  const exercisesByConcept = new Map(content.exercisesByConcept);
  exercisesByConcept.set('vectors', [
    { ...practiceExercise, role: 'practice' as const, lesson_only: true },
  ]);
  const reviewContent: ContentIndex = { ...content, exercisesByConcept };
  const state = emptyState();
  state.cards = [
    {
      conceptId: 'vectors',
      dimension: 'math',
      dueAt: '2026-01-13T00:00:00.000Z',
      retrievability: 0.7,
    },
  ];

  const review = planSession(state, reviewContent, now, 60).activities.find(
    (activity) => activity.kind === 'review' && activity.conceptId === 'vectors',
  );
  expect(review).toBeUndefined();
});

test('Project prerequisites receive a priority term', () => {
  const state = emptyState();
  const vectors = required(content.conceptsById.get('vectors'), 'vectors concept');
  state.mastery = vectors.dimensions.map((dimension) => ({
    ...initialMastery('vectors', dimension),
    state: 'assisted',
  }));
  state.inProgressConceptId = 'linear-models';
  const plan = planSession(state, content, new Date('2026-01-06T12:00:00.000Z'), 60);
  const prerequisite = plan.activities.find((activity) => activity.conceptId === 'linear-models');
  expect(prerequisite?.reason.terms.project).toBe(3);
  expect(prerequisite?.reason.summary).toContain('needed for the optional project');
  if (prerequisite?.reason.terms.week_fit) {
    expect(prerequisite.reason.summary).toContain('ML fundamentals focus');
  }
  if (prerequisite?.reason.terms.unlock) {
    expect(prerequisite.reason.summary).toContain('unlocks');
  }
});

test('weekday plan omits practice filler and respects the budget', () => {
  const state = emptyState();
  state.mastery = ['vectors', 'linear-algebra'].flatMap((conceptId) => {
    const concept = content.conceptsById.get(conceptId);
    return (concept?.dimensions ?? []).map((dimension) => ({
      ...initialMastery(conceptId, dimension),
      state: 'independent' as const,
      provisional: true,
    }));
  });
  const plan = planSession(state, content, now, 60);
  expect(
    plan.activities.filter((activity) => activity.kind === 'learn').length,
  ).toBeLessThanOrEqual(2);
  expect(plan.activities.some((activity) => activity.kind === 'learn')).toBe(true);
  expect(plan.activities.some((activity) => activity.kind === 'practice')).toBe(false);
  expect(
    plan.activities.some((activity) =>
      activity.reason.summary.startsWith('Practice unseen core and review items'),
    ),
  ).toBe(false);
  expect(
    plan.activities.reduce((sum, activity) => sum + activity.plannedMinutes, 0),
  ).toBeLessThanOrEqual(60);
});

test('a due review selects up to three distinct exercises for its concept and dimension', () => {
  const eligible = (content.exercisesByConcept.get('vectors') ?? [])
    .filter(
      (exercise) =>
        exercise.dimension === 'math' &&
        ['review', 'core', 'practice', 'transfer', 'basics'].includes(exercise.role) &&
        !exercise.lesson_only &&
        !isTemplate(exercise),
    )
    .slice(0, 3);
  if (eligible.length < 3) throw new Error('Expected at least three vector math exercises');
  const reviewContent: ContentIndex = {
    ...content,
    exercisesByConcept: new Map(content.exercisesByConcept).set('vectors', eligible),
  };
  const state = emptyState();
  state.cards = [
    {
      conceptId: 'vectors',
      dimension: 'math',
      dueAt: '2026-01-13T00:00:00.000Z',
      retrievability: 0.7,
    },
  ];

  const plan = planSession(state, reviewContent, now, 60);
  expect(plan.activities.filter((activity) => activity.kind === 'review')).toHaveLength(1);
  const review = plan.activities.find((activity) => activity.kind === 'review');
  expect(review?.exerciseIds).toHaveLength(3);
  expect(new Set(review?.exerciseIds).size).toBe(3);
  for (const exerciseId of review?.exerciseIds ?? []) {
    const exercise = reviewContent.exercisesById.get(exerciseId);
    expect(exercise).toMatchObject({ concept: 'vectors', dimension: 'math' });
  }
  expect(review?.plannedMinutes).toBe(
    Math.ceil(eligible.reduce((sum, exercise) => sum + exercise.est_minutes, 0)),
  );
});

test('a practice attempt today does not hide a due review', () => {
  const state = emptyState();
  state.cards = [
    {
      conceptId: 'vectors',
      dimension: 'math',
      dueAt: '2026-01-13T00:00:00.000Z',
      retrievability: 0.7,
    },
  ];
  state.recentAttempts = [
    {
      conceptId: 'vectors',
      exerciseId: 'vectors-fixture-practice-1',
      dimension: 'math',
      correct: 1,
      itemRole: 'core',
      createdAt: now.toISOString(),
    },
  ];

  const plan = planSession(state, content, now, 60);
  expect(
    plan.activities.some(
      (activity) =>
        activity.kind === 'review' &&
        activity.exerciseIds.some(
          (exerciseId) => content.exercisesById.get(exerciseId)?.concept === 'vectors',
        ),
    ),
  ).toBe(true);
});

test('a review log today hides every due dimension for that topic', () => {
  const state = emptyState();
  state.cards = [
    {
      conceptId: 'vectors',
      dimension: 'math',
      dueAt: '2026-01-13T00:00:00.000Z',
      retrievability: 0.7,
    },
    {
      conceptId: 'vectors',
      dimension: 'conceptual',
      dueAt: '2026-01-13T00:00:00.000Z',
      retrievability: 0.7,
    },
  ];
  state.reviewedTodayConceptIds = ['vectors'];

  const plan = planSession(state, content, now, 60);
  expect(
    plan.activities.some(
      (activity) =>
        activity.kind === 'review' &&
        activity.exerciseIds.some(
          (exerciseId) => content.exercisesById.get(exerciseId)?.concept === 'vectors',
        ),
    ),
  ).toBe(false);
});

test('a large review budget fits due topics after review candidates are mixed', () => {
  const dueConcepts = [
    'vectors',
    'derivatives',
    'gradients',
    'linear-algebra',
    'switching-topic',
    'linear-models',
  ];
  const state = emptyState();
  state.cards = dueConcepts.map((conceptId) => ({
    conceptId,
    dimension: 'math',
    dueAt: '2026-01-13T00:00:00.000Z',
  }));

  const plan = planSession(state, content, now, 6000);
  const plannedConcepts = new Set(
    plan.activities
      .filter((activity) => activity.kind === 'review')
      .flatMap((activity) =>
        activity.exerciseIds.flatMap((exerciseId) => {
          const conceptId = content.exercisesById.get(exerciseId)?.concept;
          return conceptId ? [conceptId] : [];
        }),
      ),
  );
  expect(dueConcepts.filter((conceptId) => !plannedConcepts.has(conceptId))).toEqual([]);
});

test('a review combines due dimensions for one concept and alternates their exercises', () => {
  const state = emptyState();
  state.cards = [
    {
      conceptId: 'vectors',
      dimension: 'math',
      dueAt: '2026-01-13T00:00:00.000Z',
      retrievability: 0.7,
    },
    {
      conceptId: 'vectors',
      dimension: 'conceptual',
      dueAt: '2026-01-12T00:00:00.000Z',
      retrievability: 0.5,
    },
  ];

  const plan = planSession(state, content, now, 180);
  const vectorsReviews = plan.activities.filter(
    (activity) =>
      activity.kind === 'review' &&
      activity.exerciseIds.some(
        (exerciseId) => content.exercisesById.get(exerciseId)?.concept === 'vectors',
      ),
  );
  expect(vectorsReviews).toHaveLength(1);
  const review = vectorsReviews[0];
  if (!review) throw new Error('Expected one vector review activity');
  expect(review.exerciseIds.length).toBeGreaterThanOrEqual(2);
  expect(review.exerciseIds.length).toBeLessThanOrEqual(4);
  expect(new Set(review.exerciseIds).size).toBe(review.exerciseIds.length);

  const dimensions = review.exerciseIds.map((exerciseId) => {
    const exercise = content.exercisesById.get(exerciseId);
    if (!exercise) throw new Error(`Missing exercise ${exerciseId}`);
    return exercise.dimension;
  });
  expect(new Set(dimensions)).toEqual(new Set(['math', 'conceptual']));
  for (let index = 1; index < dimensions.length; index += 1) {
    expect(dimensions[index]).not.toBe(dimensions[index - 1]);
  }
  expect(review.reason.summary).toBe('Due since 12 Jan 2026 · ~50% recall.');
});

test('mixed review questions greedily alternate topic queues', () => {
  const reviews = [
    { topicId: 'a', exerciseIds: ['a1', 'a2', 'a3', 'a4'] },
    { topicId: 'b', exerciseIds: ['b1', 'b2'] },
    { topicId: 'c', exerciseIds: ['c1'] },
  ];
  const topics = new Map(
    reviews.flatMap(({ topicId, exerciseIds }) => exerciseIds.map((id) => [id, topicId])),
  );
  const ordered = interleaveReviewExercises(reviews);
  expect(ordered.map((id) => topics.get(id))).toEqual(['a', 'b', 'a', 'b', 'a', 'c', 'a']);
  expect(
    ordered.every(
      (id, index) => index === 0 || topics.get(id) !== topics.get(ordered[index - 1] ?? ''),
    ),
  ).toBe(true);
  expect(
    interleaveReviewExercises([
      { topicId: 'a', exerciseIds: ['a1'] },
      { topicId: 'b', exerciseIds: ['b1'] },
    ]),
  ).toEqual(['a1', 'b1']);
});

test('replanning does not repeat a completed mixed-review topic', () => {
  const state = emptyState();
  state.cards = [
    { conceptId: 'vectors', dimension: 'math', dueAt: '2026-01-13T00:00:00.000Z' },
    { conceptId: 'derivatives', dimension: 'math', dueAt: '2026-01-13T00:00:00.000Z' },
  ];
  const mixed: PlannedActivity = {
    kind: 'review',
    conceptId: null,
    exerciseIds: ['vectors-fixture-practice-1', 'derivatives-fixture-practice-1'],
    plannedMinutes: 10,
    status: 'completed',
    reason: {
      terms: { goal: 0, week_fit: 0, project: 0, unlock: 0, gap: 0, review: 0, cost: 0 },
      summary: '',
    },
  };
  const plan = replan(state, content, now, 60, [mixed]);
  expect(
    plan.activities.some(
      (activity) =>
        activity.kind === 'review' &&
        activity.exerciseIds.some(
          (exerciseId) => content.exercisesById.get(exerciseId)?.concept === 'vectors',
        ),
    ),
  ).toBe(false);
});

test('a concept with multiple due dimensions appears in only one review activity', () => {
  const state = {
    ...emptyState(),
    lessonRuns: [{ conceptId: 'vectors', status: 'in_progress' as const }],
    usedExerciseIds: ['vectors-fixture-final'],
  };
  state.cards = [
    {
      conceptId: 'vectors',
      dimension: 'math',
      dueAt: '2026-01-13T00:00:00.000Z',
      retrievability: 0.7,
    },
    {
      conceptId: 'derivatives',
      dimension: 'math',
      dueAt: '2026-01-13T00:00:00.000Z',
      retrievability: 0.6,
    },
    {
      conceptId: 'linear-models',
      dimension: 'math',
      dueAt: '2026-01-13T00:00:00.000Z',
      retrievability: 0.6,
    },
    {
      conceptId: 'vectors',
      dimension: 'conceptual',
      dueAt: '2026-01-13T00:00:00.000Z',
      retrievability: 0.7,
    },
  ];

  const plan = planSession(state, content, now, 240);
  const conceptAppearances = new Map<string, number>();
  const reviewActivities = plan.activities.filter((activity) => activity.kind === 'review');
  for (const activity of reviewActivities) {
    const concepts = new Set(
      activity.exerciseIds.map((exerciseId) => {
        const exercise = content.exercisesById.get(exerciseId);
        if (!exercise) throw new Error(`Missing exercise ${exerciseId}`);
        return exercise.concept;
      }),
    );
    expect(concepts.size).toBeLessThanOrEqual(3);
    for (const conceptId of concepts) {
      conceptAppearances.set(conceptId, (conceptAppearances.get(conceptId) ?? 0) + 1);
    }
  }

  for (const conceptId of ['vectors', 'derivatives', 'linear-models']) {
    expect(conceptAppearances.get(conceptId)).toBe(1);
  }
});

test('a non-due dimension attempt does not hide another due dimension', () => {
  const state = emptyState();
  state.cards = [
    {
      conceptId: 'vectors',
      dimension: 'conceptual',
      dueAt: '2026-01-13T00:00:00.000Z',
      retrievability: 0.7,
    },
  ];
  state.recentAttempts = [
    {
      conceptId: 'vectors',
      dimension: 'math',
      exerciseId: 'vectors-magnitude',
      createdAt: now.toISOString(),
      correct: 1,
      itemRole: 'review',
    },
  ];

  const plan = planSession(state, content, now, 180);
  const review = plan.activities.find((activity) => activity.kind === 'review');
  expect(review).toBeDefined();
  for (const exerciseId of review?.exerciseIds ?? []) {
    expect(content.exercisesById.get(exerciseId)?.dimension).toBe('conceptual');
  }
});

test('review recall rotates across lesson knowledge points before its problems', () => {
  const { index, recallExercises } = contentWithRecall('vectors');
  const state = emptyState();
  state.cards = [
    {
      conceptId: 'vectors',
      dimension: 'conceptual',
      dueAt: '2026-01-13T00:00:00.000Z',
      retrievability: 0.7,
    },
  ];

  const review = required(
    buildReviewActivityForConcept(state, index, now, 'vectors'),
    'vectors recall review',
  );
  const expectedRecall = ['recall-kp-1', 'recall-kp-2'].map(
    (pointId) =>
      required(
        recallExercises.find((exercise) => exercise.knowledge_point === pointId),
        `${pointId} recall`,
      ).id,
  );
  expect(review.exerciseIds.slice(0, 2)).toEqual(expectedRecall);
  expect(new Set(expectedRecall).size).toBe(2);
  expect(review.exerciseIds.slice(2)).toHaveLength(2);
  expect(
    review.exerciseIds
      .slice(2)
      .every((exerciseId) => !recallExercises.some((exercise) => exercise.id === exerciseId)),
  ).toBe(true);
});

test('review recall rotation prefers the next unseen knowledge point', () => {
  const { index, recallExercises } = contentWithRecall('vectors');
  const state = emptyState();
  state.cards = [
    {
      conceptId: 'vectors',
      dimension: 'conceptual',
      dueAt: '2026-01-13T00:00:00.000Z',
      retrievability: 0.7,
    },
  ];
  state.recallAttempts = recallExercises
    .filter((exercise) => ['recall-kp-1', 'recall-kp-2'].includes(exercise.knowledge_point))
    .map((exercise) => ({
      exerciseId: exercise.id,
      correct: 1,
      createdAt: '2026-01-12T12:00:00.000Z',
    }));

  const review = required(
    buildReviewActivityForConcept(state, index, now, 'vectors'),
    'vectors recall review',
  );
  expect(
    review.exerciseIds
      .filter((exerciseId) => recallExercises.some((exercise) => exercise.id === exerciseId))
      .map(
        (exerciseId) =>
          recallExercises.find((exercise) => exercise.id === exerciseId)?.knowledge_point,
      ),
  ).toEqual(['recall-kp-3', 'recall-kp-1']);
});

test('review recall prioritizes a knowledge point recalled incorrectly yesterday', () => {
  const { index, recallExercises } = contentWithRecall('vectors', undefined, [
    'conceptual',
    'math',
  ]);
  const state = emptyState();
  state.cards = [
    {
      conceptId: 'vectors',
      dimension: 'conceptual',
      dueAt: '2026-01-13T00:00:00.000Z',
      retrievability: 0.7,
    },
  ];
  const wrongRecall = required(
    recallExercises.find(
      (exercise) => exercise.knowledge_point === 'recall-kp-2' && exercise.dimension === 'math',
    ),
    'KP2 recall',
  );
  state.recallAttempts = [
    {
      exerciseId: wrongRecall.id,
      correct: 0,
      createdAt: '2026-01-13T12:00:00.000Z',
    },
  ];

  const review = required(
    buildReviewActivityForConcept(state, index, now, 'vectors'),
    'vectors recall review',
  );
  expect(
    review.exerciseIds
      .filter((exerciseId) => recallExercises.some((exercise) => exercise.id === exerciseId))
      .map(
        (exerciseId) =>
          recallExercises.find((exercise) => exercise.id === exerciseId)?.knowledge_point,
      ),
  ).toEqual(['recall-kp-2', 'recall-kp-1']);
});

test('review recall only selects exercises in due dimensions', () => {
  const { index, recallExercises } = contentWithRecall('vectors', undefined, [
    'conceptual',
    'math',
  ]);
  const state = emptyState();
  state.cards = [
    {
      conceptId: 'vectors',
      dimension: 'math',
      dueAt: '2026-01-13T00:00:00.000Z',
      retrievability: 0.7,
    },
  ];

  const review = required(
    buildReviewActivityForConcept(state, index, now, 'vectors'),
    'vectors math recall review',
  );
  const recallIds = new Set(recallExercises.map((exercise) => exercise.id));
  const selectedRecall = review.exerciseIds.filter((exerciseId) => recallIds.has(exerciseId));
  expect(selectedRecall).toHaveLength(2);
  expect(
    selectedRecall.every((exerciseId) => index.exercisesById.get(exerciseId)?.dimension === 'math'),
  ).toBe(true);
});

test('concepts without recall content retain three-problem reviews', () => {
  const state = emptyState();
  state.cards = [
    {
      conceptId: 'vectors',
      dimension: 'conceptual',
      dueAt: '2026-01-13T00:00:00.000Z',
      retrievability: 0.7,
    },
  ];

  const review = required(
    buildReviewActivityForConcept(state, content, now, 'vectors'),
    'vectors review',
  );
  expect(review.exerciseIds).toHaveLength(3);
  expect(
    review.exerciseIds.some(
      (exerciseId) => content.exercisesById.get(exerciseId)?.role === 'recall',
    ),
  ).toBe(false);
});

test('learn activities never contain recall exercises', () => {
  const { index, recallExercises } = contentWithRecall('vectors');
  const state = emptyState();
  state.inProgressConceptId = 'vectors';
  state.lessonRuns = [{ conceptId: 'vectors', status: 'in_progress' }];
  const plan = planSession(state, index, now, 60);
  const learnActivities = plan.activities.filter((activity) => activity.kind === 'learn');
  const recallIds = new Set(recallExercises.map((exercise) => exercise.id));

  expect(learnActivities.length).toBeGreaterThan(0);
  expect(
    learnActivities.flatMap((activity) => activity.exerciseIds).some((id) => recallIds.has(id)),
  ).toBe(false);
});

test('a due review uses fewer than three exercises when fewer are available', () => {
  const onlyExercise = required(
    (content.exercisesByConcept.get('vectors') ?? []).find(
      (exercise) =>
        exercise.dimension === 'math' &&
        ['review', 'core', 'practice', 'transfer', 'basics'].includes(exercise.role) &&
        !isTemplate(exercise),
    ),
    'eligible vector math review exercise',
  );
  const reviewContent: ContentIndex = {
    ...content,
    exercisesByConcept: new Map(content.exercisesByConcept).set('vectors', [onlyExercise]),
  };
  const state = emptyState();
  state.cards = [
    {
      conceptId: 'vectors',
      dimension: 'math',
      dueAt: '2026-01-13T00:00:00.000Z',
      retrievability: 0.7,
    },
  ];

  const review = planSession(state, reviewContent, now, 60).activities.find(
    (activity) => activity.kind === 'review',
  );
  expect(review?.exerciseIds).toEqual([onlyExercise.id]);
});

test('Time budget is respected', () => {
  const plan = planSession(emptyState(), content, now, 17);
  expect(
    plan.activities.reduce((sum, activity) => sum + activity.plannedMinutes, 0),
  ).toBeLessThanOrEqual(17);
});

test('resumed lessons and due reviews stay within the activity limit', () => {
  const eligibleReviewExercise = (conceptId: string, excludedId?: string) =>
    (courseContent.exercisesByConcept.get(conceptId) ?? []).find(
      (exercise) =>
        exercise.id !== excludedId &&
        !isTemplate(exercise) &&
        !exercise.lesson_only &&
        ['review', 'core', 'practice', 'transfer', 'basics'].includes(exercise.role),
    );
  const course = courseContent.courses.find((candidate) => {
    const lessonConcepts = new Set(
      candidate.units
        .flatMap((unit) => unit.concepts)
        .filter((conceptId) => {
          const lesson = courseContent.lessonsByConcept.get(conceptId);
          return (
            (lesson?.knowledge_points?.length ?? 0) > 0 &&
            eligibleReviewExercise(conceptId, lesson?.final) !== undefined
          );
        }),
    );
    return lessonConcepts.size >= 2;
  });
  if (!course) throw new Error('Expected a course with two lesson concepts');
  const resumedConceptIds = [...new Set(course.units.flatMap((unit) => unit.concepts))]
    .filter((conceptId) => {
      const lesson = courseContent.lessonsByConcept.get(conceptId);
      return (
        (lesson?.knowledge_points?.length ?? 0) > 0 &&
        eligibleReviewExercise(conceptId, lesson?.final) !== undefined
      );
    })
    .slice(0, 2);
  expect(resumedConceptIds).toHaveLength(2);
  const dueConceptIds = [
    ...new Set([
      ...resumedConceptIds,
      ...courseContent.concepts
        .filter(
          (concept) =>
            concept.status !== 'stub' && eligibleReviewExercise(concept.id) !== undefined,
        )
        .map((concept) => concept.id),
    ]),
  ].slice(0, 12);
  const state = studyState([course.id], courseContent);
  const masteryByKey = new Map(
    state.mastery.map((record) => [masteryKey(record.conceptId, record.dimension), record]),
  );
  for (const conceptId of dueConceptIds) {
    const concept = required(courseContent.conceptsById.get(conceptId), conceptId);
    for (const dimension of concept.dimensions) {
      masteryByKey.set(masteryKey(conceptId, dimension), {
        ...initialMastery(conceptId, dimension),
        state: 'retained',
      });
    }
  }
  state.mastery = [...masteryByKey.values()];
  state.lessonRuns = resumedConceptIds.map((conceptId) => ({
    conceptId,
    status: 'in_progress' as const,
  }));
  state.usedExerciseIds = resumedConceptIds.flatMap((conceptId) => {
    const finalId = courseContent.lessonsByConcept.get(conceptId)?.final;
    return finalId ? [finalId] : [];
  });
  state.cards = dueConceptIds.flatMap((conceptId) => {
    const exercise = eligibleReviewExercise(conceptId);
    return exercise
      ? [
          {
            conceptId,
            dimension: exercise.dimension,
            dueAt: '2026-01-13T00:00:00.000Z',
            retrievability: 0.6,
          },
        ]
      : [];
  });

  const plan = planSession(state, courseContent, now, 600);

  expect(
    plan.activities
      .filter((activity) => activity.kind === 'learn')
      .map((activity) => activity.conceptId),
  ).toEqual(expect.arrayContaining(resumedConceptIds));
  expect(
    plan.activities.length,
    JSON.stringify(
      plan.activities.map((activity) => `${activity.kind}:${activity.conceptId ?? ''}`),
    ),
  ).toBeLessThanOrEqual(SCHEDULER_CONFIG.weekday.maxActivities);
});

test('Interrupted session resumes its in-progress activity during replanning', () => {
  const inProgress = {
    kind: 'learn' as const,
    conceptId: 'vectors',
    exerciseIds: ['vectors-magnitude'],
    plannedMinutes: 15,
    status: 'in_progress' as const,
    reason: {
      terms: { goal: 3, week_fit: 3, project: 0, unlock: 1, gap: 0, review: 0, cost: -1 },
      summary: 'Resume vectors.',
    },
  };
  const state = {
    ...emptyState(),
    lessonRuns: [{ conceptId: 'vectors', status: 'in_progress' as const }],
  };
  const plan = replan(state, content, now, 20, [inProgress]);
  expect(plan.activities[0]).toMatchObject({ status: 'in_progress', conceptId: 'vectors' });
  expect(
    plan.activities.filter(
      (activity) => activity.kind === 'learn' && activity.conceptId === 'vectors',
    ),
  ).toHaveLength(1);
});

test('Replanning does not regenerate a completed learn activity', () => {
  const completed = {
    kind: 'learn' as const,
    conceptId: 'vectors',
    exerciseIds: [],
    plannedMinutes: 15,
    status: 'completed' as const,
    reason: {
      terms: { goal: 3, week_fit: 3, project: 0, unlock: 1, gap: 0, review: 0, cost: -1 },
      summary: 'Vectors completed.',
    },
  };
  const plan = replan(emptyState(), content, now, 20, [completed]);

  expect(
    plan.activities.filter(
      (activity) => activity.kind === 'learn' && activity.conceptId === 'vectors',
    ),
  ).toHaveLength(0);
});

test('Every mastery state change has an evidence event', () => {
  const model = new DefaultMasteryModel();
  const result = model.applyAttempt(
    undefined,
    {
      conceptId: 'vectors',
      dimension: 'math',
      attemptId: 'attempt-1',
      exerciseId: 'vectors-magnitude',
      correct: 0,
      hintsUsed: 0,
      attemptNo: 1,
      mode: 'practice',
      itemRole: 'core',
      gradedBy: 'deterministic',
    },
    now,
  );
  expect(result.event).toMatchObject({
    fromState: 'not_assessed',
    toState: 'introduced',
    attemptId: 'attempt-1',
    rule: 'attempt_introduced',
  });
});

test('Exercise assignment avoids items seen within seven days', () => {
  const state = emptyState();
  state.recentAttempts = [
    {
      conceptId: 'vectors',
      exerciseId: 'vectors-magnitude',
      correct: 1,
      itemRole: 'core',
      createdAt: '2026-01-13T12:00:00.000Z',
    },
  ];
  state.exerciseLastSeen = new Map([['vectors-magnitude', Date.parse('2026-01-13T12:00:00Z')]]);
  const plan = planSession(state, content, now, 60);
  const vectors = plan.activities.find(
    (activity) => activity.kind === 'learn' && activity.conceptId === 'vectors',
  );
  expect(vectors?.exerciseIds).not.toContain('vectors-magnitude');
});

test('planner schedules optional paper and project after reviews and lessons', () => {
  const state = {
    ...emptyState(),
    lessonRuns: completedProjectPrerequisiteRuns('linreg-numpy'),
  };
  const plan = planSession(state, content, now, 200);
  const paperIndex = plan.activities.findIndex((activity) => activity.kind === 'paper');
  const labIndex = plan.activities.findIndex((activity) => activity.kind === 'lab');
  const requiredIndexes = plan.activities.flatMap((activity, index) =>
    activity.kind === 'review' || activity.kind === 'learn' ? [index] : [],
  );

  expect(paperIndex).toBeGreaterThan(Math.max(-1, ...requiredIndexes));
  expect(labIndex).toBeGreaterThan(paperIndex);
  expect(
    plan.activities.reduce((sum, activity) => sum + activity.plannedMinutes, 0),
  ).toBeLessThanOrEqual(200);
});

test('scheduler skips an unavailable current project and falls back to the latest available project', () => {
  const fixtureCourse = required(content.coursesById.get('fixture-course'), 'fixture course');
  const completedConceptIds = new Set([
    ...(fixtureCourse.units[0]?.concepts ?? []),
    ...completedProjectPrerequisiteRuns('linreg-numpy').map((run) => run.conceptId),
  ]);
  const state = {
    ...emptyState(),
    currentProjectId: 'optimization-project',
    lessonRuns: [...completedConceptIds].map((conceptId) => ({
      conceptId,
      status: 'completed' as const,
    })),
  };
  const plan = planSession(state, content, now, 300);
  expect(plan.activities.find((activity) => activity.kind === 'lab')?.projectId).toBe(
    'linreg-numpy',
  );
});

test('scheduler omits labs when no available project has verifier tests', () => {
  const state = {
    ...emptyState(),
    currentProjectId: 'linreg-numpy',
    lessonRuns: completedProjectPrerequisiteRuns('linreg-numpy'),
  };
  const projects = content.projects.map((project) =>
    project.id === 'linreg-numpy' ? { ...project, tests: [] } : project,
  );
  const testlessContent: ContentIndex = {
    ...content,
    projects,
    projectsById: new Map(projects.map((project) => [project.id, project])),
  };
  const testlessPlan = planSession(state, testlessContent, now, 300);
  expect(testlessPlan.activities.some((activity) => activity.kind === 'lab')).toBe(false);

  const readyPlan = planSession(state, content, now, 300);
  expect(
    readyPlan.activities.some(
      (activity) => activity.kind === 'lab' && activity.projectId === 'linreg-numpy',
    ),
  ).toBe(true);
});

test('PCA project waits for all hard ancestors of its direct prerequisites', () => {
  const directPrerequisites = ['vectors', 'dot-product', 'matrices', 'eigen-svd'];
  const hardAncestors = [
    'determinants',
    'inverses-linear-systems',
    'rank-span',
    'orthogonality-projections',
  ];
  const completedRuns = (conceptIds: string[]) =>
    conceptIds.map((conceptId) => ({ conceptId, status: 'completed' as const }));
  const state = {
    ...emptyState(),
    activeCourseId: 'maths-for-ml',
    studyCourseIds: ['maths-for-ml'],
    currentProjectId: 'pca-numpy',
    lessonRuns: completedRuns(directPrerequisites),
  };

  const beforeAncestors = planSession(state, courseContent, now, 300);
  expect(
    beforeAncestors.activities.some(
      (activity) => activity.kind === 'lab' && activity.projectId === 'pca-numpy',
    ),
  ).toBe(false);

  const afterAncestors = planSession(
    { ...state, lessonRuns: completedRuns([...directPrerequisites, ...hardAncestors]) },
    courseContent,
    now,
    300,
  );
  expect(
    afterAncestors.activities.some(
      (activity) => activity.kind === 'lab' && activity.projectId === 'pca-numpy',
    ),
  ).toBe(true);
});

test('a completed project does not add practice filler', () => {
  const state = emptyState();
  state.currentProjectId = 'linreg-numpy';
  state.lessonRuns = completedProjectPrerequisiteRuns('linreg-numpy');
  state.projectProgress = [{ projectId: 'linreg-numpy', status: 'completed' }];
  const plan = planSession(state, content, now, 300);
  expect(plan.activities.some((activity) => activity.kind === 'lab')).toBe(false);
  expect(plan.activities.some((activity) => activity.kind === 'practice')).toBe(false);
  expect(plan.activities.some((activity) => activity.kind === 'remediate')).toBe(false);

  const inProgressPlan = planSession({ ...state, projectProgress: [] }, content, now, 300);
  expect(
    inProgressPlan.activities.some(
      (activity) => activity.kind === 'lab' && activity.projectId === 'linreg-numpy',
    ),
  ).toBe(true);
});

test('fresh learners start in unit 1', () => {
  expect(currentLearnerUnit(emptyState(), courseContent)).toBe(1);
});

test('paper read state does not change the current learner unit', () => {
  const firstUnit = content.coursesById.get('fixture-course')?.units[0];
  if (!firstUnit?.papers?.length) throw new Error('Expected first-unit paper fixture');
  const unreadState = emptyState();
  const readState = {
    ...unreadState,
    completedPaperIds: firstUnit.papers,
  };

  expect(currentLearnerUnit(readState, content)).toBe(currentLearnerUnit(unreadState, content));
});

test('an uncompleted trailing stub does not hold back the current learner unit', () => {
  const sourceStub = courseContent.conceptsById.get('experimental-design');
  const defaultCourse = courseContent.coursesById.get('ml-foundations');
  if (!defaultCourse || !sourceStub) throw new Error('Expected course and source concept');

  const stubId = 'unit-one-fixture-stub';
  const stub = { ...sourceStub, id: stubId, prereqs: [], status: 'stub' as const };
  const courseWithStub = {
    ...defaultCourse,
    units: defaultCourse.units.map((unit, index) =>
      index === 0 ? { ...unit, concepts: [...unit.concepts, stubId] } : unit,
    ),
  };
  const courses = courseContent.courses.map((course) =>
    course.id === courseWithStub.id ? courseWithStub : course,
  );
  const contentWithStub: ContentIndex = {
    ...courseContent,
    courses,
    coursesById: new Map(courses.map((course) => [course.id, course])),
    concepts: [...courseContent.concepts, stub],
    conceptsById: new Map(courseContent.conceptsById).set(stubId, stub),
  };
  const state = emptyState();
  state.lessonRuns = courseWithStub.units
    .flatMap((unit) => unit.concepts)
    .filter((id) => id !== stubId && contentWithStub.conceptsById.get(id)?.status !== 'stub')
    .map((conceptId) => ({ conceptId, status: 'completed' as const }));
  expect(currentLearnerUnit(state, contentWithStub)).toBe(courseWithStub.units.length);
});

test('an incomplete first-unit concept remains current when later topics are complete', () => {
  const course = required(courseContent.coursesById.get('ml-foundations'), 'default course');
  const conceptIds = course.units.flatMap((unit) => unit.concepts);
  const state = emptyState();
  state.lessonRuns = conceptIds
    .filter((conceptId) => conceptId !== 'what-is-ml')
    .map((conceptId) => ({ conceptId, status: 'completed' as const }));
  expect(currentLearnerUnit(state, courseContent)).toBe(1);
});

test('all completed course concepts put the learner in the last unit', () => {
  const course = required(courseContent.coursesById.get('ml-foundations'), 'default course');
  const state = emptyState();
  state.lessonRuns = course.units.flatMap((unit) =>
    unit.concepts.map((conceptId) => ({ conceptId, status: 'completed' as const })),
  );
  expect(currentLearnerUnit(state, courseContent)).toBe(course.units.length);
});

test('placement-inferred mastery counts as met for the current unit', () => {
  const firstUnit = required(
    courseContent.coursesById.get('ml-foundations')?.units[0],
    'first default unit',
  );
  const state = emptyState();
  state.lessonRuns = firstUnit.concepts
    .filter((id) => id !== 'what-is-ml')
    .map((conceptId) => ({ conceptId, status: 'completed' as const }));
  state.mastery = [{ ...initialMastery('what-is-ml', 'conceptual'), inferred: true }];
  expect(currentLearnerUnit(state, courseContent)).toBe(2);
});

test('current unit is computed per active course, with null and unknown falling back to default', () => {
  const fixtureCourse = required(content.coursesById.get('fixture-course'), 'fixture course');
  const firstUnitRuns =
    fixtureCourse.units[0]?.concepts.map((conceptId) => ({
      conceptId,
      status: 'completed' as const,
    })) ?? [];
  const state = { ...emptyState(), lessonRuns: firstUnitRuns };
  expect(currentLearnerUnit(state, content)).toBe(2);
  expect(
    currentLearnerUnit({ ...state, activeCourseId: 'fixture-switching-course' }, content),
  ).toBe(1);
  expect(currentLearnerUnit({ ...state, activeCourseId: 'missing-course' }, content)).toBe(2);
  expect(currentLearnerUnit(state, content)).toBe(2);
});

test('a new concept only in another course is not offered', () => {
  const plan = planSession(
    {
      ...emptyState(),
      activeCourseId: 'fixture-switching-course',
      studyCourseIds: ['fixture-switching-course'],
    },
    content,
    now,
    60,
  );
  expect(plan.activities.some((activity) => activity.conceptId === 'derivatives')).toBe(false);
});

test('an unmet external hard prerequisite is offered as a foundation', () => {
  const fixtureCourse = required(content.coursesById.get('fixture-course'), 'fixture course');
  const courseWithoutVectors = {
    ...fixtureCourse,
    units: fixtureCourse.units.map((unit) => ({
      ...unit,
      concepts: unit.concepts.filter((conceptId) => conceptId !== 'vectors'),
    })),
  };
  const courses = content.courses.map((course) =>
    course.id === courseWithoutVectors.id ? courseWithoutVectors : course,
  );
  const foundationContent: ContentIndex = {
    ...content,
    courses,
    coursesById: new Map(courses.map((course) => [course.id, course])),
  };
  const plan = planSession(emptyState(), foundationContent, now, 60);
  expect(
    plan.activities.some(
      (activity) => activity.kind === 'learn' && activity.conceptId === 'vectors',
    ),
  ).toBe(true);
});

test.each(['in_progress', 'quiz'] as const)(
  'a %s lesson in a study course resumes outside the viewed course',
  (status) => {
    const state = {
      ...emptyState(),
      activeCourseId: 'fixture-switching-course',
      studyCourseIds: ['fixture-course'],
      lessonRuns: [
        { conceptId: 'vectors', status: 'completed' as const },
        { conceptId: 'derivatives', status },
      ],
    };
    const plan = planSession(state, content, now, 60);
    expect(
      plan.activities.some(
        (activity) => activity.kind === 'learn' && activity.conceptId === 'derivatives',
      ),
    ).toBe(true);
  },
);

test('an unfinished lesson from a paused course is not resumed', () => {
  const state = {
    ...emptyState(),
    activeCourseId: 'fixture-switching-course',
    studyCourseIds: ['fixture-switching-course'],
    lessonRuns: [
      { conceptId: 'vectors', status: 'completed' as const },
      { conceptId: 'derivatives', status: 'in_progress' as const },
    ],
  };
  const plan = planSession(state, content, now, 60);

  expect(
    plan.activities.some(
      (activity) => activity.kind === 'learn' && activity.conceptId === 'derivatives',
    ),
  ).toBe(false);
  const resumed = planSession({ ...state, studyCourseIds: ['fixture-course'] }, content, now, 60);
  expect(
    resumed.activities.some(
      (activity) => activity.kind === 'learn' && activity.conceptId === 'derivatives',
    ),
  ).toBe(true);
});

test('reviews outside the active course remain planned', () => {
  const state = {
    ...emptyState(),
    activeCourseId: 'fixture-switching-course',
    studyCourseIds: ['fixture-switching-course'],
    mastery: [{ ...initialMastery('derivatives', 'math'), state: 'independent' as const }],
    cards: [{ conceptId: 'derivatives', dimension: 'math' as const, dueAt: now.toISOString() }],
  };
  const plan = planSession(state, content, now, 60);
  expect(
    plan.activities.some(
      (activity) => activity.kind === 'review' && activity.conceptId === 'derivatives',
    ),
  ).toBe(true);
});

test('each study course receives a new lesson when the plan has room for two concepts', () => {
  const courseIds = ['fixture-course', 'fixture-switching-course'];
  const schedulerContent = schedulerContentWithTopics({
    'fixture-course': ['vectors'],
    'fixture-switching-course': ['supervised-learning'],
  });
  const plan = planSession(studyState(courseIds, schedulerContent), schedulerContent, now, 200);
  const learnActivities = plan.activities.filter(
    (activity) => activity.kind === 'learn' && activity.conceptId,
  );
  const scheduledCourseIds = new Set(
    learnActivities.flatMap((activity) => {
      const courseId = studyCourseOwner(activity.conceptId ?? '', courseIds, schedulerContent);
      return courseId ? [courseId] : [];
    }),
  );

  expect(scheduledCourseIds).toEqual(new Set(courseIds));
});

test('subject balancing gives the next concept to the subject with less recent learning', () => {
  const courseIds = ['fixture-course', 'fixture-switching-course'];
  const topicsContent = schedulerContentWithTopics({
    'fixture-course': ['vectors'],
    'fixture-switching-course': ['supervised-learning'],
  });
  const subjectContent = schedulerContentWithSubjects(
    topicsContent,
    [
      { id: 'math', title: 'Math' },
      { id: 'ai', title: 'AI' },
    ],
    { 'fixture-course': 'math', 'fixture-switching-course': 'ai' },
    courseIds,
  );
  const concepts = subjectContent.concepts.map((concept) =>
    ['vectors', 'supervised-learning'].includes(concept.id) ? { ...concept, prereqs: [] } : concept,
  );
  const schedulerContent = {
    ...subjectContent,
    concepts,
    conceptsById: new Map(concepts.map((concept) => [concept.id, concept])),
  };
  const firstCourse = required(
    schedulerContent.coursesById.get(courseIds[0] ?? ''),
    'first study course',
  );
  const firstCourseConcepts = new Set([
    ...firstCourse.units.flatMap((unit) => unit.concepts),
    ...courseFoundationIds(schedulerContent, firstCourse.id),
  ]);
  const state = {
    ...studyState(courseIds, schedulerContent),
    recentLearnMinutesByConcept: Object.fromEntries(
      [...firstCourseConcepts].map((conceptId) => [conceptId, 60]),
    ),
  };
  const firstLearn = planSession(state, schedulerContent, now, 200).activities.find(
    (activity) => activity.kind === 'learn',
  );

  expect(firstLearn?.conceptId).toBeDefined();
  expect(studyCourseOwner(firstLearn?.conceptId ?? '', courseIds, schedulerContent)).toBe(
    'fixture-switching-course',
  );
});

test('subject balancing splits two new topics between three AI courses and History', () => {
  const courseIds = ['ml-foundations', 'deep-learning', 'transformers-llms', 'maths-for-ml'];
  const topicsByCourse = Object.fromEntries(
    courseIds.map((courseId) => {
      const course = required(courseContent.coursesById.get(courseId), courseId);
      const topic = course.units.flatMap((unit) => unit.concepts)[0];
      if (!topic) throw new Error(`Missing topic in ${courseId}`);
      return [courseId, [topic]];
    }),
  );
  const topicsContent = schedulerContentWithTopics(topicsByCourse, courseContent);
  const concepts = topicsContent.concepts.map((concept) =>
    courseIds.some((courseId) => topicsByCourse[courseId]?.includes(concept.id))
      ? { ...concept, prereqs: [] }
      : concept,
  );
  const schedulerContent = schedulerContentWithSubjects(
    {
      ...topicsContent,
      concepts,
      conceptsById: new Map(concepts.map((concept) => [concept.id, concept])),
    },
    [
      { id: 'ai', title: 'AI' },
      { id: 'history', title: 'History' },
    ],
    {
      'ml-foundations': 'ai',
      'deep-learning': 'ai',
      'transformers-llms': 'ai',
      'maths-for-ml': 'history',
    },
    courseIds,
  );
  const plan = planSession(studyState(courseIds, schedulerContent), schedulerContent, now, 200);
  const learned = plan.activities.filter(
    (activity) => activity.kind === 'learn' && activity.conceptId,
  );

  expect(learned).toHaveLength(2);
  expect(learned.map((activity) => activity.conceptId)).toContain(
    topicsByCourse['ml-foundations']?.[0],
  );
  expect(learned.map((activity) => activity.conceptId)).toContain(
    topicsByCourse['maths-for-ml']?.[0],
  );
});

test('a single subject keeps the same plan with or without subject metadata', () => {
  const topicsContent = schedulerContentWithTopics({ 'fixture-course': ['vectors'] });
  const subjectContent = schedulerContentWithSubjects(
    topicsContent,
    [{ id: 'math', title: 'Math' }],
    { 'fixture-course': 'math' },
    ['fixture-course'],
  );
  const state = studyState(['fixture-course'], topicsContent);

  expect(planSession(state, subjectContent, now, 60)).toEqual(
    planSession(state, topicsContent, now, 60),
  );
});

test('unknown focus behaves like All', () => {
  const courseIds = ['fixture-course', 'fixture-switching-course'];
  const topicsContent = schedulerContentWithTopics({
    'fixture-course': ['vectors'],
    'fixture-switching-course': ['supervised-learning'],
  });
  const schedulerContent = schedulerContentWithSubjects(
    topicsContent,
    [
      { id: 'math', title: 'Math' },
      { id: 'ai', title: 'AI' },
    ],
    { 'fixture-course': 'math', 'fixture-switching-course': 'ai' },
    courseIds,
  );
  const state = studyState(courseIds, schedulerContent);

  expect(planSession({ ...state, focusSubjectId: 'unknown' }, schedulerContent, now, 100)).toEqual(
    planSession(state, schedulerContent, now, 100),
  );
  const singleSubjectState = { ...state, studyCourseIds: ['fixture-course'] };
  expect(
    planSession({ ...singleSubjectState, focusSubjectId: 'ai' }, schedulerContent, now, 100),
  ).toEqual(planSession(singleSubjectState, schedulerContent, now, 100));
});

test('ML Foundations gets new topics before Transformers in the AI course sequence', () => {
  const courseIds = ['ml-foundations', 'deep-learning', 'transformers-llms'];
  const topicsByCourse = Object.fromEntries(
    courseIds.map((courseId) => {
      const course = required(courseContent.coursesById.get(courseId), courseId);
      const topic = course.units.flatMap((unit) => unit.concepts)[0];
      if (!topic) throw new Error(`Missing topic in ${courseId}`);
      return [courseId, [topic]];
    }),
  );
  const schedulerContent = schedulerContentWithTopics(topicsByCourse, courseContent);
  const plan = planSession(studyState(courseIds, schedulerContent), schedulerContent, now, 200);
  const learned = plan.activities
    .filter((activity) => activity.kind === 'learn')
    .map((activity) => activity.conceptId);
  const transformersTopic = topicsByCourse['transformers-llms']?.[0];

  expect(learned).toContain(topicsByCourse['ml-foundations']?.[0]);
  expect(learned).not.toContain(transformersTopic);
});

test('a later AI course gets new learning when an earlier course is blocked on Maths', () => {
  const courseIds = ['ml-foundations', 'deep-learning'];
  const topicsByCourse = Object.fromEntries(
    courseIds.map((courseId) => {
      const course = required(courseContent.coursesById.get(courseId), courseId);
      const topic = course.units.flatMap((unit) => unit.concepts)[0];
      if (!topic) throw new Error(`Missing topic in ${courseId}`);
      return [courseId, [topic]];
    }),
  );
  const topicsContent = schedulerContentWithTopics(topicsByCourse, courseContent);
  const blockedId = topicsByCourse['ml-foundations']?.[0];
  const laterId = topicsByCourse['deep-learning']?.[0];
  if (!blockedId || !laterId) throw new Error('Missing AI sequence topics');
  const concepts = topicsContent.concepts.map((concept) =>
    concept.id === blockedId
      ? { ...concept, prereqs: [{ id: 'maths-only-prerequisite', strength: 'hard' as const }] }
      : concept,
  );
  const schedulerContent = {
    ...topicsContent,
    concepts,
    conceptsById: new Map(concepts.map((concept) => [concept.id, concept])),
  };
  const state = studyState(courseIds, schedulerContent);
  state.lessonRuns = [...hardPrerequisiteAncestors(schedulerContent, laterId)].map((conceptId) => ({
    conceptId,
    status: 'completed' as const,
  }));
  const plan = planSession(state, schedulerContent, now, 200);
  const learned = plan.activities
    .filter((activity) => activity.kind === 'learn')
    .map((activity) => activity.conceptId);

  expect(learned).not.toContain(blockedId);
  expect(learned).toContain(laterId);
});

test('AI focus allows Maths Foundations but excludes other Maths learning and reviews', () => {
  const aiCourseId = 'ml-foundations';
  const mathsCourseId = 'maths-for-ml';
  const topicsContent = schedulerContentWithTopics(
    {
      [aiCourseId]: ['vectors'],
      [mathsCourseId]: ['derivatives', 'probability-basics'],
    },
    courseContent,
  );
  const concepts = topicsContent.concepts.map((concept) => {
    if (concept.id === 'vectors') {
      return { ...concept, prereqs: [{ id: 'derivatives', strength: 'hard' as const }] };
    }
    if (concept.id === 'derivatives') return { ...concept, prereqs: [] };
    return concept;
  });
  const schedulerContent = {
    ...topicsContent,
    concepts,
    conceptsById: new Map(concepts.map((concept) => [concept.id, concept])),
  };
  const state = studyState([aiCourseId, mathsCourseId], schedulerContent);
  const probability = required(
    schedulerContent.conceptsById.get('probability-basics'),
    'probability topic',
  );
  const dimension = probability.dimensions[0];
  if (!dimension) throw new Error('Missing probability dimension');
  state.focusSubjectId = 'ai';
  state.mastery.push({ ...initialMastery(probability.id, dimension), state: 'independent' });
  state.cards = [{ conceptId: probability.id, dimension, dueAt: now.toISOString() }];
  const plan = planSession(state, schedulerContent, now, 200);
  const learnConcepts = plan.activities
    .filter((activity) => activity.kind === 'learn')
    .map((activity) => activity.conceptId);

  expect(learnConcepts).toContain('derivatives');
  expect(learnConcepts).not.toContain('probability-basics');
  expect(
    plan.activities.some(
      (activity) => activity.kind === 'review' && activity.conceptId === 'probability-basics',
    ),
  ).toBe(false);
});

test('a concept shared by two study courses is scheduled only once', () => {
  const courseIds = ['fixture-course', 'fixture-switching-course'];
  const schedulerContent = schedulerContentWithTopics({
    'fixture-course': ['linear-models'],
    'fixture-switching-course': ['linear-models'],
  });
  const state = studyState(courseIds, schedulerContent);
  const plan = planSession(state, schedulerContent, now, 180);

  expect(
    plan.activities.filter(
      (activity) => activity.kind === 'learn' && activity.conceptId === 'linear-models',
    ),
  ).toHaveLength(1);
});

test('due cards from outside the selected course remain reviews', () => {
  const concept = required(courseContent.conceptsById.get('perceptron'), 'perceptron');
  const state = {
    ...studyState(['maths-for-ml'], courseContent),
    cards: [
      {
        conceptId: concept.id,
        dimension: concept.dimensions[0] ?? 'conceptual',
        dueAt: now.toISOString(),
      },
    ],
  };
  const plan = planSession(state, courseContent, now, 120);

  expect(
    plan.activities.some(
      (activity) => activity.kind === 'learn' && activity.conceptId === concept.id,
    ),
  ).toBe(false);
  expect(
    plan.activities.some(
      (activity) => activity.kind === 'review' && activity.conceptId === concept.id,
    ),
  ).toBe(true);
});

test('an empty study set plans due reviews only', () => {
  const state = {
    ...emptyState(),
    studyCourseIds: [],
    cards: [{ conceptId: 'vectors', dimension: 'math' as const, dueAt: now.toISOString() }],
  };

  const plan = planSession(state, content, now, 60);

  expect(plan.activities.length).toBeGreaterThan(0);
  expect(plan.activities.every((activity) => activity.kind === 'review')).toBe(true);
});

test.each(['weekday', 'saturday', 'sunday'] as const)(
  'planner uses progress for the next unit paper on %s',
  (kind) => {
    const fixtureCourse = required(content.coursesById.get('fixture-course'), 'fixture course');
    const lessonRuns = (fixtureCourse.units[0]?.concepts ?? []).map((conceptId) => ({
      conceptId,
      status: 'completed' as const,
    }));
    for (const startDate of ['2000-01-01T00:00:00.000Z', '2026-01-15T00:00:00.000Z']) {
      const state = { ...emptyState(), startDate, lessonRuns };
      const plan = planSession(state, content, now, 200, kind);
      const paper = plan.activities.find((activity) => activity.kind === 'paper');
      expect(paper?.reason.summary).toBe('Optional paper for Optimization.');
    }
  },
);

test('planner caps optional paper time and uses the remaining time for a project', () => {
  const state = {
    ...emptyState(),
    lessonRuns: completedProjectPrerequisiteRuns('linreg-numpy'),
  };
  const plan = planSession(state, content, now, 200);
  const paper = plan.activities.find((activity) => activity.kind === 'paper');
  expect(paper?.plannedMinutes).toBe(90);
  expect(paper?.reason.summary).toBe('Optional paper for ML fundamentals.');
  expect(
    plan.activities.find((activity) => activity.kind === 'lab')?.plannedMinutes,
  ).toBeGreaterThan(0);
});

test('planner omits paper reading when all current-unit papers are completed', () => {
  const papers = content.coursesById.get('fixture-course')?.units[0]?.papers ?? [];
  const state = {
    ...emptyState(),
    completedPaperIds: papers,
  };
  const plan = planSession(state, content, now, 200);
  expect(plan.activities.some((activity) => activity.kind === 'paper')).toBe(false);
});

test('planner omits paper reading when less than 30 minutes remain', () => {
  const state = emptyState();
  const plan = planSession(state, content, now, 35);
  expect(plan.activities.some((activity) => activity.kind === 'paper')).toBe(false);
});

test('due reviews use at most 30% of a normal budget', () => {
  const budget = 60;
  const state = emptyState();
  state.cards = ['vectors', 'derivatives', 'linear-models'].map((conceptId) => ({
    conceptId,
    dimension: 'math',
    dueAt: now.toISOString(),
  }));
  const plan = planSession(state, content, now, budget);
  const reviewMinutes = plan.activities
    .filter((activity) => activity.kind === 'review')
    .reduce((sum, activity) => sum + activity.plannedMinutes, 0);

  expect(reviewMinutes).toBeLessThanOrEqual(Math.floor(budget * 0.3));
});

test('non-due review candidates do not reserve the fresh-lesson budget', () => {
  const vectors = required(courseContent.conceptsById.get('vectors'), 'vectors concept');
  const concepts = courseContent.concepts.map((concept) =>
    concept.id === 'vectors' ? { ...concept, est_minutes: 20 } : concept,
  );
  const index: ContentIndex = {
    ...courseContent,
    concepts,
    conceptsById: new Map(concepts.map((concept) => [concept.id, concept])),
  };
  const state = studyState(['maths-for-ml'], index);
  state.activeCourseId = 'maths-for-ml';
  state.studyCourseIds = ['maths-for-ml'];
  const reviewedAt = new Date('2025-12-01T12:00:00.000Z');
  const futureDueAt = new Date('2026-02-01T00:00:00.000Z');
  state.cards = [
    {
      conceptId: vectors.id,
      dimension: 'math',
      dueAt: futureDueAt.toISOString(),
      fsrs: {
        ...scheduleReview(newReviewCard(reviewedAt), reviewedAt, Rating.Good, 'UTC', false).card,
        state: State.Review,
        due: futureDueAt,
      },
    },
  ];

  const plan = planSession(state, index, now, 20);

  expect(plan.activities).toContainEqual(
    expect.objectContaining({
      kind: 'learn',
      conceptId: 'vectors',
      plannedMinutes: 20,
    }),
  );
});

test('review urgency selects an overdue off-path topic when the cap fits one review', () => {
  const fixture = reviewQueueFixture(2, 1, 6);
  const inUnit = required(fixture.topicIds[0], 'in-unit review topic');
  const offPath = required(fixture.topicIds[1], 'off-path review topic');
  const state = emptyState();
  state.activeCourseId = 'fixture-course';
  state.studyCourseIds = ['fixture-course'];
  state.mastery = fixture.topicIds.map((conceptId) => ({
    ...initialMastery(conceptId, 'math'),
    state: 'independent' as const,
  }));
  state.cards = [
    { conceptId: inUnit, dimension: 'math', dueAt: now.toISOString(), retrievability: 0.9 },
    {
      conceptId: offPath,
      dimension: 'math',
      dueAt: new Date(now.getTime() - 4 * 86_400_000).toISOString(),
      retrievability: 0.6,
    },
  ];

  const plan = planSession(state, fixture.index, now, 60);
  const selectedTopics = plannedReviewTopics(plan, fixture.index);
  const plannedMinutes = plan.activities
    .filter((activity) => activity.kind === 'review')
    .reduce((sum, activity) => sum + activity.plannedMinutes, 0);
  const inUnitCard = required(state.cards[0], 'in-unit review card');
  const offPathCard = required(state.cards[1], 'off-path review card');
  const inUnitReview = planSession(
    { ...state, cards: [inUnitCard] },
    fixture.index,
    now,
    60,
  ).activities.find((activity) => activity.kind === 'review');
  const offPathReview = planSession(
    { ...state, cards: [offPathCard] },
    fixture.index,
    now,
    60,
  ).activities.find((activity) => activity.kind === 'review');
  const score = (activity: PlannedActivity | undefined) => {
    if (!activity) throw new Error('Expected a review activity');
    const weighted = Object.entries(activity.reason.terms).reduce(
      (total, [term, value]) =>
        total + value * SCHEDULER_CONFIG.weights[term as keyof typeof SCHEDULER_CONFIG.weights],
      0,
    );
    return weighted / Math.sqrt(activity.plannedMinutes);
  };

  expect(selectedTopics).toEqual([offPath]);
  expect(plannedMinutes).toBe(18);
  expect(score(inUnitReview)).toBeGreaterThan(score(offPathReview));
  expect(offPathReview?.reason.terms.review).toBeGreaterThan(
    inUnitReview?.reason.terms.review ?? 0,
  );
});

test('an overdue review outranks a higher-scoring non-overdue review when only one fits', () => {
  const fixture = reviewQueueFixture(2, 1, 2);
  const highScoring = required(fixture.topicIds[0], 'high-scoring review topic');
  const overdue = required(fixture.topicIds[1], 'overdue review topic');
  const exercises = fixture.index.exercises.map((exercise) =>
    exercise.concept === overdue ? { ...exercise, est_minutes: 6 } : exercise,
  );
  const index: ContentIndex = {
    ...fixture.index,
    exercises,
    exercisesById: new Map(exercises.map((exercise) => [exercise.id, exercise])),
    exercisesByConcept: new Map(
      [...fixture.index.exercisesByConcept].map(([conceptId, conceptExercises]) => [
        conceptId,
        conceptId === overdue
          ? conceptExercises.map((exercise) => ({ ...exercise, est_minutes: 6 }))
          : conceptExercises,
      ]),
    ),
  };
  const state = emptyState();
  state.activeCourseId = 'fixture-course';
  state.studyCourseIds = ['fixture-course'];
  state.mastery = fixture.topicIds.map((conceptId) => ({
    ...initialMastery(conceptId, 'math'),
    state: 'independent' as const,
  }));
  state.cards = [
    { conceptId: highScoring, dimension: 'math', dueAt: now.toISOString(), retrievability: 0.1 },
    {
      conceptId: overdue,
      dimension: 'math',
      dueAt: new Date(now.getTime() - 3 * 86_400_000).toISOString(),
      retrievability: 0.6,
    },
  ];
  const candidateScore = (conceptId: string) => {
    const plan = planSession(
      { ...state, cards: state.cards.filter((card) => card.conceptId === conceptId) },
      index,
      now,
      20,
    );
    const activity = plan.activities.find((candidate) => candidate.kind === 'review');
    if (!activity) throw new Error(`Expected a review for ${conceptId}`);
    const weighted = Object.entries(activity.reason.terms).reduce(
      (total, [term, value]) =>
        total + value * SCHEDULER_CONFIG.weights[term as keyof typeof SCHEDULER_CONFIG.weights],
      0,
    );
    return { activity, score: weighted / Math.sqrt(activity.plannedMinutes) };
  };
  const highScoringReview = candidateScore(highScoring);
  const overdueReview = candidateScore(overdue);

  const plan = planSession(state, index, now, 20);

  expect(highScoringReview.score).toBeGreaterThan(overdueReview.score);
  expect(highScoringReview.activity.plannedMinutes).toBe(6);
  expect(overdueReview.activity.plannedMinutes).toBe(18);
  expect(plannedReviewTopics(plan, index)).toEqual([overdue]);
});

test('two-day-overdue reviews bypass a full cap before new lessons are planned', () => {
  const fixture = reviewQueueFixture(3, 0, 4);
  const oldest = required(fixture.topicIds[0], 'oldest review topic');
  const overdue = required(fixture.topicIds[1], 'two-day-overdue review topic');
  const fixtureCourse = required(fixture.index.coursesById.get('fixture-course'), 'fixture course');
  const courses = fixture.index.courses.map((course) =>
    course.id === 'fixture-course'
      ? {
          ...course,
          units: course.units.map((unit, index) =>
            index === 0 ? { ...unit, concepts: ['vectors'] } : unit,
          ),
        }
      : course,
  );
  const index: ContentIndex = {
    ...fixture.index,
    courses,
    coursesById: new Map(courses.map((course) => [course.id, course])),
  };
  const state = emptyState();
  state.activeCourseId = fixtureCourse.id;
  state.studyCourseIds = [fixtureCourse.id];
  state.mastery = fixture.topicIds.map((conceptId) => ({
    ...initialMastery(conceptId, 'math'),
    state: 'independent' as const,
  }));
  state.cards = [
    {
      conceptId: oldest,
      dimension: 'math',
      dueAt: new Date(now.getTime() - 3 * 86_400_000).toISOString(),
      retrievability: 0.9,
    },
    {
      conceptId: overdue,
      dimension: 'math',
      dueAt: new Date(now.getTime() - 2 * 86_400_000).toISOString(),
      retrievability: 0.6,
    },
  ];

  const baseline = planSession({ ...state, cards: state.cards.slice(0, 1) }, index, now, 42);
  const plan = planSession(state, index, now, 42);
  const explanations = explainReviewSelection(state, index, now, 42);
  const learnMinutes = (activities: PlannedActivity[]) =>
    activities
      .filter((activity) => activity.kind === 'learn')
      .reduce((sum, activity) => sum + activity.plannedMinutes, 0);

  expect(plannedReviewTopics(plan, index)).toEqual(expect.arrayContaining([oldest, overdue]));
  expect(explanations.find((result) => result.conceptId === oldest)).toMatchObject({
    result: 'selected:overdue',
    reviewMinutes: 12,
  });
  expect(explanations.find((result) => result.conceptId === overdue)).toMatchObject({
    result: 'selected:overdue',
    reviewMinutes: 24,
  });
  expect(learnMinutes(baseline.activities)).toBe(20);
  expect(learnMinutes(plan.activities)).toBe(0);
});

test('a review due one local day ago can still be deferred by the cap', () => {
  const fixture = reviewQueueFixture(2, 0, 6);
  const deferred = required(fixture.topicIds[0], 'one-day-old topic');
  const current = required(fixture.topicIds[1], 'current due topic');
  const state = emptyState();
  state.mastery = fixture.topicIds.map((conceptId) => ({
    ...initialMastery(conceptId, 'math'),
    state: 'independent' as const,
  }));
  state.cards = [
    {
      conceptId: deferred,
      dimension: 'math',
      dueAt: new Date(now.getTime() - 86_400_000).toISOString(),
      retrievability: 0.9,
    },
    {
      conceptId: current,
      dimension: 'math',
      dueAt: now.toISOString(),
      retrievability: 0.1,
    },
  ];

  const explanations = explainReviewSelection(state, fixture.index, now, 60);

  expect(explanations.find((result) => result.conceptId === deferred)?.result).toBe(
    'rejected:reviewMinuteCap',
  );
  expect(explanations.find((result) => result.conceptId === current)?.result).toBe('selected');
});

test('the overdue threshold uses Los Angeles local dates across midnight', () => {
  const fixture = reviewQueueFixture(2, 0, 6);
  const deferred = required(fixture.topicIds[0], 'boundary review topic');
  const current = required(fixture.topicIds[1], 'current review topic');
  const state = emptyState();
  state.timezone = 'America/Los_Angeles';
  state.mastery = fixture.topicIds.map((conceptId) => ({
    ...initialMastery(conceptId, 'math'),
    state: 'independent' as const,
  }));
  state.cards = [
    {
      conceptId: deferred,
      dimension: 'math',
      dueAt: '2026-01-13T07:30:00.000Z',
      retrievability: 0.9,
    },
    {
      conceptId: current,
      dimension: 'math',
      dueAt: '2026-01-14T07:59:00.000Z',
      retrievability: 0.1,
    },
  ];

  const beforeThreshold = explainReviewSelection(
    state,
    fixture.index,
    new Date('2026-01-14T07:59:00.000Z'),
    60,
  );
  const atThreshold = explainReviewSelection(
    state,
    fixture.index,
    new Date('2026-01-14T08:30:00.000Z'),
    60,
  );

  expect(beforeThreshold.find((result) => result.conceptId === deferred)?.result).toBe(
    'rejected:reviewMinuteCap',
  );
  expect(atThreshold.find((result) => result.conceptId === deferred)?.result).toBe(
    'selected:overdue',
  );
});

test('an old wrong attempt no longer outranks an equally due topic after a later correct review', () => {
  const fixture = reviewQueueFixture(2, 0, 6);
  const noOldFailure = required(fixture.topicIds[0], 'topic without an old failure');
  const recoveredTopic = required(fixture.topicIds[1], 'recovered review topic');
  const state = emptyState();
  state.mastery = fixture.topicIds.map((conceptId) => ({
    ...initialMastery(conceptId, 'math'),
    state: 'independent' as const,
  }));
  state.cards = [noOldFailure, recoveredTopic].map((conceptId) => ({
    conceptId,
    dimension: 'math' as const,
    dueAt: now.toISOString(),
    retrievability: 0.7,
  }));
  state.recentAttempts = [
    {
      conceptId: recoveredTopic,
      exerciseId: 'old-wrong-exercise',
      dimension: 'math',
      correct: 0,
      itemRole: 'review',
      createdAt: '2025-12-10T12:00:00.000Z',
    },
    {
      conceptId: recoveredTopic,
      exerciseId: 'later-correct-exercise',
      dimension: 'math',
      correct: 1,
      itemRole: 'review',
      createdAt: '2025-12-20T12:00:00.000Z',
    },
  ];

  const plan = planSession(state, fixture.index, now, 60);

  expect(plannedReviewTopics(plan, fixture.index)).toEqual([noOldFailure]);
});

test('two-day overdue guarantees prevent longer deferrals under a 1.67x cap load', () => {
  const fixture = reviewQueueFixture(32, 30, 2);
  const firstOffPath = required(fixture.offPathTopicIds[0], 'first off-path topic');
  const secondOffPath = required(fixture.offPathTopicIds[1], 'second off-path topic');
  const state = emptyState();
  state.activeCourseId = 'fixture-course';
  state.studyCourseIds = ['fixture-course'];
  state.mastery = fixture.topicIds.map((conceptId) => ({
    ...initialMastery(conceptId, 'math'),
    state: 'independent' as const,
  }));
  state.cards = [
    ...fixture.inUnitTopicIds.slice(0, 3).map((conceptId) => ({
      conceptId,
      dimension: 'math' as const,
      dueAt: now.toISOString(),
      retrievability: 0.9,
    })),
    ...[firstOffPath, secondOffPath].map((conceptId) => ({
      conceptId,
      dimension: 'math' as const,
      dueAt: now.toISOString(),
      retrievability: 0.6,
    })),
  ];

  let nextTopic = 3;
  const deferralStreaks = new Map<string, number>();
  let longestDeferral = 0;
  for (let day = 0; day < 10; day += 1) {
    const at = new Date(now.getTime() + day * 86_400_000);
    const dueCards = [...state.cards];
    expect(dueCards).toHaveLength(5);
    expect((dueCards.length * 6) / Math.floor(60 * 0.3)).toBeCloseTo(1.67, 1);
    const plan = planSession(state, fixture.index, at, 60);
    const selected = new Set(plannedReviewTopics(plan, fixture.index));
    expect(selected.size).toBe(3);
    for (const card of dueCards) {
      if (selected.has(card.conceptId)) {
        deferralStreaks.delete(card.conceptId);
      } else {
        const streak = (deferralStreaks.get(card.conceptId) ?? 0) + 1;
        deferralStreaks.set(card.conceptId, streak);
        longestDeferral = Math.max(longestDeferral, streak);
      }
    }
    state.cards = dueCards.filter((card) => !selected.has(card.conceptId));
    if (day < 9) {
      state.cards.push(
        ...fixture.inUnitTopicIds.slice(nextTopic, nextTopic + 3).map((conceptId) => ({
          conceptId,
          dimension: 'math' as const,
          dueAt: new Date(at.getTime() + 86_400_000).toISOString(),
          retrievability: 0.9,
        })),
      );
      nextTopic += 3;
    }
  }

  expect(longestDeferral).toBeLessThanOrEqual(2);
});

test('planner schedules an uncovered due review within the full budget despite the review cap', () => {
  const state = emptyState();
  state.cards = [
    {
      conceptId: 'vectors',
      dimension: 'math',
      dueAt: now.toISOString(),
    },
  ];

  const plan = planSession(state, content, now, 10);

  expect(plan.activities.filter((activity) => activity.kind === 'review')).toHaveLength(1);
});

test('final plan keeps due reviews before newly selected lessons', () => {
  const state = studyState(['fixture-course'], content);
  state.cards = [
    {
      conceptId: 'gradients',
      dimension: 'math',
      dueAt: now.toISOString(),
    },
  ];

  const plan = planSession(state, content, now, 60);
  const reviewIndex = plan.activities.findIndex((activity) => activity.kind === 'review');
  const learnIndex = plan.activities.findIndex((activity) => activity.kind === 'learn');

  expect(reviewIndex).toBeGreaterThanOrEqual(0);
  expect(learnIndex).toBeGreaterThan(reviewIndex);
});
