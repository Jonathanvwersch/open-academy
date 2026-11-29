import { Rating, State } from 'ts-fsrs';
import type { ContentIndex } from '../course/types.js';
import { buildEncompassingIndex } from '../graph/encompassing.js';
import { isDueToday, retrievability, startOfNextCalendarDay } from '../memory/fsrs.js';
import { implicitRepetition } from '../memory/implicit-repetition.js';
import type { Candidate, SchedulerState } from './types.js';

interface DueTopicCoverageContext {
  weights: ReturnType<typeof buildEncompassingIndex>;
  timezone: string;
  nextLocalDay: Date;
  dueCardsByConcept: Map<string, SchedulerState['cards']>;
  topicSpeeds: SchedulerState['topicSpeeds'];
}

function dueTopicCoverageContext(
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
): DueTopicCoverageContext {
  const timezone = state.timezone ?? 'UTC';
  const dueCardsByConcept = new Map<string, SchedulerState['cards']>();
  for (const card of state.cards) {
    if (!isDueToday(card.dueAt, now, timezone)) continue;
    const dueCards = dueCardsByConcept.get(card.conceptId) ?? [];
    dueCards.push(card);
    dueCardsByConcept.set(card.conceptId, dueCards);
  }
  return {
    weights: buildEncompassingIndex(content),
    timezone,
    nextLocalDay: startOfNextCalendarDay(now, timezone),
    dueCardsByConcept,
    topicSpeeds: state.topicSpeeds,
  };
}

function dueTopicsCoveredByWithContext(
  taskConceptId: string,
  now: Date,
  context: DueTopicCoverageContext,
): Set<string> {
  const covered = new Set<string>();
  for (const [dueConceptId, dueCards] of context.dueCardsByConcept) {
    if (dueConceptId === taskConceptId) continue;
    const weight = context.weights.weight(taskConceptId, dueConceptId);
    if (weight <= 0) continue;
    if (
      dueCards.every((card) => {
        if (!card.fsrs) return false;
        const result = implicitRepetition(
          { fsrs: card.fsrs, dueAt: new Date(card.dueAt) },
          {
            weight,
            rating: Rating.Good,
            now,
            timeZone: context.timezone,
            enableFuzz: process.env.NODE_ENV !== 'test',
            speed: context.topicSpeeds?.[dueConceptId],
          },
        );
        return result !== undefined && result.dueAt >= context.nextLocalDay;
      })
    ) {
      covered.add(dueConceptId);
    }
  }
  return covered;
}

export function dueTopicsCoveredBy(
  taskConceptId: string,
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
): Set<string> {
  return dueTopicsCoveredByWithContext(
    taskConceptId,
    now,
    dueTopicCoverageContext(state, content, now),
  );
}

export function learnLookAheadScore(
  conceptId: string,
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
): number {
  const weights = buildEncompassingIndex(content);
  const enableFuzz = process.env.NODE_ENV !== 'test';
  return state.cards.reduce((total, card) => {
    if (!card.fsrs || card.fsrs.state === State.New || card.conceptId === conceptId) return total;
    const weight = weights.weight(conceptId, card.conceptId);
    const speed = state.topicSpeeds?.[card.conceptId] ?? 1;
    if (
      speed !== 1 &&
      !implicitRepetition(
        { fsrs: card.fsrs, dueAt: new Date(card.dueAt) },
        { weight, rating: Rating.Good, now, timeZone: state.timezone ?? 'UTC', enableFuzz, speed },
      )
    ) {
      return total;
    }
    return total + weight * (1 - retrievability(card.fsrs, now, enableFuzz));
  }, 0);
}

export function weekdayCoverage(state: SchedulerState, content: ContentIndex, now: Date) {
  const coverageContext = dueTopicCoverageContext(state, content, now);
  const dueConceptIds = new Set(coverageContext.dueCardsByConcept.keys());
  const dueTopicsLeftAfterLowCreditReviews = new Map<string, Set<string>>();
  for (const { conceptId, rating } of state.completedReviewRatingsToday ?? []) {
    if (rating >= Rating.Good) continue;
    const dueTopics = dueTopicsLeftAfterLowCreditReviews.get(conceptId) ?? new Set<string>();
    for (const dueConceptId of dueTopicsCoveredByWithContext(conceptId, now, coverageContext)) {
      dueTopics.add(dueConceptId);
    }
    dueTopicsLeftAfterLowCreditReviews.set(conceptId, dueTopics);
  }
  const dueTopicsByTaskConcept = new Map<string, Set<string>>();
  const hasKeptLessonRun = (conceptId: string) =>
    state.lessonRuns?.some(
      (run) =>
        run.conceptId === conceptId &&
        (run.status === 'in_progress' || run.status === 'quiz' || run.status === 'needs_retry'),
    ) ?? false;
  const learnTaskCanCoverDueReviews = (conceptId: string) =>
    !state.inProgressConceptId ||
    state.inProgressConceptId === conceptId ||
    hasKeptLessonRun(conceptId);
  const coveredByTaskConcept = (conceptId: string) => {
    let covered = dueTopicsByTaskConcept.get(conceptId);
    if (!covered) {
      covered = dueTopicsCoveredByWithContext(conceptId, now, coverageContext);
      for (const dueConceptId of dueTopicsLeftAfterLowCreditReviews.get(conceptId) ?? []) {
        covered.delete(dueConceptId);
      }
      dueTopicsByTaskConcept.set(conceptId, covered);
    }
    return covered;
  };

  const reviewCoverageForConcept = (conceptId: string | null | undefined) => {
    if (!conceptId) return new Set<string>();
    const covered = new Set(coveredByTaskConcept(conceptId));
    if (dueConceptIds.has(conceptId)) covered.add(conceptId);
    return covered;
  };
  const reviewCoverage = (candidate: Candidate) =>
    reviewCoverageForConcept(candidate.activity.conceptId);

  return {
    dueConceptIds,
    learnTaskCanCoverDueReviews,
    coveredByTaskConcept,
    reviewCoverageForConcept,
    reviewCoverage,
  };
}

export type WeekdayCoverage = ReturnType<typeof weekdayCoverage>;
