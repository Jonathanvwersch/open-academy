import { EngineLearnerRepository } from '../engine/repository.js';
import type { MasteryRecord } from '../memory/types.js';
import type { MemoryLearnerStore } from '../store/memory-store-state.js';
import type { SimulatorFixtures } from './audit.js';

/** Writes scripted starting states into a fresh memory store. */
export function memorySimulatorFixtures(store: () => MemoryLearnerStore): SimulatorFixtures {
  return {
    async seedScriptedScenario({ userId, now, courseId, masteryRows, reviewCards }) {
      const target = store();
      const [existingCards, existingRuns, existingMastery] = await Promise.all([
        target.listReviewCards(userId),
        target.listLessonRuns(userId),
        target.listMastery(userId),
      ]);
      if (existingCards.length || existingRuns.length || existingMastery.length) {
        throw new Error('Scripted scenarios start from a learner with no progress');
      }
      await new EngineLearnerRepository(
        target,
        userId,
        undefined,
        undefined,
        process.env.NODE_ENV !== 'test',
      ).startCourse(courseId, 'beginning', now);
      await target.patchSettings(userId, {
        activeCourseId: courseId,
        studySetInitializedAt: now,
        timeZone: 'UTC',
        startDate: '2026-01-05',
      });
      for (const row of masteryRows) {
        const evidence = (row.evidence ?? {}) as Partial<MasteryRecord>;
        await target.saveMastery(userId, {
          conceptId: row.conceptId,
          dimension: row.dimension,
          state: row.state ?? 'not_started',
          provisional: row.provisional ?? false,
          inferred: row.inferred ?? false,
          independentItemIds: evidence.independentItemIds ?? [],
          independentDeterministicCount: evidence.independentDeterministicCount ?? 0,
          lastIndependentCorrect: evidence.lastIndependentCorrect ?? false,
          attempts: evidence.attempts ?? [],
          lastAssessedAt: row.lastAssessedAt ?? null,
          lastIndependentAt: row.lastIndependentAt ?? null,
          firstIndependentAt: row.firstIndependentAt ?? null,
        } as MasteryRecord);
      }
      for (const card of reviewCards) {
        await target.insertReviewCard(userId, {
          conceptId: card.conceptId,
          dimension: card.dimension,
          fsrs: card.fsrs,
          dueAt: card.dueAt,
          lastReviewAt: card.lastReviewAt ?? null,
          reps: card.reps ?? 0,
          lapses: card.lapses ?? 0,
          suspendedAt: card.suspendedAt ?? null,
        } as Parameters<MemoryLearnerStore['insertReviewCard']>[1]);
      }
    },
    async seedCompletedLessons({ userId, conceptIds, now, xp }) {
      const target = store();
      for (const conceptId of conceptIds) {
        await target.insertLessonRunIfAbsent(userId, {
          conceptId,
          status: 'completed',
          startedAt: now,
          updatedAt: now,
          completedAt: now,
          quizPassedAt: null,
          attempt: 1,
          haltedAt: null,
          retryAfter: null,
          haltedPointIndex: null,
          haltCount: 0,
        });
      }
      await target.insertXpEventOnce(userId, {
        kind: 'knowledge_point',
        sourceKey: xp.sourceKey,
        conceptId: null,
        amount: xp.amount,
        earnedAt: now,
        localDate: xp.localDate,
      });
    },
  };
}
