import { isReviewPoolExercise } from '../course/review-pool.js';
import { isTemplate } from '../course/templates.js';
import type { ContentIndex, IndexedExercise } from '../course/types.js';
import { masteryKey } from '../graph/prerequisites.js';
import { isDueToday } from '../memory/fsrs.js';
import type { MasteryRecord } from '../memory/types.js';
import { masteryRank } from '../memory/types.js';
import {
  chooseExercise,
  makeCandidate,
  recentlySeenExerciseIds,
  scoreTerms,
} from './candidate-support.js';
import type { SchedulerCourseContext } from './course-context.js';
import {
  effectiveFocusSubjectId,
  fallbackCourseContext,
  INDEPENDENT_REVIEW_ROLES,
  noTerms,
  REVIEW_ROLES,
  schedulerCourseContexts,
} from './course-context.js';
import type { Candidate, PlannedActivity, ReviewSelectionTrace, SchedulerState } from './types.js';

export function buildReviewCandidateForConcept(
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
  conceptId: string,
  dueCards: SchedulerState['cards'],
  courseContexts: SchedulerCourseContext[],
  masteryByKey: Map<string, MasteryRecord>,
  recentIds: Set<string>,
  candidates: Candidate[],
  reviewSelectionTrace?: ReviewSelectionTrace,
  preferBasics = false,
): Candidate | undefined {
  const concept = content.conceptsById.get(conceptId);
  if (!concept) return undefined;
  const usedExerciseIds = new Set(state.usedExerciseIds ?? []);
  const dueDimensions = new Set(dueCards.map((card) => card.dimension));
  const conceptExercises = content.exercisesByConcept.get(concept.id) ?? [];
  const recallPool = conceptExercises.filter(
    (exercise) =>
      exercise.role === 'recall' &&
      exercise.knowledge_point !== undefined &&
      dueDimensions.has(exercise.dimension) &&
      !usedExerciseIds.has(exercise.id) &&
      !exercise.lesson_only &&
      !isTemplate(exercise),
  );
  const recallAttemptsByExerciseId = new Map<
    string,
    NonNullable<SchedulerState['recallAttempts']>[number]
  >((state.recallAttempts ?? []).map((attempt) => [attempt.exerciseId, attempt]));
  const orderedRecallPoints = (content.lessonsByConcept.get(conceptId)?.knowledge_points ?? [])
    .map((point, pointIndex) => {
      const poolItems = recallPool.filter((exercise) => exercise.knowledge_point === point.id);
      if (poolItems.length === 0) return undefined;
      let last: NonNullable<SchedulerState['recallAttempts']>[number] | undefined;
      for (const exercise of conceptExercises) {
        if (exercise.role !== 'recall' || exercise.knowledge_point !== point.id) continue;
        const attempt = recallAttemptsByExerciseId.get(exercise.id);
        if (attempt && (!last || Date.parse(attempt.createdAt) > Date.parse(last.createdAt))) {
          last = attempt;
        }
      }
      return { pointIndex, poolItems, last };
    })
    .filter((point): point is NonNullable<typeof point> => point !== undefined)
    .sort((left, right) => {
      const group = (point: typeof left) => (!point.last ? 1 : point.last.correct < 1 ? 0 : 2);
      const leftGroup = group(left);
      const rightGroup = group(right);
      const attemptTimeOrder =
        left.last && right.last
          ? Date.parse(left.last.createdAt) - Date.parse(right.last.createdAt)
          : 0;
      return (
        leftGroup - rightGroup ||
        (leftGroup === 1 ? 0 : attemptTimeOrder) ||
        left.pointIndex - right.pointIndex
      );
    });
  const selectedRecallExercises = orderedRecallPoints.slice(0, 2).flatMap(({ poolItems }) => {
    let selected: IndexedExercise | undefined;
    for (const exercise of poolItems) {
      const attempt = recallAttemptsByExerciseId.get(exercise.id);
      const selectedAttempt = selected ? recallAttemptsByExerciseId.get(selected.id) : undefined;
      if (
        !selected ||
        (!attempt && selectedAttempt) ||
        (attempt &&
          selectedAttempt &&
          Date.parse(attempt.createdAt) < Date.parse(selectedAttempt.createdAt))
      ) {
        selected = exercise;
      }
    }
    if (!selected) return [];
    usedExerciseIds.add(selected.id);
    return [selected];
  });
  const problemTarget = selectedRecallExercises.length > 0 ? 2 : 3;
  const perDimension = Math.max(1, Math.ceil(problemTarget / dueCards.length));
  const selectedByDimension: {
    card: SchedulerState['cards'][number];
    exercises: IndexedExercise[];
  }[] = [];
  for (const card of dueCards) {
    const record = masteryByKey.get(masteryKey(card.conceptId, card.dimension));
    const isIndependent = record && masteryRank(record.state) >= masteryRank('independent');
    const reviewRoles = isIndependent ? INDEPENDENT_REVIEW_ROLES : REVIEW_ROLES;
    const roles = preferBasics
      ? ['basics', ...reviewRoles.filter((role) => role !== 'basics')]
      : reviewRoles;
    const exercises: IndexedExercise[] = [];
    while (exercises.length < perDimension) {
      const exercise = chooseExercise(
        { ...state, usedExerciseIds: [...usedExerciseIds] },
        content,
        concept,
        card.dimension,
        recentIds,
        {
          roles,
          eligible: isReviewPoolExercise,
          strict: preferBasics,
        },
      );
      if (!exercise) break;
      usedExerciseIds.add(exercise.id);
      exercises.push(exercise);
    }
    if (exercises.length > 0) selectedByDimension.push({ card, exercises });
  }
  if (selectedByDimension.length === 0 && selectedRecallExercises.length === 0) {
    reviewSelectionTrace?.results.set(conceptId, 'not_candidate:noEligibleExercise');
    return undefined;
  }
  const selectedDimensions = new Set([
    ...selectedByDimension.map(({ card }) => card.dimension),
    ...selectedRecallExercises.map((exercise) => exercise.dimension),
  ]);
  const includedCards = dueCards.filter((card) => selectedDimensions.has(card.dimension));
  const maxQuestions = Math.max(0, ...selectedByDimension.map(({ exercises }) => exercises.length));
  const problemExercises: IndexedExercise[] = [];
  for (let questionIndex = 0; questionIndex < maxQuestions; questionIndex += 1) {
    for (const dimension of selectedByDimension) {
      const exercise = dimension.exercises[questionIndex];
      if (exercise) problemExercises.push(exercise);
    }
  }
  const exercises = [...selectedRecallExercises, ...problemExercises];
  const terms = noTerms();
  terms.review = reviewCardPriority(includedCards, now);
  const plannedNewConceptNeedsPrerequisite = candidates.some((candidate) => {
    const plannedConceptId = candidate.activity.conceptId;
    if (candidate.activity.kind !== 'learn' || !plannedConceptId) return false;
    return content.conceptsById
      .get(plannedConceptId)
      ?.prereqs.some(
        (prerequisite) => prerequisite.strength === 'hard' && prerequisite.id === conceptId,
      );
  });
  if (plannedNewConceptNeedsPrerequisite) terms.review += 2;
  const reviewCourseContext =
    courseContexts.find((course) => course.newConceptIds.has(concept.id)) ??
    fallbackCourseContext(state, content);
  if (!reviewCourseContext) {
    reviewSelectionTrace?.results.set(conceptId, 'rejected:other');
    return undefined;
  }
  const reviewProjectId =
    reviewCourseContext.course.units[reviewCourseContext.currentUnit - 1]?.project;
  const reviewProject = reviewProjectId ? content.projectsById.get(reviewProjectId) : undefined;
  const candidate = makeCandidate(
    state,
    content,
    concept,
    'review',
    exercises,
    reviewCourseContext,
    reviewProject,
  );
  candidate.activity.reason.terms.review = terms.review;
  candidate.activity.reason.topicIds = [conceptId];
  candidate.score = scoreTerms(candidate.activity.reason.terms, candidate.adjustedMinutes);
  const earliestDueAt = Math.min(...includedCards.map((card) => Date.parse(card.dueAt)));
  const lowestRetrievability = Math.min(...includedCards.map((card) => card.retrievability ?? 0.9));
  const dueDate = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: state.timezone ?? 'UTC',
  }).format(new Date(earliestDueAt));
  candidate.activity.reason.summary = `Due since ${dueDate} · ~${Math.round(lowestRetrievability * 100)}% recall.`;
  return candidate;
}

