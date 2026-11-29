import { Rating, State } from 'ts-fsrs';
import type { LearnPayload } from '../api/course.js';
import type { TodayPayload } from '../api/sessions.js';
import type { ContentEdge, ContentIndex } from '../course/types.js';
import {
  retrievability as fsrsRetrievability,
  newReviewCard,
  scheduleReview,
} from '../memory/fsrs.js';
import { initialMastery } from '../memory/types.js';
import type { AuditReviewCardInsert, SimulatorAudit, SimulatorFixtures } from './audit.js';
import type { SimulatorDriver } from './driver.js';
import { auditCoursePage } from './invariants/course-page.js';
import type { SimulationProfile } from './profiles.js';
import { readProgress } from './reads.js';
import type { ProfileRuntime } from './runtime-types.js';
import { auditHome } from './simulation-audits.js';
import { fetchCoursePage } from './simulation-courses.js';

const graphRemovedConcepts = new Set([
  'inverses-linear-systems',
  'rank-span',
  'orthogonality-projections',
]);
const graphCourseId = 'maths-for-ml';
const graphMilestoneConceptId = 'eigen-svd';

export function toGraphChangeContent(content: ContentIndex): ContentIndex {
  const concepts = content.concepts
    .filter((concept) => !graphRemovedConcepts.has(concept.id))
    .map((concept) =>
      concept.id === graphMilestoneConceptId
        ? {
            ...concept,
            prereqs: [
              { id: 'matrices', strength: 'hard' as const },
              { id: 'determinants', strength: 'hard' as const },
            ],
          }
        : concept,
    );
  const conceptsById = new Map(concepts.map((concept) => [concept.id, concept]));
  const courses = content.courses.map((course) => ({
    ...course,
    units: course.units.map((unit) => ({
      ...unit,
      concepts: unit.concepts.filter((conceptId) => !graphRemovedConcepts.has(conceptId)),
    })),
  }));
  const coursesById = new Map(courses.map((course) => [course.id, course]));
  const edges: ContentEdge[] = concepts.flatMap((concept) =>
    concept.prereqs.map((prerequisite) => ({
      conceptId: concept.id,
      prerequisiteId: prerequisite.id,
      strength: prerequisite.strength,
    })),
  );
  const confusablesById = new Map(
    [...content.confusablesById]
      .filter(([conceptId]) => conceptsById.has(conceptId))
      .map(([conceptId, related]) => [
        conceptId,
        new Set([...related].filter((relatedId) => conceptsById.has(relatedId))),
      ]),
  );
  return {
    ...content,
    concepts,
    conceptsById,
    courses,
    coursesById,
    edges,
    confusablesById,
  };
}

export function scriptedScenarioContent(
  profile: SimulationProfile,
  content: ContentIndex,
): ContentIndex {
  const concepts = content.concepts.map((concept) => {
    if (concept.id === 'supervised-learning') {
      const weight =
        profile === 'scenario-p14-fallback'
          ? 1
          : profile === 'scenario-p17-covering'
            ? 0.02
            : undefined;
      return {
        ...concept,
        est_minutes: 15,
        encompassings: [
          ...(concept.encompassings ?? []).filter(({ id }) => id !== 'vectors'),
          ...(weight === undefined ? [] : [{ id: 'vectors', weight }]),
        ],
      };
    }
    if (profile === 'scenario-p17-covering' && concept.id === 'vectors') {
      return {
        ...concept,
        encompassings: [
          ...(concept.encompassings ?? []).filter(({ id }) => id !== 'linear-models'),
          { id: 'linear-models', weight: 0.1 },
        ],
      };
    }
    return concept;
  });
  const exercises = content.exercises.map((exercise) => {
    if (exercise.concept === 'vectors' && exercise.dimension === 'math') {
      return { ...exercise, est_minutes: 3 };
    }
    if (
      exercise.concept === 'linear-models' &&
      exercise.dimension === 'math' &&
      profile === 'scenario-p17-covering'
    ) {
      return { ...exercise, est_minutes: 8 };
    }
    return exercise;
  });
  const conceptsById = new Map(concepts.map((concept) => [concept.id, concept]));
  const exercisesById = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const updateExercises = (items: typeof exercises) =>
    items.map((exercise) => exercisesById.get(exercise.id) ?? exercise);
  return {
    ...content,
    concepts,
    conceptsById,
    exercises,
    exercisesById,
    exercisesByConcept: new Map(
      [...content.exercisesByConcept].map(([conceptId, items]) => [
        conceptId,
        updateExercises(items),
      ]),
    ),
    exercisesByDimension: new Map(
      [...content.exercisesByDimension].map(([dimension, items]) => [
        dimension,
        updateExercises(items),
      ]),
    ),
    exercisesByRole: new Map(
      [...content.exercisesByRole].map(([role, items]) => [role, updateExercises(items)]),
    ),
  };
}

