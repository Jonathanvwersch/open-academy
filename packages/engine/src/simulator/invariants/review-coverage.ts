import { Rating, State } from 'ts-fsrs';
import type { ContentIndex } from '../../course/types.js';
import { buildEncompassingIndex, type EncompassingIndex } from '../../graph/encompassing.js';
import { isDueToday, startOfNextCalendarDay } from '../../memory/fsrs.js';
import { implicitRepetition } from '../../memory/implicit-repetition.js';
import type { SchedulerState } from '../../planner/types.js';
import { localDateKey } from '../../progress/xp.js';
import { isReviewActivity, type SimActivity } from '../runtime-types.js';

interface AuditDueCoverageContext {
  weights: EncompassingIndex;
  timezone: string;
  nextLocalDay: Date;
  dueCardsByConcept: Map<string, SchedulerState['cards']>;
}

const auditDueCoverageContexts = new WeakMap<
  SchedulerState,
  { content: ContentIndex; nowMs: number; context: AuditDueCoverageContext }
>();

export function dueTopicsCoveredByForAudit(
  taskConceptId: string,
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
): Set<string> {
  let cached = auditDueCoverageContexts.get(state);
  if (!cached || cached.content !== content || cached.nowMs !== now.getTime()) {
    const timezone = state.timezone ?? 'UTC';
    const dueCardsByConcept = new Map<string, SchedulerState['cards']>();
    for (const card of state.cards) {
      if (!isDueToday(card.dueAt, now, timezone)) continue;
      const dueCards = dueCardsByConcept.get(card.conceptId) ?? [];
      dueCards.push(card);
      dueCardsByConcept.set(card.conceptId, dueCards);
    }
    cached = {
      content,
      nowMs: now.getTime(),
      context: {
        weights: buildEncompassingIndex(content),
        timezone,
        nextLocalDay: startOfNextCalendarDay(now, timezone),
        dueCardsByConcept,
      },
    };
    auditDueCoverageContexts.set(state, cached);
  }

  const covered = new Set<string>();
  for (const [dueConceptId, dueCards] of cached.context.dueCardsByConcept) {
    if (dueConceptId === taskConceptId) continue;
    const weight = cached.context.weights.weight(taskConceptId, dueConceptId);
    if (weight <= 0) continue;
    if (
      dueCards.every((card) => {
        if (!card.fsrs) return false;
        const update = implicitRepetition(
          { fsrs: card.fsrs, dueAt: new Date(card.dueAt) },
          {
            weight,
            rating: Rating.Good,
            now,
            timeZone: cached.context.timezone,
            enableFuzz: false,
            speed: state.topicSpeeds?.[dueConceptId],
          },
        );
        return update !== undefined && update.dueAt >= cached.context.nextLocalDay;
      })
    ) {
      covered.add(dueConceptId);
    }
  }
  return covered;
}

export function dueMultistepTopicsAtSelection(
  activity: Pick<SimActivity, 'exerciseIds' | 'progress'>,
  state: Pick<SchedulerState, 'cards' | 'timezone'>,
  content: ContentIndex,
  now: Date,
): Set<string> | undefined {
  // Answering a part can already have rescheduled the cards used to select this activity.
  if (activity.progress?.completedExerciseIds?.length) return undefined;
  const dimensions = new Set(
    activity.exerciseIds.flatMap((id) => {
      const exercise = content.exercisesById.get(id);
      return exercise ? [`${exercise.concept}/${exercise.dimension}`] : [];
    }),
  );
  return new Set(
    state.cards
      .filter(
        (card) =>
          card.fsrs &&
          card.fsrs.state !== State.New &&
          isDueToday(card.dueAt, now, state.timezone ?? 'UTC') &&
          dimensions.has(`${card.conceptId}/${card.dimension}`),
      )
      .map(({ conceptId }) => conceptId),
  );
}

export function activityDueCoverage(
  activity: SimActivity,
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
): Set<string> {
  const covered = new Set<string>();
  if (activity.status === 'completed' || activity.status === 'skipped') return covered;
  const dueConceptIds = new Set(
    state.cards
      .filter((card) => isDueToday(card.dueAt, now, state.timezone ?? 'UTC'))
      .map((card) => card.conceptId),
  );
  const taskConceptIds = new Set([
    ...(activity.conceptId ? [activity.conceptId] : []),
    ...(activity.exerciseIds ?? []).flatMap((exerciseId) => {
      const conceptId = content.exercisesById.get(exerciseId)?.concept;
      return conceptId ? [conceptId] : [];
    }),
  ]);
  for (const conceptId of taskConceptIds) {
    for (const dueConceptId of dueTopicsCoveredByForAudit(conceptId, state, content, now)) {
      covered.add(dueConceptId);
    }
    if (isReviewActivity(activity) && dueConceptIds.has(conceptId)) covered.add(conceptId);
  }
  if (isReviewActivity(activity)) {
    for (const topic of activity.reviewTopics ?? []) {
      if (dueConceptIds.has(topic.conceptId)) covered.add(topic.conceptId);
    }
  }
  for (const topic of activity.reviewTopics ?? []) {
    if (dueConceptIds.has(topic.conceptId)) covered.add(topic.conceptId);
  }
  return covered;
}

export function dueCardKey(card: { conceptId: string; dimension: string }) {
  return `${card.conceptId}/${card.dimension}`;
}

export function activityDueCardCoverage(
  activity: SimActivity,
  state: SchedulerState,
  content: ContentIndex,
  now: Date,
): Set<string> {
  const covered = new Set<string>();
  if (activity.status === 'completed' || activity.status === 'skipped') return covered;
  const dueCards = state.cards.filter((card) =>
    isDueToday(card.dueAt, now, state.timezone ?? 'UTC'),
  );
  const taskConceptIds = new Set([
    ...(activity.conceptId ? [activity.conceptId] : []),
    ...(activity.exerciseIds ?? []).flatMap((exerciseId) => {
      const conceptId = content.exercisesById.get(exerciseId)?.concept;
      return conceptId ? [conceptId] : [];
    }),
  ]);
  const implicitlyCovered = new Set(
    [...taskConceptIds].flatMap((conceptId) => [
      ...dueTopicsCoveredByForAudit(conceptId, state, content, now),
    ]),
  );
  const explicitlyReviewedDimensions = new Set(
    (activity.exerciseIds ?? []).flatMap((exerciseId) => {
      const exercise = content.exercisesById.get(exerciseId);
      return exercise ? [`${exercise.concept}/${exercise.dimension}`] : [];
    }),
  );
  for (const card of dueCards) {
    if (
      implicitlyCovered.has(card.conceptId) ||
      (isReviewActivity(activity) &&
        explicitlyReviewedDimensions.has(`${card.conceptId}/${card.dimension}`))
    ) {
      covered.add(dueCardKey(card));
    }
  }
  return covered;
}

export function localDayOrdinal(date: Date, timeZone: string): number {
  return Date.parse(`${localDateKey(date, timeZone)}T00:00:00.000Z`) / 86_400_000;
}
