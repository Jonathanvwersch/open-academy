import { Rating, State } from 'ts-fsrs';
import type { CourseCatalogPayload, CoursePayload, LearnPayload } from '../api/course.js';
import type { SessionActivity, SessionPayload, TodayPayload } from '../api/sessions.js';
import type { ContentEdge, ContentIndex } from '../course/types.js';
import { topicIsComplete } from '../graph/course-status.js';
import { buildEncompassingIndex } from '../graph/encompassing.js';
import { masteryKey } from '../graph/prerequisites.js';
import {
  retrievability as fsrsRetrievability,
  isDueToday,
  newReviewCard,
  scheduleReview,
  startOfNextCalendarDay,
} from '../memory/fsrs.js';
import { initialMastery } from '../memory/types.js';
import { SCHEDULER_CONFIG } from '../planner/config.js';
import { explainReviewSelection, explainReviewSelectionForReplan } from '../planner/scheduler.js';
import type { PlannedActivity, SchedulerState } from '../planner/types.js';
import { processActivity } from './activity-actions.js';
import type { AuditReviewCardInsert, SimulatorAudit, SimulatorFixtures } from './audit.js';
import { answerForProfile, decisionRandom, recordOutcome } from './decisions.js';
import type { SimulatorDriver, SimulatorDriverFactory } from './driver.js';
import { databaseCardEvidence, emptyViolationEvidence, schedulerCardEvidence } from './evidence.js';
import { addViolation, markChecked } from './invariants/audit-support.js';
import { auditCompressionPlan } from './invariants/compression-plan.js';
import {
  auditCoursePage,
  checkLessonReadiness,
  checkProjectReadiness,
  coursePageTopics,
  hardAncestorClosure,
  isDone,
  offerProject,
} from './invariants/course-page.js';
import { checkedInvariantIds, invariants } from './invariants/identifiers.js';
import {
  auditP11DescendantCard,
  auditP15Trace,
  type P15TraceEvent,
  p15CardIdentity,
} from './invariants/prerequisite-reset.js';
import { auditQuizOffer, P28Audit } from './invariants/quiz.js';
import { dueCardKey, dueTopicsCoveredByForAudit } from './invariants/review-coverage.js';
import {
  newActivitiesForReplan,
  p5HasNoWorkWindow,
  p6HasFeasibleOverdueReview,
  scenarioCourseFilterSkipReason,
  validateSimulationCourseIds,
} from './invariants/review-plan.js';
import { auditSavedSessionPlan } from './invariants/saved-plan.js';
import {
  auditPlacementGrants,
  emptyPlacementAuditState,
  recordLessonRunsAtWithdrawal,
  recordOverplacement,
} from './placement.js';
import { isScriptedScenarioProfile, type SimulationProfile } from './profiles.js';
import { readProgress } from './reads.js';
import type {
  CheckedInvariantCounts,
  DailySimulationStats,
  GapLessonTimeline,
  InvariantId,
  LearnerSimulationOptions,
  LearnerSimulationReport,
  ProfileSimulationReport,
  RemediationSimulationReport,
  SimulatedSessionOffer,
  SimulationViolation,
} from './report-types.js';
import {
  isReviewActivity,
  type LearnerProgress,
  type ProfileRuntime,
  type SimActivity,
} from './runtime-types.js';
import { dateAfter, localDate, localNoon } from './time.js';
import { processTimedQuiz } from './timed-quiz.js';
import { list, numeric, object, text } from './value.js';

const graphRemovedConcepts = new Set([
  'inverses-linear-systems',
  'rank-span',
  'orthogonality-projections',
]);
const graphCourseId = 'maths-for-ml';
const graphMilestoneConceptId = 'eigen-svd';
function seedFor(profile: SimulationProfile): number {
  let seed = 2_166_136_261;
  for (const character of profile) {
    seed = Math.imul(seed ^ character.charCodeAt(0), 16_777_619);
  }
  return seed >>> 0;
}

function courseRows(catalog: CourseCatalogPayload) {
  return catalog.subjects.flatMap((subject) => subject.courses);
}

function sessionOffer(activity: SimActivity): SimulatedSessionOffer {
  return {
    kind: activity.kind,
    ...(activity.conceptId ? { conceptId: activity.conceptId } : {}),
    ...(activity.projectId ? { projectId: activity.projectId } : {}),
    ...(activity.paperId ? { paperId: activity.paperId } : {}),
    ...(activity.reviewTopics ? { reviewTopics: activity.reviewTopics } : {}),
  };
}

