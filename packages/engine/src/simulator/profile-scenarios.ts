import { Rating, State } from 'ts-fsrs';
import type { LearnPayload } from '../api/course.js';
import type { TodayPayload } from '../api/sessions.js';
import type { ContentIndex } from '../course/types.js';
import { keyPrereqsForPoint } from '../graph/prerequisites.js';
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
import type { ProfileSimulationReport } from './report-types.js';
import type { ProfileRuntime } from './runtime-types.js';
import { auditHome } from './simulation-audits.js';
import { fetchCoursePage } from './simulation-courses.js';

type ScenarioTarget = NonNullable<ProfileSimulationReport['scenarioTarget']>;

export function selectScenarioTarget(
  content: ContentIndex,
  profile: SimulationProfile,
  courseIds?: readonly string[],
): ScenarioTarget | undefined {
  if (profile !== 'gap' && profile !== 'graph-change') return undefined;
  const courses = content.courses.filter((course) => !courseIds || courseIds.includes(course.id));
  const selectedTopics = new Set(
    courses.flatMap((course) => course.units.flatMap((unit) => unit.concepts)),
  );
  for (const course of courses) {
    const topics = new Set(course.units.flatMap((unit) => unit.concepts));
    for (const conceptId of topics) {
      const concept = content.conceptsById.get(conceptId);
      const lesson = content.lessonsByConcept.get(conceptId);
      if (concept?.status !== 'authored' || !lesson) continue;
      const candidates =
        profile === 'gap'
          ? (lesson.knowledge_points ?? []).flatMap((point) =>
              keyPrereqsForPoint(content, conceptId, point.id),
            )
          : concept.prereqs.filter((edge) => edge.strength === 'hard').map((edge) => edge.id);
      const prerequisiteId = candidates.find(
        (id) =>
          selectedTopics.has(id) &&
          content.lessonsByConcept.has(id) &&
          content.conceptsById.get(id)?.status === 'authored',
      );
      if (prerequisiteId) return { courseId: course.id, conceptId, prerequisiteId };
    }
  }
  return undefined;
}

export function toGraphChangeContent(content: ContentIndex, target: ScenarioTarget): ContentIndex {
  // Start with one missing prerequisite and restore the authored edge after the lesson.
  const concepts = content.concepts.map((concept) =>
    concept.id === target.conceptId
      ? { ...concept, prereqs: concept.prereqs.filter((edge) => edge.id !== target.prerequisiteId) }
      : concept,
  );
  return {
    ...content,
    concepts,
    conceptsById: new Map(concepts.map((concept) => [concept.id, concept])),
    edges: content.edges.filter(
      (edge) =>
        edge.conceptId !== target.conceptId || edge.prerequisiteId !== target.prerequisiteId,
    ),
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
  const target = runtime.report.scenarioTarget;
  if (
    !target ||
    runtime.profile !== 'graph-change' ||
    runtime.report.graphChangeDay !== undefined ||
    !courseId
  ) {
    return graphContent;
  }
  const run = await audit.latestLessonRun(api.userId ?? '', target.conceptId);
  if (run?.status !== 'completed') return graphContent;

  api.setContent(realContent);
  runtime.report.graphChangeDay = day;
  const progress = await readProgress(audit, api.userId ?? '');
  const today = await api.require<TodayPayload>({ kind: 'today' }, now);
  const learn = await api.require<LearnPayload>({ kind: 'learn' }, now);
  const page = await fetchCoursePage(api, now, target.courseId);
  await auditHome(api, now, runtime, day, courseId, today, learn, progress, realContent);
  auditCoursePage(runtime, day, target.courseId, page, progress, realContent);
  return realContent;
}