export function reviewCardPriority(cards: SchedulerState['cards'], now: Date): number {
  return Math.max(
    0,
    ...cards.map((card) => {
      const dueAt = Date.parse(card.dueAt);
      const overdueDays = Math.min(10, Math.max(0, (now.getTime() - dueAt) / 86_400_000));
      return (1 - (card.retrievability ?? 0.9)) * 3 + Math.min(2, overdueDays * 0.2);
    }),
  );
}

export function collectDueReviewCards(
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
  focusSubjectId: string | null | undefined,
  newConceptIds: Set<string>,
  reviewSelectionTrace?: ReviewSelectionTrace,
) {
  const dueCardsByConcept = new Map<string, SchedulerState['cards']>();
  const timezone = state.timezone ?? 'UTC';
  const reviewedToday = new Set(state.reviewedTodayConceptIds);
  for (const card of state.cards) {
    if (!isDueToday(card.dueAt, now, timezone)) continue;
    if (reviewedToday.has(card.conceptId)) {
      reviewSelectionTrace?.results.set(card.conceptId, 'not_candidate:reviewedToday');
      continue;
    }
    const concept = content.conceptsById.get(card.conceptId);
    if (!concept || concept.status === 'stub') {
      reviewSelectionTrace?.results.set(card.conceptId, 'not_candidate:stub');
      continue;
    }
    if (focusSubjectId && !newConceptIds.has(concept.id)) {
      reviewSelectionTrace?.results.set(card.conceptId, 'not_candidate:focusFilter');
      continue;
    }
    const dueCards = dueCardsByConcept.get(card.conceptId) ?? [];
    dueCards.push(card);
    dueCardsByConcept.set(card.conceptId, dueCards);
  }
  return dueCardsByConcept;
}