function toGraphChangeContent(content: ContentIndex): ContentIndex {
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

function setP5EvidenceContext(runtime: ProfileRuntime, day: number) {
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

function scriptedScenarioContent(profile: SimulationProfile, content: ContentIndex): ContentIndex {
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

async function seedScriptedScenario(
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

async function auditHome(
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

async function auditSessionActivity(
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

function weakPrereqsForProfile(profile: SimulationProfile): string[] {
  return profile === 'gap' ? ['logistic-regression'] : [];
}

async function fetchCourseCatalog(api: SimulatorDriver, now: Date): Promise<CourseCatalogPayload> {
  return api.require<CourseCatalogPayload>({ kind: 'courseCatalog' }, now);
}

async function fetchCoursePage(
  api: SimulatorDriver,
  now: Date,
  courseId: string,
): Promise<CoursePayload> {
  return api.require<CoursePayload>({ kind: 'course', courseId: courseId }, now);
}

async function startCourse(
  api: SimulatorDriver,
  content: ContentIndex,
  runtime: ProfileRuntime,
  courseId: string,
  now: Date,
  day: number,
): Promise<void> {
  await api.require({ kind: 'setActiveCourse', body: { courseId } }, now);
  const overplaced = runtime.profile === 'overplaced';
  if (runtime.profile !== 'placement' && !overplaced) {
    await api.require(
      { kind: 'startCourse', courseId: courseId, body: { method: 'beginning' } },
      now,
    );
    return;
  }
  const placement = object(await api.require({ kind: 'startPlacement', body: { courseId } }, now));
  const placementId = text(placement.id);
  if (!placementId) throw new Error('Placement start did not return a run id');
  const course = content.coursesById.get(courseId);
  const topics = [...new Set(course?.units.flatMap((unit) => unit.concepts) ?? [])].filter(
    (conceptId) => content.conceptsById.get(conceptId)?.status !== 'stub',
  );
  const knownTopics = new Set(topics.slice(0, Math.ceil(topics.length / 3)));
  const guessedTopics = new Set(
    overplaced ? topics.slice(knownTopics.size, Math.ceil((topics.length * 2) / 3)) : [],
  );
  for (const conceptId of knownTopics) runtime.placement.trulyKnown.add(conceptId);
  for (let step = 0; step < 64; step += 1) {
    const next = object(
      await api.require({ kind: 'placementNext', placementId: placementId }, now),
    );
    const exercise = object(next.exercise);
    const exerciseId = text(exercise.id);
    if (!exerciseId) break;
    const conceptId = text(exercise.concept) ?? text(next.conceptId) ?? '';
    const guessed = guessedTopics.has(conceptId);
    const know = knownTopics.has(conceptId) || guessed;
    const targetSeconds = content.exercisesById.get(exerciseId)?.target_seconds ?? 90;
    const body = know
      ? {
          exerciseId,
          answer: answerForProfile(content, exerciseId, 0, true),
          ...(overplaced ? { durationMs: guessed ? targetSeconds * 3_000 : 5_000 } : {}),
        }
      : { exerciseId, dontKnow: true };
    const result = object(
      await api.require({ kind: 'placementAnswer', placementId: placementId, body: body }, now),
    );
    recordOutcome(runtime, conceptId, day, know ? numeric(result.correct, 1) : 0);
    if (result.complete === true || result.completed === true) break;
  }
  await api.require({ kind: 'placementResults', placementId: placementId }, now);
  if (overplaced && api.userId) {
    await recordOverplacement(api.audit, api.userId, runtime.placement);
  }
}

function newTopicsCompleted(before: CoursePayload, after: CoursePayload): number {
  const completedBefore = new Set(
    coursePageTopics(before)
      .filter((topic) => topic.status === 'complete')
      .map((topic) => topic.conceptId),
  );
  return coursePageTopics(after).filter(
    (topic) => topic.status === 'complete' && !completedBefore.has(topic.conceptId),
  ).length;
}

async function reviewCardAudit(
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

export function attributeActivityLogs<T extends { id: string }>(
  beforeIds: ReadonlySet<string>,
  afterLogs: readonly T[],
  checkedIds: Set<string>,
): T[] {
  const newLogs = afterLogs.filter(({ id }) => !beforeIds.has(id) && !checkedIds.has(id));
  for (const { id } of afterLogs) checkedIds.add(id);
  return newLogs;
}

/** The API skips planned work that a placement withdrawal no longer unlocks. */
async function activityWasSkipped(audit: SimulatorAudit, activityId: string): Promise<boolean> {
  const status = await audit.activityStatus(activityId);
  return status === 'skipped';
}

async function processActivityWithMetrics(
  api: SimulatorDriver,
  audit: SimulatorAudit,
  content: ContentIndex,
  runtime: ProfileRuntime,
  now: Date,
  timeZone: string,
  day: number,
  courseId: string,
  sessionId: string,
  activity: SimActivity,
) {
  const userId = api.userId ?? '';
  const tracksCards = activity.kind === 'learn' || isReviewActivity(activity);
  const readActivityLogs = () => audit.activityReviewLogsAt(userId, now);
  const beforeSchedulerState = tracksCards
    ? await audit.schedulerState(userId, now, content)
    : undefined;
  const beforeCards = tracksCards ? await audit.reviewCards(userId) : [];
  const previousLogsByCardId = new Map<string, { rating: string; createdAt: Date }>();
  const completedReviewConceptIds = new Set<string>();
  if (isReviewActivity(activity)) {
    const activityCardIds = beforeCards
      .filter((card) =>
        activity.exerciseIds.some((exerciseId) => {
          const exercise = content.exercisesById.get(exerciseId);
          return exercise?.concept === card.conceptId && exercise.dimension === card.dimension;
        }),
      )
      .map((card) => card.id);
    if (activityCardIds.length > 0) {
      const previousLogs = await audit.reviewLogHistory(activityCardIds);
      for (const log of previousLogs) {
        if (!previousLogsByCardId.has(log.cardId)) {
          previousLogsByCardId.set(log.cardId, { rating: log.rating, createdAt: log.createdAt });
        }
      }
    }
    const priorSessionActivities = await audit.sessionActivities(sessionId);
    for (const priorActivity of priorSessionActivities) {
      if (
        priorActivity.id !== activity.id &&
        isReviewActivity(priorActivity) &&
        priorActivity.status === 'completed'
      ) {
        for (const exerciseId of priorActivity.exerciseIds) {
          const conceptId = content.exercisesById.get(exerciseId)?.concept;
          if (conceptId) completedReviewConceptIds.add(conceptId);
        }
      }
    }
  }
  const beforeLogIds = new Set(tracksCards ? (await readActivityLogs()).map(({ id }) => id) : []);
  runtime.activeBehaviors.B3PartialExplain = false;
  const implicitRepetitionTrace: P15TraceEvent[] = [];
  if (isReviewActivity(activity)) {
    runtime.reviewActivityAttemptIndex.set(activity.id, 0);
    runtime.reviewActivityDimensionOrder.set(activity.id, new Map());
  }
  api.activityTrace = tracksCards
    ? (trace) => {
        for (const event of trace)
          implicitRepetitionTrace.push({
            ...event,
            targetSpeed: runtime.p28Audit.speed(event.targetConceptId ?? ''),
            activityOrder: isReviewActivity(activity)
              ? Math.max(0, (runtime.reviewActivityAttemptIndex.get(activity.id) ?? 0) - 1)
              : null,
          });
      }
    : undefined;
  let result: Awaited<ReturnType<typeof processActivity>>;
  try {
    result =
      activity.kind === 'mixed_quiz'
        ? await processTimedQuiz(
            api,
            audit,
            content,
            runtime,
            now,
            day,
            courseId,
            sessionId,
            activity,
          )
        : await processActivity(
            api,
            audit,
            content,
            runtime,
            now,
            day,
            courseId,
            sessionId,
            activity,
          );
  } finally {
    api.activityTrace = undefined;
  }
  if (runtime.activeBehaviors.B3PartialExplain) {
    const dayPlans = [...(runtime.planEvidenceByDay.get(day) ?? [])];
    const activityKey = runtime.activityKeyById.get(activity.id);
    let planIndex = -1;
    for (let index = dayPlans.length - 1; index >= 0; index -= 1) {
      if (dayPlans[index].activities.some(({ activityId }) => activityId === activityKey)) {
        planIndex = index;
        break;
      }
    }
    if (planIndex >= 0) {
      const plan = dayPlans[planIndex];
      dayPlans[planIndex] = {
        ...plan,
        behaviors: { ...plan.behaviors, B3PartialExplain: true },
      };
      runtime.planEvidenceByDay.set(day, dayPlans);
    }
  }
  const afterCards = tracksCards ? await audit.reviewCards(userId) : [];
  const activityLogs = tracksCards ? await readActivityLogs() : [];
  const newLogs = attributeActivityLogs(beforeLogIds, activityLogs, runtime.checkedReviewLogIds);
  const p15ActivityLogs = newLogs.map((log) => ({
    ...log,
    previousLog: previousLogsByCardId.get(log.cardId) ?? null,
  }));
  const activityCardKeys = new Map(
    [...beforeCards, ...afterCards].map((card) => [card.id, dueCardKey(card)]),
  );
  if (tracksCards) {
    runtime.violationEvidenceContext = {
      ...runtime.violationEvidenceContext,
      beforeCards: databaseCardEvidence(beforeCards),
      afterCards: databaseCardEvidence(afterCards),
      implicitRepetitionTrace: implicitRepetitionTrace.map((event) => ({
        ...event,
        targetCardId: activityCardKeys.get(event.targetCardId) ?? event.targetCardId,
      })),
      activityLogs: newLogs
        .map(({ cardId, conceptId, dimension, rating }) => ({
          cardId: activityCardKeys.get(cardId) ?? conceptId,
          conceptId,
          dimension,
          rating: String(rating),
          previousLog: (() => {
            const previousLog = previousLogsByCardId.get(cardId);
            return previousLog
              ? {
                  rating: previousLog.rating,
                  createdAt: previousLog.createdAt.toISOString(),
                }
              : null;
          })(),
        }))
        .sort(
          (left, right) =>
            left.conceptId.localeCompare(right.conceptId) ||
            (left.dimension ?? '').localeCompare(right.dimension ?? '') ||
            left.cardId.localeCompare(right.cardId) ||
            left.rating.localeCompare(right.rating),
        ),
      behaviors: {
        ...runtime.violationEvidenceContext.behaviors,
        B3PartialExplain: runtime.activeBehaviors.B3PartialExplain,
      },
    };
  }
  const savedActivityStatus =
    isReviewActivity(activity) || activity.kind === 'learn'
      ? await audit.activityStatus(activity.id)
      : undefined;
  const activityCompleted = savedActivityStatus === 'completed';
  if (newLogs.length > 0) {
    const loggedConceptIds = new Set(newLogs.map((log) => log.conceptId));
    runtime.pendingP18 = runtime.pendingP18.filter(
      (event) => !loggedConceptIds.has(event.conceptId),
    );
  }
  const beforeById = new Map(beforeCards.map((card) => [card.id, card]));
  const afterById = new Map(afterCards.map((card) => [card.id, card]));
  const encompassing = tracksCards ? buildEncompassingIndex(content) : undefined;
  if (isReviewActivity(activity) && activityCompleted && beforeSchedulerState) {
    const minimumRatingByConcept = new Map<string, number>();
    for (const log of newLogs) {
      const rating = Number(log.rating);
      minimumRatingByConcept.set(
        log.conceptId,
        Math.min(minimumRatingByConcept.get(log.conceptId) ?? Infinity, rating),
      );
    }
    for (const [sourceConceptId, rating] of minimumRatingByConcept) {
      if (rating >= Rating.Good) continue;
      for (const conceptId of dueTopicsCoveredByForAudit(
        sourceConceptId,
        beforeSchedulerState,
        content,
        now,
      )) {
        if (
          newLogs.some((log) => log.conceptId === conceptId) ||
          !afterCards.some(
            (card) => card.conceptId === conceptId && isDueToday(card.dueAt, now, timeZone),
          )
        ) {
          continue;
        }
        if (
          !runtime.pendingP18.some((event) => event.day === day && event.conceptId === conceptId)
        ) {
          runtime.pendingP18.push({ day, conceptId, sourceConceptId });
        }
      }
    }
  }
  if (tracksCards && encompassing && activityCompleted) {
    const sourceConcepts = [...new Set(newLogs.map((log) => log.conceptId))];
    const reviewLogOrder = new Map(
      newLogs.flatMap((log) => {
        if (!log.dimension) return [];
        const order = runtime.reviewActivityDimensionOrder
          .get(activity.id)
          ?.get(`${log.conceptId}/${log.dimension}`);
        return order === undefined ? [] : [[log.cardId, order] as const];
      }),
    );
    const prerequisiteResetContext = isReviewActivity(activity)
      ? {
          hardPrerequisiteIdsByConcept: new Map(
            [...new Set(p15ActivityLogs.map((log) => log.conceptId))].map((conceptId) => [
              conceptId,
              content.conceptsById
                .get(conceptId)
                ?.prereqs.filter((prerequisite) => prerequisite.strength === 'hard')
                .map((prerequisite) => prerequisite.id) ?? [],
            ]),
          ),
          completedReviewConceptIds,
          coveredDimensionKeys: new Set(
            activity.exerciseIds.flatMap((exerciseId) => {
              const exercise = content.exercisesById.get(exerciseId);
              return exercise?.concept && exercise.dimension
                ? [`${exercise.concept}/${exercise.dimension}`]
                : [];
            }),
          ),
        }
      : undefined;
    const p15 = auditP15Trace(
      beforeCards,
      afterCards,
      p15ActivityLogs,
      implicitRepetitionTrace,
      encompassing,
      now,
      timeZone,
      activity.kind === 'learn' ? 'learn' : 'review',
      reviewLogOrder,
      prerequisiteResetContext,
      new Set((await audit.withdrawnGrants(userId)).map((grant) => grant.conceptId)),
      runtime.p28Audit.speeds(),
    );
    runtime.report.checkedCounts.P15 += p15.checked;
    runtime.violationEvidenceContext = {
      ...runtime.violationEvidenceContext,
      prerequisiteResetEvidence: p15.prerequisiteResetEvidence.map((reset) => ({
        ...reset,
        sourceCardId: activityCardKeys.get(reset.sourceCardId) ?? reset.sourceCardId,
        candidateCardIds: reset.candidateCardIds.map(
          (cardId) => activityCardKeys.get(cardId) ?? cardId,
        ),
        eligibleCardIds: reset.eligibleCardIds.map(
          (cardId) => activityCardKeys.get(cardId) ?? cardId,
        ),
        selectedCardId: reset.selectedCardId
          ? (activityCardKeys.get(reset.selectedCardId) ?? reset.selectedCardId)
          : null,
      })),
    };
    for (const detail of p15.violations) {
      const cardId = detail.split(':', 1)[0] ?? 'implicit-credit';
      const target = beforeCards.find(
        (card) =>
          detail.startsWith(`${p15CardIdentity(card)}:`) ||
          detail.includes(`-> ${p15CardIdentity(card)}`) ||
          detail.includes(`-> ${card.id}`),
      );
      const conceptId = target?.conceptId;
      const entityId = target ? p15CardIdentity(target) : cardId;
      addViolation(runtime, day, 'P15', entityId, [], {
        courseId,
        ...(conceptId ? { conceptId } : {}),
        evidenceConceptIds: [
          ...sourceConcepts,
          ...implicitRepetitionTrace.map(({ sourceConceptId }) => sourceConceptId),
          ...(conceptId ? [conceptId] : []),
        ],
        details: `${activity.kind} credit sources ${sourceConcepts.join(', ') || 'none'}: ${detail}`,
      });
    }
  }
  const nextLocalDay = startOfNextCalendarDay(now, timeZone);
  let positiveImplicitCredits = 0;
  let negativeImplicitCredits = 0;
  for (const card of afterCards) {
    const previous = beforeById.get(card.id);
    if (!previous) continue;
    if (
      (previous.lastReviewAt?.getTime() ?? null) !== (card.lastReviewAt?.getTime() ?? null) ||
      previous.dueAt.getTime() === card.dueAt.getTime() ||
      card.dueAt.getTime() === now.getTime()
    ) {
      continue;
    }
    if (card.dueAt > previous.dueAt) positiveImplicitCredits += 1;
    if (card.dueAt < previous.dueAt && card.dueAt >= nextLocalDay) {
      negativeImplicitCredits += 1;
    }
  }

  let explicitReviews = 0;
  if (isReviewActivity(activity)) {
    explicitReviews = newLogs.length;

    if (!encompassing) throw new Error('Missing encompassing index for review audit');
    for (const log of newLogs.filter(({ rating }) => rating === String(Rating.Again))) {
      for (const [descendantId, weight] of encompassing.descendants(log.conceptId)) {
        if (weight <= 0) continue;
        for (const previous of beforeCards) {
          if (
            previous.conceptId !== descendantId ||
            !previous.fsrs ||
            (previous.fsrs as { state: number }).state !== State.Review
          ) {
            continue;
          }
          const card = afterById.get(previous.id);
          if (!card) continue;
          const assessment = auditP11DescendantCard(
            runtime.report,
            descendantId,
            previous,
            card,
            newLogs,
            encompassing,
          );
          if (assessment.kind !== 'checked' || !assessment.violates) continue;
          addViolation(runtime, day, 'P11', descendantId, [], {
            courseId,
            conceptId: descendantId,
            details: `Again on ${log.conceptId} with weight ${weight} changed dueAt from ${previous.dueAt.toISOString()} to ${card.dueAt.toISOString()}${assessment.fiReChanged ? ' after FIRe changed the card' : ''}`,
          });
        }
      }
    }
  }
  return {
    ...result,
    explicitReviews,
    positiveImplicitCredits,
    negativeImplicitCredits,
  };
}

function isCourseComplete(course: CourseCatalogPayload['subjects'][number]['courses'][number]) {
  return (
    course.status === 'completed' ||
    (course.topicsTotal > 0 && course.topicsDone >= course.topicsTotal)
  );
}

function syncCourseSummaries(runtime: ProfileRuntime, catalog: CourseCatalogPayload, day: number) {
  const rows = new Map(courseRows(catalog).map((course) => [course.id, course]));
  for (const summary of runtime.report.courses) {
    const row = rows.get(summary.courseId);
    if (!row) continue;
    summary.title = row.title;
    if (isCourseComplete(row) && summary.finishedDay === null) {
      summary.finishedDay = summary.startedDay === null ? 0 : day;
      summary.daysToFinish =
        summary.startedDay === null ? 0 : summary.finishedDay - summary.startedDay + 1;
    }
  }
}

function incompleteCourse(catalog: CourseCatalogPayload, selectedCourseIds: readonly string[]) {
  const selected = new Set(selectedCourseIds);
  return courseRows(catalog).find((course) => selected.has(course.id) && !isCourseComplete(course));
}

function nextCourseInHomeOrder(
  catalog: CourseCatalogPayload,
  selectedCourseIds: readonly string[],
  currentCourseId: string | undefined,
  noProgressDays: Map<string, number>,
) {
  const ordered = courseRows(catalog).filter((course) => selectedCourseIds.includes(course.id));
  const incomplete = ordered.filter((course) => !isCourseComplete(course));
  if (incomplete.length === 0) return undefined;
  const current = incomplete.find((course) => course.id === currentCourseId);
  if (current && (noProgressDays.get(current.id) ?? 0) < 7) return current;

  const currentIndex = ordered.findIndex((course) => course.id === currentCourseId);
  for (let offset = 1; offset <= ordered.length; offset += 1) {
    const index = (currentIndex + offset + ordered.length) % ordered.length;
    const candidate = ordered[index];
    if (!candidate || isCourseComplete(candidate)) continue;
    if ((noProgressDays.get(candidate.id) ?? 0) >= 7) noProgressDays.set(candidate.id, 0);
    return candidate;
  }
  return undefined;
}

function studySkipped(profile: SimulationProfile, day: number): boolean {
  return (profile === 'average' || profile === 'placement') && day % 5 === 0;
}

async function maybeSwitchGraphContent(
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

function getViolationCounts(violations: SimulationViolation[]): Record<InvariantId, number> {
  return Object.fromEntries(
    invariants.map((invariant) => [
      invariant,
      violations.filter((violation) => violation.invariant === invariant).length,
    ]),
  ) as Record<InvariantId, number>;
}

function summarizeDailyStats(stats: DailySimulationStats[]) {
  const mean = (values: number[]) =>
    values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
  return {
    lessonsPerDayMean: mean(stats.map((item) => item.lessons)),
    lessonsPerDayMax: Math.max(0, ...stats.map((item) => item.lessons)),
    reviewsPerDayMean: mean(stats.map((item) => item.reviews)),
    reviewsPerDayMax: Math.max(0, ...stats.map((item) => item.reviews)),
    explicitReviews: stats.reduce((total, item) => total + item.explicitReviews, 0),
    positiveImplicitCredits: stats.reduce((total, item) => total + item.positiveImplicitCredits, 0),
    negativeImplicitCredits: stats.reduce((total, item) => total + item.negativeImplicitCredits, 0),
    coveredSkips: stats.reduce((total, item) => total + item.coveredSkips, 0),
  };
}

function remediationReport(
  runtime: ProfileRuntime,
  content: ContentIndex,
): RemediationSimulationReport {
  const report: RemediationSimulationReport = {
    totals: {
      halts: runtime.haltEvents.length,
      noProgressHalts: runtime.haltEvents.filter((event) => event.noProgress).length,
      remediationFlagsOpened: runtime.remediationFlagEvents.length,
      remedialReviewsCompleted: new Set(
        runtime.remedialReviewEvents.map((event) => `${event.day}|${event.prerequisiteId}`),
      ).size,
      retriesStarted: runtime.retryEvents.length,
      lessonsCompletedAfterRetry: runtime.postRetryCompletionEvents.length,
    },
    halts: runtime.haltEvents,
    flagsOpened: runtime.remediationFlagEvents,
    remedialReviewsCompleted: runtime.remedialReviewEvents,
    retriesStarted: runtime.retryEvents,
    lessonsCompletedAfterRetry: runtime.postRetryCompletionEvents,
  };
  if (runtime.profile !== 'gap') return report;

  const timelines = new Map<string, GapLessonTimeline>();
  const timelineFor = (conceptId: string) => {
    let timeline = timelines.get(conceptId);
    if (!timeline) {
      timeline = {
        conceptId,
        title: content.conceptsById.get(conceptId)?.title ?? conceptId,
        haltDays: [],
        retryDays: [],
        flagsOpened: [],
        prereqsReviewed: [],
        completionDays: [],
      };
      timelines.set(conceptId, timeline);
    }
    return timeline;
  };
  for (const event of runtime.haltEvents) timelineFor(event.conceptId).haltDays.push(event.day);
  for (const event of runtime.retryEvents) timelineFor(event.conceptId).retryDays.push(event.day);
  for (const event of runtime.remediationFlagEvents) {
    timelineFor(event.conceptId).flagsOpened.push({
      day: event.day,
      prerequisiteId: event.prerequisiteId,
    });
  }
  for (const event of runtime.remedialReviewEvents) {
    timelineFor(event.conceptId).prereqsReviewed.push({
      day: event.day,
      prerequisiteId: event.prerequisiteId,
    });
  }
  for (const event of runtime.postRetryCompletionEvents) {
    timelineFor(event.conceptId).completionDays.push(event.day);
  }
  report.gapTimeline = [...timelines.values()].sort(
    (left, right) =>
      (left.haltDays[0] ?? 0) - (right.haltDays[0] ?? 0) ||
      left.conceptId.localeCompare(right.conceptId),
  );
  return report;
}

async function simulateProfile(
  createDriver: SimulatorDriverFactory,
  realContent: ContentIndex,
  options: LearnerSimulationOptions,
  profile: SimulationProfile,
): Promise<ProfileSimulationReport> {
  const scriptedScenario = isScriptedScenarioProfile(profile);
  const timeZone = options.timeZone ?? (scriptedScenario ? 'UTC' : 'America/Los_Angeles');
  const startDate = options.startDate ?? (scriptedScenario ? '2026-01-14' : '2026-01-01');
  const seed = seedFor(profile);
  const graphContent = toGraphChangeContent(realContent);
  const initialContent = profile === 'graph-change' ? graphContent : realContent;
  const firstNow = localNoon(startDate, timeZone);
  const api = createDriver({ content: initialContent, timeZone, initialNow: firstNow, profile });
  const audit = api.audit;
  const report: ProfileSimulationReport = {
    profile,
    seed,
    dayCap: options.days,
    daysSimulated: 0,
    finishedAllCourses: false,
    courses: [],
    dailyStats: [],
    projectsOffered: [],
    papersRecorded: [],
    remediation: {
      totals: {
        halts: 0,
        noProgressHalts: 0,
        remediationFlagsOpened: 0,
        remedialReviewsCompleted: 0,
        retriesStarted: 0,
        lessonsCompletedAfterRetry: 0,
      },
      halts: [],
      flagsOpened: [],
      remedialReviewsCompleted: [],
      retriesStarted: [],
      lessonsCompletedAfterRetry: [],
    },
    p11CheckedEvents: 0,
    p11AmbiguousEvents: 0,
    p28: {
      successfulReviewsChecked: 0,
      initialSchedulesChecked: 0,
      positiveTargetsChecked: 0,
      slowTargetsGated: 0,
      topicsBelowOne: 0,
      topicsAboveOne: 0,
    },
    checkedCounts: Object.fromEntries(
      checkedInvariantIds.map((id) => [id, 0]),
    ) as CheckedInvariantCounts,
    totals: {
      lessonsPerDayMean: 0,
      lessonsPerDayMax: 0,
      reviewsPerDayMean: 0,
      reviewsPerDayMax: 0,
      answers: 0,
      explicitReviews: 0,
      positiveImplicitCredits: 0,
      negativeImplicitCredits: 0,
      coveredSkips: 0,
      wrongAnswers: 0,
      wrongPercent: 0,
      activityPenalties: 0,
    },
    violationCounts: getViolationCounts([]),
    violations: [],
  };
  const runtime: ProfileRuntime = {
    profile,
    seed,
    report,
    violationKeys: new Set(),
    offeredProjectKeys: new Set(),
    lastPracticed: new Map(),
    choiceStartability: new Map(),
    answered: 0,
    wrongAnswers: 0,
    weakPrereqs: weakPrereqsForProfile(profile),
    completedRemedialReviews: new Set(),
    lastHaltedPointIndex: new Map(),
    haltEvents: [],
    remediationFlagEvents: [],
    remedialReviewEvents: [],
    retryEvents: [],
    postRetryCompletionEvents: [],
    openFlagKeys: new Set(),
    awaitingRetryStart: new Set(),
    retriedConcepts: new Set(),
    completedAfterRetryConcepts: new Set(),
    noProgressHalts: new Map(),
    overdueRetryReported: new Set(),
    activityKeyById: new Map(),
    decisionAttempts: new Map(),
    checkedReviewLogIds: new Set(),
    pendingP18: [],
    violationEvidenceContext: emptyViolationEvidence(),
    planEvidenceByDay: new Map(),
    activeBehaviors: {
      B1BudgetMinutes: null,
      B2FocusConceptId: null,
      B3PartialExplain: false,
      B4Replan: false,
    },
    reviewActivityDimensionOrder: new Map(),
    reviewActivityAttemptIndex: new Map(),
    placement: emptyPlacementAuditState(),
    p28Audit: new P28Audit(),
  };
  let auditDay = 0;
  api.afterCall = async (method, path, now, trace) => {
    if (!api.userId) return;
    await recordLessonRunsAtWithdrawal(audit, api.userId, runtime.placement);
    if (
      trace.length > 0 ||
      (method === 'POST' &&
        (path === '/attempts' ||
          /^\/sessions\/[^/]+\/activities\/[^/]+\/progress$/.test(path) ||
          /^\/placement\/[^/]+\/answer$/.test(path) ||
          path === '/placement' ||
          /^\/lessons\/[^/]+\/(run\/answer|quiz\/submit)$/.test(path) ||
          /^\/quizzes\/[^/]+\/finalize$/.test(path)))
    ) {
      await runtime.p28Audit.audit(audit, runtime, api.userId, now, timeZone, auditDay, trace);
    }
  };
  let activeContent = initialContent;
  let currentCourseId: string | undefined;
  let selectedCourseIds: string[] = [];
  let catalog: CourseCatalogPayload | undefined;
  const noProgressDays = new Map<string, number>();
  const overdueReported = new Set<string>();

  try {
    catalog = await fetchCourseCatalog(api, firstNow);
    const allCourseIds = courseRows(catalog).map((course) => course.id);
    selectedCourseIds = options.courseIds
      ? allCourseIds.filter((courseId) => options.courseIds?.includes(courseId))
      : allCourseIds;
    for (const courseId of options.courseIds ?? []) {
      if (!allCourseIds.includes(courseId)) {
        throw new Error(`Unknown course ${courseId}`);
      }
    }
    report.courses = courseRows(catalog)
      .filter((course) => selectedCourseIds.includes(course.id))
      .map((course) => ({
        courseId: course.id,
        title: course.title,
        startedDay: null,
        finishedDay: null,
        daysToFinish: null,
      }));
    syncCourseSummaries(runtime, catalog, 0);

    const dayLimit =
      isScriptedScenarioProfile(profile) || profile === 'scenario-quizzes' ? 1 : options.days;
    for (let day = 1; day <= dayLimit; day += 1) {
      auditDay = day;
      let now = localNoon(dateAfter(startDate, day - 1), timeZone);
      const currentCatalog = await fetchCourseCatalog(api, now);
      syncCourseSummaries(runtime, currentCatalog, day - 1);
      const next = nextCourseInHomeOrder(
        currentCatalog,
        selectedCourseIds,
        currentCourseId,
        noProgressDays,
      );
      if (!next) break;
      const courseId = next.id;
      currentCourseId = courseId;
      const skip = studySkipped(profile, day);
      const summary = report.courses.find((item) => item.courseId === courseId);
      if (!skip && summary?.startedDay === null) {
        if (profile !== 'graph-change' || runtime.report.graphChangeDay !== undefined) {
          activeContent = realContent;
        }
        await startCourse(api, activeContent, runtime, courseId, now, day);
        if (summary) summary.startedDay = day;
      } else {
        await api.require({ kind: 'setActiveCourse', body: { courseId } }, now);
      }

      if (day === 1 && isScriptedScenarioProfile(profile)) {
        const userId = api.userId;
        if (!userId) throw new Error('Simulation API did not create a learner');
        await seedScriptedScenario(api.fixtures, userId, profile, activeContent, now);
      }
      if (profile === 'scenario-quizzes') {
        const userId = api.userId;
        if (!userId) throw new Error('Simulation API did not create a learner');
        await api.fixtures.seedCompletedLessons({
          userId,
          conceptIds: activeContent.lessons.map(({ concept }) => concept),
          now,
          xp: { sourceKey: 'scenario:quiz-xp', amount: 150, localDate: localDate(now, timeZone) },
        });
      }
      const today = await api.require<TodayPayload>({ kind: 'today' }, now);
      const learn = await api.require<LearnPayload>({ kind: 'learn' }, now);
      const userId = api.userId;
      if (!userId) throw new Error('Simulation API did not create a learner');
      const budgetChoices: Array<number | undefined> = [10, 20, 30, 45, 60, undefined];
      const scriptedScenario = isScriptedScenarioProfile(profile);
      const selectedBudget =
        profile === 'scenario-quizzes'
          ? 60
          : scriptedScenario
            ? 20
            : budgetChoices[
                Math.floor(
                  decisionRandom(profile, day, 'daily-session', 'budget', 1) * budgetChoices.length,
                )
              ];
      const budgetRequest = selectedBudget === undefined ? {} : { budgetMinutes: selectedBudget };
      const stateBeforeSession = await audit.schedulerState(userId, now, activeContent);
      const hadDueReviews = stateBeforeSession.cards.some((card) =>
        isDueToday(card.dueAt, now, stateBeforeSession.timezone ?? timeZone),
      );
      const shouldReplan =
        !scriptedScenario && decisionRandom(profile, day, 'daily-session', 'replan', 1) < 0.2;
      const shouldFocusDueReview =
        !scriptedScenario &&
        hadDueReviews &&
        decisionRandom(profile, day, 'daily-session', 'due-review-focus', 1) < 0.3;
      runtime.activeBehaviors = {
        B1BudgetMinutes: selectedBudget ?? null,
        B2FocusConceptId: null,
        B3PartialExplain: false,
        B4Replan: shouldReplan,
      };
      const progress = await readProgress(audit, userId);
      const initialBudgetMinutes = selectedBudget ?? today.budgetMinutes;
      const initialExplanations = explainReviewSelection(
        stateBeforeSession,
        activeContent,
        now,
        initialBudgetMinutes,
      );
      const homePlanActivities = today.plan.activities.map((activity) => {
        const sessionActivity = activity as Partial<SessionActivity>;
        return {
          kind: activity.kind,
          ...(activity.conceptId ? { conceptId: activity.conceptId } : {}),
          ...(sessionActivity.projectId ? { projectId: sessionActivity.projectId } : {}),
          exerciseIds: sessionActivity.exerciseIds ?? [],
          plannedMinutes: activity.plannedMinutes,
        };
      });
      const homeUsedMinutes = homePlanActivities.reduce(
        (total, activity) => total + activity.plannedMinutes,
        0,
      );
      const homeReviewCap =
        initialExplanations[0]?.reviewCap ??
        Math.floor(initialBudgetMinutes * SCHEDULER_CONFIG.weekday.reviewBudgetRatio);
      const homeReviewMinutes = homePlanActivities
        .filter(isReviewActivity)
        .reduce((total, activity) => total + activity.plannedMinutes, 0);
      runtime.violationEvidenceContext = {
        ...emptyViolationEvidence(),
        beforeCards: schedulerCardEvidence(stateBeforeSession, now),
        mastery: [...progress.masteryByKey].map(([key, record]) => {
          const separator = key.lastIndexOf(':');
          return {
            conceptId: key.slice(0, separator),
            dimension: key.slice(separator + 1),
            state: record.state,
            inferred: record.inferred,
          };
        }),
        schedulerExplanations: initialExplanations,
        budgetMinutes: initialBudgetMinutes,
        reviewCapMinutes: homeReviewCap,
        usedMinutes: homeUsedMinutes,
        remainingMinutes: Math.max(0, initialBudgetMinutes - homeUsedMinutes),
        remainingReviewCapMinutes: Math.max(0, homeReviewCap - homeReviewMinutes),
        behaviors: { ...runtime.activeBehaviors, B2FocusConceptId: null },
        planActivities: homePlanActivities,
        lessonRuns: progress.lessonRuns.map((run) => ({
          conceptId: run.conceptId,
          status: run.status,
          ...(run.retryAfter ? { retryAfter: run.retryAfter.toISOString() } : {}),
        })),
      };
      await auditHome(api, now, runtime, day, courseId, today, learn, progress, activeContent);
      const pageBefore = await fetchCoursePage(api, now, courseId);
      auditCoursePage(runtime, day, courseId, pageBefore, progress, activeContent);
      for (const unit of pageBefore.units) {
        if (unit.project?.available) offerProject(runtime, day, courseId, unit.project.id);
      }

      const daily: DailySimulationStats = {
        day,
        date: localDate(now, timeZone),
        courseId,
        studied: !skip,
        lessons: 0,
        reviews: 0,
        reviewAttempts: 0,
        explicitReviews: 0,
        positiveImplicitCredits: 0,
        negativeImplicitCredits: 0,
        coveredSkips: 0,
        newTopicsCompleted: 0,
        offers: [],
        plans: [],
        lessonRunStatuses: [],
        courseTopics: coursePageTopics(pageBefore).map((topic) => ({
          conceptId: topic.conceptId,
          title: topic.title,
          status: topic.status,
          missingPrereqs: (topic.needs ?? []).map(({ id, title }) => ({ id, title })),
          ...(topic.retry ? { retry: topic.retry } : {}),
        })),
      };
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
                  (activity) =>
                    activity.status === 'completed' || activity.status === 'in_progress',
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
      const pageAfter = await fetchCoursePage(api, now, courseId);
      daily.newTopicsCompleted = newTopicsCompleted(pageBefore, pageAfter);
      daily.plans = runtime.planEvidenceByDay.get(day) ?? [];
      const endOfDayProgress = await readProgress(audit, userId);
      daily.lessonRunStatuses = endOfDayProgress.lessonRuns.map((run) => ({
        conceptId: run.conceptId,
        status: run.status,
        ...(run.retryAfter ? { retryAfter: run.retryAfter.toISOString() } : {}),
      }));
      report.dailyStats.push(daily);

      for (const [conceptId, halt] of runtime.noProgressHalts) {
        if (day > halt.day + 1 && !halt.reviewed && !halt.violationReported) {
          halt.violationReported = true;
          addViolation(runtime, day, 'P9', conceptId, halt.targetPrereqIds, {
            courseId,
            conceptId,
            details: 'no-progress halt lacked a key-prerequisite review within one day',
          });
        }
      }

      const afterStudyCatalog = await fetchCourseCatalog(api, now);
      const currentCourse = courseRows(afterStudyCatalog).find((course) => course.id === courseId);
      const courseComplete = currentCourse ? isCourseComplete(currentCourse) : false;
      const noProgress =
        !courseComplete && daily.newTopicsCompleted === 0 && daily.reviewAttempts === 0;
      noProgressDays.set(courseId, noProgress ? (noProgressDays.get(courseId) ?? 0) + 1 : 0);
      if (
        day >= 7 &&
        courseRows(afterStudyCatalog).some(
          (course) => selectedCourseIds.includes(course.id) && !isCourseComplete(course),
        )
      ) {
        const firstDay = day - 6;
        const remedialReviewDays = new Set(runtime.remedialReviewEvents.map((event) => event.day));
        if (p5HasNoWorkWindow(report.dailyStats, day, remedialReviewDays)) {
          setP5EvidenceContext(runtime, day);
          addViolation(runtime, day, 'P5', courseId, [], {
            courseId,
            details: `days ${firstDay}-${day} had no lesson attempts, review attempts, or remedial reviews`,
          });
        }
      }

      await reviewCardAudit(runtime, audit, userId, now, day, timeZone, overdueReported);
      await auditPlacementGrants({
        audit,
        userId,
        content: activeContent,
        day,
        state: runtime.placement,
        coursePageTopics: coursePageTopics(pageAfter),
        plannedLearnConceptIds: daily.plans.flatMap((plan) =>
          plan.activities.flatMap((activity) =>
            activity.kind === 'learn' && activity.conceptId ? [activity.conceptId] : [],
          ),
        ),
        countsComplete: (conceptId) => isDone(conceptId, endOfDayProgress, activeContent),
        markChecked: (invariant) => markChecked(runtime, invariant),
        addViolation: (invariant, conceptId, details, evidenceConceptIds, grants) =>
          addViolation(runtime, day, invariant, conceptId, [], {
            courseId,
            conceptId,
            details,
            evidenceConceptIds,
            placementGrants: grants,
          }),
      });
      const switchedContent = await maybeSwitchGraphContent(
        api,
        audit,
        runtime,
        day,
        courseId,
        realContent,
        graphContent,
        now,
      );
      if (switchedContent === realContent) activeContent = realContent;
      catalog = await fetchCourseCatalog(api, now);
      syncCourseSummaries(runtime, catalog, day);
      report.daysSimulated = day;
      options.onProgress?.(
        `${profile}: day ${day}/${options.days}, ${courseId}, ` +
          `${report.courses.filter((item) => item.finishedDay !== null).length}/` +
          `${report.courses.length} courses complete`,
      );
      if (!incompleteCourse(catalog, selectedCourseIds)) break;
    }

    const finalNow = localNoon(
      dateAfter(startDate, Math.max(report.daysSimulated - 1, 0)),
      timeZone,
    );
    catalog = await fetchCourseCatalog(api, finalNow);
    syncCourseSummaries(runtime, catalog, report.daysSimulated);
    if (profile === 'diligent') {
      for (const course of courseRows(catalog)) {
        if (!selectedCourseIds.includes(course.id) || isCourseComplete(course)) continue;
        addViolation(runtime, options.days, 'P7', course.id, [], { courseId: course.id });
      }
    }
    report.finishedAllCourses = report.courses.every((course) => course.finishedDay !== null);
    report.totals = {
      ...summarizeDailyStats(report.dailyStats),
      answers: runtime.answered,
      wrongAnswers: runtime.wrongAnswers,
      wrongPercent: runtime.answered === 0 ? 0 : (runtime.wrongAnswers / runtime.answered) * 100,
      activityPenalties: api.userId ? await audit.activityPenaltyCount(api.userId) : 0,
    };
    report.remediation = remediationReport(runtime, realContent);
    for (const speed of runtime.p28Audit.speeds().values()) {
      if (speed < 1) report.p28.topicsBelowOne += 1;
      if (speed > 1) report.p28.topicsAboveOne += 1;
    }
    report.violationCounts = getViolationCounts(report.violations);
    return report;
  } finally {
    await api.cleanup();
  }
}

export async function simulateLearners(
  createDriver: SimulatorDriverFactory,
  content: ContentIndex,
  options: LearnerSimulationOptions,
): Promise<LearnerSimulationReport> {
  validateSimulationCourseIds(
    options.courseIds,
    new Set(content.coursesById.keys()),
    options.scenarioContent?.courses.map(({ id }) => id),
  );
  const startedAt = performance.now();
  const profiles: ProfileSimulationReport[] = [];
  const skippedProfiles: LearnerSimulationReport['skippedProfiles'] = [];
  const previousNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'test';
  try {
    for (const profile of options.profiles) {
      options.onProgress?.(`Starting ${profile}`);
      const scenarioProfile = isScriptedScenarioProfile(profile);
      if (scenarioProfile && !options.scenarioContent) {
        throw new Error(`Scripted scenario ${profile} requires fixture content`);
      }
      const skipReason = scenarioCourseFilterSkipReason(
        profile,
        options.courseIds,
        options.scenarioContent?.courses[0]?.id,
      );
      if (skipReason) {
        skippedProfiles.push({ profile, reason: skipReason });
        options.onProgress?.(`Skipping ${profile}: ${skipReason}`);
        continue;
      }
      const profileContent = scenarioProfile
        ? scriptedScenarioContent(profile, options.scenarioContent ?? content)
        : content;
      profiles.push(await simulateProfile(createDriver, profileContent, options, profile));
    }
  } finally {
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
  }
  return {
    generatedAt: new Date().toISOString(),
    timeZone: options.timeZone ?? 'America/Los_Angeles',
    dayCap: options.days,
    runtimeMs: Math.round(performance.now() - startedAt),
    profiles,
    skippedProfiles,
  };
}
