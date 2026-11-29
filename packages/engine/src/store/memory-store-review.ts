import type { Dimension } from '../course/schemas.js';
import { TOPIC_SPEED_DECAY, TOPIC_SPEED_POLICY } from '../memory/speed.js';
import type { MasteryEventQuery } from './learner-store.js';
import type { MemoryStoreContext, MemoryStoreMethods } from './memory-store-state.js';
import { applyPatch, compare, compareConceptDimension } from './memory-store-state.js';

/** PostgreSQL `real` keeps single precision and reads back as the shortest decimal for it. */
function postgresReal(value: number): number {
  const single = Math.fround(value);
  if (!Number.isFinite(single)) return single;
  for (let digits = 1; digits <= 9; digits += 1) {
    const candidate = Number(single.toPrecision(digits));
    if (Math.fround(candidate) === single) return candidate;
  }
  return single;
}

function key(conceptId: string, dimension: Dimension): string {
  return JSON.stringify([conceptId, dimension]);
}

export function memoryReviewStore({
  data,
  ids,
  assertOpen,
  markWrite,
  stateFor,
  assertAttemptExists,
}: MemoryStoreContext) {
  return {
    async listMastery(learnerId) {
      assertOpen();
      const records = [...(data.learners.get(learnerId)?.mastery.values() ?? [])];
      return structuredClone(records.sort(compareConceptDimension));
    },
    async getMastery(learnerId, conceptId, dimension) {
      assertOpen();
      return structuredClone(data.learners.get(learnerId)?.mastery.get(key(conceptId, dimension)));
    },
    async saveMastery(learnerId, record) {
      assertOpen();
      stateFor(learnerId).mastery.set(
        key(record.conceptId, record.dimension),
        structuredClone(record),
      );
      markWrite(learnerId);
    },
    async addMasteryEvent(learnerId, event) {
      assertOpen();
      stateFor(learnerId).events.push({
        ...structuredClone(event),
        id: `mastery-event-${++ids.masteryEventCount}`,
        userId: learnerId,
      });
      markWrite(learnerId);
    },
    async listMasteryEvents(learnerId, query: MasteryEventQuery = {}) {
      assertOpen();
      return structuredClone(
        (data.learners.get(learnerId)?.events ?? [])
          .filter((event) => query.conceptId === undefined || event.conceptId === query.conceptId)
          .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime())
          .slice(0, query.limit),
      );
    },
    async listTopicSpeedEvidence(learnerId, conceptIds) {
      assertOpen();
      const concepts = conceptIds && new Set(conceptIds);
      const records = [...(data.learners.get(learnerId)?.topicSpeed.values() ?? [])]
        .filter((record) => !concepts || concepts.has(record.conceptId))
        .sort((left, right) => compare(left.conceptId, right.conceptId))
        .map((record) => ({
          ...record,
          successes: postgresReal(record.successes),
          trials: postgresReal(record.trials),
        }));
      return structuredClone(records);
    },
    async saveTopicSpeedEvidence(learnerId, record) {
      assertOpen();
      stateFor(learnerId).topicSpeed.set(record.conceptId, structuredClone(record));
      markWrite(learnerId);
    },
    async addTopicSpeedAnswer(learnerId, conceptId, correct, now) {
      assertOpen();
      const records = stateFor(learnerId).topicSpeed;
      const previous = records.get(conceptId);
      records.set(conceptId, {
        conceptId,
        successes: Math.fround((previous?.successes ?? 0) * TOPIC_SPEED_DECAY + Number(correct)),
        trials: Math.fround((previous?.trials ?? 0) * TOPIC_SPEED_DECAY + 1),
        answers: (previous?.answers ?? 0) + 1,
        updatedAt: new Date(now),
        policyVersion: TOPIC_SPEED_POLICY,
      });
      markWrite(learnerId);
    },
    async listReviewCards(learnerId, conceptIds, options) {
      assertOpen();
      const concepts = conceptIds && new Set(conceptIds);
      const cards = [...(data.learners.get(learnerId)?.cards.values() ?? [])].filter(
        (card) =>
          (!concepts || concepts.has(card.conceptId)) &&
          (!options?.activeOnly || card.suspendedAt === null),
      );
      return structuredClone(
        cards.sort(
          (left, right) => compareConceptDimension(left, right) || compare(left.id, right.id),
        ),
      );
    },
    async getReviewCard(learnerId, conceptId, dimension) {
      assertOpen();
      return structuredClone(data.learners.get(learnerId)?.cards.get(key(conceptId, dimension)));
    },
    async insertReviewCard(learnerId, card) {
      assertOpen();
      const { cards } = stateFor(learnerId);
      const cardKey = key(card.conceptId, card.dimension);
      if (cards.has(cardKey)) {
        throw new Error('A review card already exists for this learner, concept and dimension.');
      }
      const stored = structuredClone({
        ...card,
        id: `card-${++ids.cardCount}`,
        suspendedAt: null,
      });
      cards.set(cardKey, stored);
      markWrite(learnerId);
      return structuredClone(stored);
    },
    async recordReview(learnerId, conceptId, dimension, compute) {
      assertOpen();
      const { cards } = stateFor(learnerId);
      const cardKey = key(conceptId, dimension);
      const current = cards.get(cardKey);
      if (current?.suspendedAt) return false;
      const { card, log } = compute(structuredClone(current));
      assertAttemptExists(log.attemptId);
      const id = current?.id ?? `card-${++ids.cardCount}`;
      cards.set(cardKey, structuredClone({ ...card, conceptId, dimension, id, suspendedAt: null }));
      await this.appendReviewLog(learnerId, id, log);
      return true;
    },
    async updateReviewCardIfDue(learnerId, cardId, expectedDueAt, next, options) {
      assertOpen();
      const card = [...(data.learners.get(learnerId)?.cards.values() ?? [])].find(
        ({ id }) => id === cardId,
      );
      if (
        !card ||
        (options?.activeOnly && card.suspendedAt !== null) ||
        card.dueAt.getTime() !== expectedDueAt.getTime()
      )
        return false;
      markWrite(learnerId);
      card.fsrs = structuredClone(next.fsrs);
      card.dueAt = structuredClone(next.dueAt);
      return true;
    },
    async setReviewCardSuspension(learnerId, conceptIds, suspendedAt) {
      assertOpen();
      for (const card of data.learners.get(learnerId)?.cards.values() ?? []) {
        if (!conceptIds.includes(card.conceptId) || (suspendedAt && card.suspendedAt)) continue;
        card.suspendedAt = structuredClone(suspendedAt);
        markWrite(learnerId);
      }
    },
    async listReviewLogs(learnerId, { cardIds, activityId, since, limit }) {
      assertOpen();
      const linkedAttempts =
        activityId === undefined
          ? undefined
          : new Set(
              [...data.learners.values()].flatMap(({ attempts }) =>
                attempts.filter((attempt) => attempt.activityId === activityId).map(({ id }) => id),
              ),
            );
      return structuredClone(
        (data.learners.get(learnerId)?.reviewLogs ?? [])
          .filter(
            (log) =>
              (cardIds === undefined || cardIds.includes(log.cardId)) &&
              (linkedAttempts === undefined ||
                (log.attemptId && linkedAttempts.has(log.attemptId))) &&
              (since === undefined || log.createdAt >= since),
          )
          .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime())
          .slice(0, limit),
      );
    },
    async patchReviewCard(learnerId, cardId, patch) {
      assertOpen();
      const cards = data.learners.get(learnerId)?.cards;
      if (!cards) return;
      for (const [cardKey, card] of cards) {
        if (card.id !== cardId) continue;
        cards.set(cardKey, applyPatch(card, patch));
        markWrite(learnerId);
        break;
      }
    },
    async appendReviewLog(learnerId, cardId, log) {
      assertOpen();
      const state = data.learners.get(learnerId);
      const card = [...(state?.cards.values() ?? [])].find(({ id }) => id === cardId);
      if (!state || !card) throw new Error('Review card not found');
      assertAttemptExists(log.attemptId);
      state.reviewLogs.push(
        structuredClone({
          ...log,
          id: `review-log-${++ids.reviewLogCount}`,
          cardId,
          conceptId: card.conceptId,
          attemptId: log.attemptId ?? null,
          speed: log.speed === undefined ? undefined : postgresReal(log.speed),
        }),
      );
      markWrite(learnerId);
    },
    async listCourseMasteryEvents(learnerId, conceptIds) {
      assertOpen();
      return structuredClone(
        (data.learners.get(learnerId)?.events ?? [])
          .filter(({ conceptId }) => conceptIds.includes(conceptId))
          .map(({ conceptId, createdAt, fromState, toState }) => ({
            conceptId,
            createdAt,
            fromState,
            toState,
          }))
          .sort(
            (a, b) =>
              compare(a.conceptId, b.conceptId) ||
              a.createdAt.getTime() - b.createdAt.getTime() ||
              compare(a.fromState, b.fromState) ||
              compare(a.toState, b.toState),
          ),
      );
    },
    async listDueReviewConcepts(learnerId, before) {
      assertOpen();
      return [...(data.learners.get(learnerId)?.cards.values() ?? [])]
        .filter((card) => !card.suspendedAt && card.dueAt < before)
        .sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime() || compareConceptDimension(a, b))
        .map(({ conceptId }) => conceptId);
    },
  } satisfies MemoryStoreMethods;
}