function scriptedScenarioReviewCard(
  userId: string,
  conceptId: string,
  dueAt: Date,
  stability: number,
  targetRetrievability?: number,
): AuditReviewCardInsert {
  const reviewedAt = new Date(
    dueAt.getTime() - (targetRetrievability === undefined ? 44 : 5_000) * 86_400_000,
  );
  const scheduled = scheduleReview(
    newReviewCard(reviewedAt),
    reviewedAt,
    Rating.Good,
    'UTC',
    false,
  ).card;
  if (targetRetrievability !== undefined) {
    let lower = 0.001;
    let upper = 1_000_000;
    for (let attempt = 0; attempt < 64; attempt += 1) {
      const candidate = (lower + upper) / 2;
      const candidateRetrievability = fsrsRetrievability(
        { ...scheduled, stability: candidate },
        dueAt,
        process.env.NODE_ENV !== 'test',
      );
      if (candidateRetrievability < targetRetrievability) {
        lower = candidate;
      } else {
        upper = candidate;
      }
    }
    stability = (lower + upper) / 2;
  }
  return {
    userId,
    conceptId,
    dimension: 'math',
    fsrs: { ...scheduled, state: State.Review, stability, due: dueAt },
    dueAt,
    lastReviewAt: reviewedAt,
    reps: scheduled.reps,
    lapses: scheduled.lapses,
  };
}

export async function seedScriptedScenario(
  fixtures: SimulatorFixtures,
  userId: string,
  profile: SimulationProfile,
  content: ContentIndex,
  now: Date,
): Promise<void> {
  const freshConceptId = 'supervised-learning';
  const masteryRows = content.concepts
    .filter((concept) => concept.id !== freshConceptId)
    .flatMap((concept) =>
      concept.dimensions.map((dimension) => {
        const record = initialMastery(concept.id, dimension);
        return {
          userId,
          conceptId: concept.id,
          dimension,
          state: 'independent' as const,
          provisional: false,
          inferred: false,
          evidence: {
            independentItemIds: record.independentItemIds,
            independentDeterministicCount: 1,
            lastIndependentCorrect: true,
            attempts: record.attempts,
          },
          lastAssessedAt: now,
          lastIndependentAt: now,
          firstIndependentAt: now,
        };
      }),
    );
  const cards =
    profile === 'scenario-p14-fallback'
      ? [scriptedScenarioReviewCard(userId, 'vectors', now, 30)]
      : profile === 'scenario-p17-covering'
        ? [
            scriptedScenarioReviewCard(userId, 'vectors', now, 30),
            scriptedScenarioReviewCard(userId, 'linear-models', now, 30),
          ]
        : [
            scriptedScenarioReviewCard(
              userId,
              'vectors',
              new Date(now.getTime() - 2 * 86_400_000),
              30,
            ),
          ];
  await fixtures.seedScriptedScenario({
    userId,
    now,
    courseId: 'fixture-course',
    masteryRows,
    reviewCards: cards,
  });
}

export async function maybeSwitchGraphContent(
  api: SimulatorDriver,
  audit: SimulatorAudit,
  runtime: ProfileRuntime,
  day: number,
  courseId: string | undefined,
  realContent: ContentIndex,
  graphContent: ContentIndex,
  now: Date,
) {
  if (
    runtime.profile !== 'graph-change' ||
    runtime.report.graphChangeDay !== undefined ||
    courseId !== graphCourseId
  ) {
    return graphContent;
  }
  const run = await audit.latestLessonRun(api.userId ?? '', graphMilestoneConceptId);
  if (run?.status !== 'completed') return graphContent;

  api.setContent(realContent);
  runtime.report.graphChangeDay = day;
  const progress = await readProgress(audit, api.userId ?? '');
  const today = await api.require<TodayPayload>({ kind: 'today' }, now);
  const learn = await api.require<LearnPayload>({ kind: 'learn' }, now);
  const page = await fetchCoursePage(api, now, graphCourseId);
  await auditHome(api, now, runtime, day, courseId, today, learn, progress, realContent);
  auditCoursePage(runtime, day, graphCourseId, page, progress, realContent);
  return realContent;
}