export function buildReviewActivityForConcept(
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
  conceptId: string,
  dueCardsOverride?: SchedulerState['cards'],
  { preferBasics = false }: { preferBasics?: boolean } = {},
): PlannedActivity | undefined {
  const dueCardState = dueCardsOverride ? { ...state, cards: dueCardsOverride } : state;
  const courseContexts = schedulerCourseContexts(state, content);
  const focusSubjectId = effectiveFocusSubjectId(
    { focusSubjectId: state.focusSubjectId },
    state.studyCourseIds,
    content,
  );
  const newConceptIds = new Set(courseContexts.flatMap((course) => [...course.newConceptIds]));
  const masteryByKey = new Map(
    state.mastery.map((record) => [masteryKey(record.conceptId, record.dimension), record]),
  );
  const recentIds = recentlySeenExerciseIds(state, now);
  const dueCards = collectDueReviewCards(
    dueCardState,
    content,
    now,
    focusSubjectId,
    newConceptIds,
  ).get(conceptId);
  if (!dueCards) return undefined;
  return buildReviewCandidateForConcept(
    state,
    content,
    now,
    conceptId,
    dueCards,
    courseContexts,
    masteryByKey,
    recentIds,
    [],
    undefined,
    preferBasics,
  )?.activity;
}

export function buildRemedialReviewActivityForConcept(
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
  conceptId: string,
): PlannedActivity | undefined {
  const concept = content.conceptsById.get(conceptId);
  if (!concept) return undefined;
  const dueAt = now.toISOString();
  const cards = state.cards.filter((card) => card.conceptId === conceptId);
  const dueCards = cards.length
    ? cards.map((card) => ({ ...card, dueAt }))
    : concept.dimensions.map((dimension) => ({ conceptId, dimension, dueAt, retrievability: 0 }));
  return buildReviewActivityForConcept(
    { ...state, focusSubjectId: undefined },
    content,
    now,
    conceptId,
    dueCards,
    { preferBasics: true },
  );
}
