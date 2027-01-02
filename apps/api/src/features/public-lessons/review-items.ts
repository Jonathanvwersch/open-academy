import { createHash } from 'node:crypto';
import { type EngineResult, localDateDifference, localDateKey } from '@open-academy/engine';
import {
  reviewScheduleStatus,
  scheduleReviewWithDetails,
  startOfNextCalendarDay,
} from '@open-academy/engine/store';
import { and, eq, inArray, isNotNull, isNull, lt, sql } from 'drizzle-orm';
import type { Card } from 'ts-fsrs';
import { z } from 'zod';
import { learnerCardIssues } from '../../content/audit-decks.js';
import {
  type CatalogDeck,
  cardDetails,
  cardType,
  type DeckMetadata,
  defaultDeckMetadata,
  hasOneBlank,
  level,
  situation,
} from '../../content/decks.js';
import type { Database } from '../../db/client.js';
import type { DrizzleConnection } from '../../db/learner-core-store.js';
import { drizzleLearnerStore } from '../../db/learner-store.js';
import { reviewItemReceipts, reviewItems, userDecks } from '../../db/review-item-schema.js';
import { diagnosticRuns, reviewCards, reviewLogs } from '../../db/schema.js';
import { authoringOnly, deckStart } from '../study-start.js';
import { enqueue, filters, learnerDecks, type starterCard } from './decks.js';
import { clues, gradesCorrectly } from './recall-answer.js';
import { title, turn } from './recall-turn.js';
import { reviewError, reviewRetry, taggedCardIssues } from './review-item-errors.js';

const field = (max: number) => z.string().trim().min(1).max(max);
const item = z
  .strictObject({
    ...cardDetails,
    level: level.optional(),
    situation: situation.optional(),
    cardType: cardType.optional(),
    prompt: field(1000),
    answer: field(1000),
    explanation: field(2000).optional(),
    topic: field(200).optional(),
    diagnosticId: z.uuid().optional(),
    skillId: field(256).optional(),
  })
  .refine(({ cardType, prompt }) => cardType !== 'cloze' || hasOneBlank(prompt), {
    path: ['prompt'],
    message: 'Use exactly one ___ blank for a cloze card.',
  })
  .refine(({ skillId, diagnosticId }) => !skillId || !!diagnosticId, {
    path: ['diagnosticId'],
    message: 'Include diagnosticId when linking a skill.',
  });
export const saveReviewItems = z.strictObject({
  authoringOnly,
  deckId: filters.deckId.describe('Add cards to this started deck from list_decks.'),
  deckTitle: field(200).optional().describe('Create or reuse a custom deck by title. Omit deckId.'),
  creationId: z.uuid().optional().describe('Reuse this UUID when retrying the same batch.'),
  items: z
    .array(item)
    .min(1)
    .max(10)
    .describe('One to ten prompts with exact answers. Include diagnosticId with skillId.'),
});

// The slash distinguishes independent cards from authored concept IDs.
const prefix = 'recall/';
type ExerciseTarget = {
  sessionId?: string;
  activityId: string;
  exerciseId: string;
  expectedAttempt: number;
  mode: string;
};
const ok = (body: unknown): EngineResult => ({ status: 200, body });
const stale: EngineResult = {
  status: 409,
  body: { error: 'This review is no longer due. Refresh the review queue.', staleTarget: true },
};

export function firstReviewDue(now: Date, timeZone: string, inDeck: boolean) {
  return inDeck ? now : startOfNextCalendarDay(now, timeZone);
}

export type ReviewFilters = { deckId?: string; level?: string; situation?: string };
export function learnerReviewItems(
  db: Database,
  userId: string,
  clock: () => Date,
  timeZone: string,
  catalog: () => CatalogDeck[],
  signedIn: boolean,
  decksOnly = false,
  metadata: () => DeckMetadata[] = defaultDeckMetadata,
) {
  const decks = learnerDecks(db, userId, clock, timeZone, catalog, signedIn);
  const owned = and(eq(reviewCards.userId, userId), isNull(reviewCards.suspendedAt));
  const due = (now: Date) => lt(reviewCards.dueAt, startOfNextCalendarDay(now, timeZone));
  async function paused(connection: DrizzleConnection, now: Date) {
    const store = drizzleLearnerStore(connection);
    const [settings, until] = await Promise.all([
      store.getSettings(userId),
      store.readReviewPause(userId, now),
    ]);
    return settings?.prefs.reviewsEnabled === false
      ? 'disabled'
      : reviewScheduleStatus(settings?.prefs, until, now, timeZone);
  }
  function rows(connection: DrizzleConnection) {
    return connection
      .select({ card: reviewCards, item: reviewItems, catalogId: userDecks.catalogId })
      .from(reviewCards)
      .innerJoin(reviewItems, eq(reviewItems.cardId, reviewCards.id))
      .leftJoin(userDecks, eq(userDecks.id, reviewItems.deckId));
  }
  async function first(
    connection: DrizzleConnection,
    now: Date,
    sessionId?: string,
    topicId?: string,
    filter?: ReviewFilters,
  ) {
    const [row] = await rows(connection)
      .where(
        and(
          owned,
          due(now),
          filter?.deckId ? eq(reviewItems.deckId, filter.deckId) : undefined,
          filter?.level ? eq(reviewItems.level, filter.level) : undefined,
          filter?.situation ? eq(reviewItems.situation, filter.situation) : undefined,
          sessionId ? eq(reviewItems.sessionId, sessionId) : undefined,
          topicId ? eq(reviewCards.conceptId, topicId) : undefined,
        ),
      )
      .orderBy(sql`(${reviewCards.reps} = 0)`, reviewCards.dueAt, reviewCards.id)
      .limit(1);
    return row;
  }

  return {
    decks,
    async save(input: z.infer<typeof saveReviewItems>): Promise<EngineResult> {
      const { items, creationId, deckId, deckTitle, authoringOnly } = input;
      const issues = !deckId && !deckTitle ? taggedCardIssues(items) : [];
      const retry = reviewRetry(input, issues.length === 0);
      if (deckId && deckTitle)
        issues.push('Check deckId and deckTitle. Provide only one of these fields.');
      const ids = items.flatMap((i) => (i.diagnosticId ? [i.diagnosticId] : []));
      if (ids.length) {
        const maps = await db
          .select({ id: diagnosticRuns.id, state: diagnosticRuns.state })
          .from(diagnosticRuns)
          .where(
            and(
              eq(diagnosticRuns.userId, userId),
              eq(diagnosticRuns.kind, 'skill_map'),
              inArray(diagnosticRuns.id, ids),
            ),
          );
        for (const [index, { diagnosticId, skillId }] of items.entries()) {
          if (!diagnosticId) continue;
          const map = maps.find((m) => m.id === diagnosticId);
          const state = map?.state as { skills?: { id: string }[] } | undefined;
          if (!map)
            issues.push(`Check items.${index}.diagnosticId. Use an ID from your saved skill map.`);
          else if (skillId && !state?.skills?.some((s) => s.id === skillId))
            issues.push(`Check items.${index}.skillId. Choose a skill from the linked diagnostic.`);
        }
      }
      // When a deck is selected, collect its language issues alongside skill errors.
      if (issues.length && ((!deckId && !deckTitle) || (deckId && deckTitle)))
        return reviewError(issues, retry);
      const dueAt = firstReviewDue(clock(), timeZone, Boolean(deckId || deckTitle));
      return db.transaction(async (tx): Promise<EngineResult> => {
        if (deckId || deckTitle) await decks.lockLearner(tx);
        let deck = deckId ? await decks.lookup(tx, deckId) : undefined;
        if (deckId && !deck)
          return reviewError(
            ['Check deckId. Choose a started deck from list_decks {}.', ...issues],
            retry,
            404,
          );
        const name = deck?.catalogId ?? deck?.title ?? deckTitle;
        if (name) {
          const info = deck?.catalogId ? metadata().find((d) => d.id === name) : undefined;
          for (const issue of learnerCardIssues(items, name, info)) issues.push(issue);
        }
        if (issues.length) return reviewError(issues, retry);
        let savedAt = dueAt;
        let replay = false;
        if (creationId) {
          const digest = createHash('sha256')
            .update(JSON.stringify(deckId || deckTitle ? { deckId, deckTitle, items } : items))
            .digest('hex');
          const [inserted] = await tx
            .insert(reviewItemReceipts)
            .values({ userId, creationId, digest, dueAt })
            .onConflictDoNothing()
            .returning();
          if (!inserted) {
            const [receipt] = await tx
              .select()
              .from(reviewItemReceipts)
              .where(
                and(
                  eq(reviewItemReceipts.userId, userId),
                  eq(reviewItemReceipts.creationId, creationId),
                ),
              );
            if (receipt?.digest !== digest)
              return reviewError(
                ['Check creationId. Use a new creationId for a different batch.'],
                reviewRetry(input, true, false),
                409,
              );
            savedAt = receipt.dueAt;
            replay = true;
          }
        }
        if (deckTitle) deck = await decks.custom(tx, deckTitle);
        if (deck && !deck.catalogId && !replay && authoringOnly !== undefined)
          await tx.update(userDecks).set({ authoringOnly }).where(eq(userDecks.id, deck.id));
        if (!replay)
          await enqueue(
            tx,
            userId,
            dueAt,
            items.map((i) =>
              deck ? { ...i, topic: i.topic ?? deck.title, deckId: deck.id, source: 'custom' } : i,
            ),
          );
        const skipOffer =
          replay && deck && !deck.catalogId
            ? deck.authoringOnly
            : (authoringOnly ?? deck?.authoringOnly);
        return ok({
          ...(deck && !skipOffer && !(await paused(tx, clock()))
            ? deckStart(deck.catalogId ?? deck.id)
            : {}),
          saved: items.length,
          dueAt: savedAt.toISOString(),
          deckId: deck?.catalogId ?? deck?.id,
        });
      });
    },

    async topics() {
      const today = localDateKey(clock(), timeZone);
      const saved = await db
        .select({
          conceptId: reviewCards.conceptId,
          dueAt: reviewCards.dueAt,
          topic: reviewItems.topic,
          prompt: reviewItems.prompt,
        })
        .from(reviewCards)
        .innerJoin(reviewItems, eq(reviewItems.cardId, reviewCards.id))
        .where(
          and(
            owned,
            sql`(${reviewItems.source} is distinct from 'custom' or ${reviewCards.reps} > 0)`,
          ),
        )
        .orderBy(reviewCards.dueAt, reviewCards.id);
      return saved.map(({ conceptId, dueAt, topic, prompt }) => {
        const date = localDateKey(dueAt, timeZone);
        return {
          conceptId,
          title: topic ?? prompt,
          courseId: null,
          courseTitle: null,
          kinds: ['recall'],
          dueAt: dueAt.toISOString(),
          due: date <= today,
          dueInDays: localDateDifference(today, date),
        };
      });
    },

    async next(
      sessionId?: string,
      topicId?: string,
      explicit = false,
      filter?: ReviewFilters,
    ): Promise<EngineResult | undefined> {
      if (topicId && !isReviewItem(topicId)) return;
      const now = clock();
      const deck = filter?.deckId ? await decks.lookup(db, filter.deckId) : undefined;
      if (filter?.deckId && !deck) return decks.notStarted(filter.deckId);
      const row = await first(db, now, sessionId, topicId, { ...filter, deckId: deck?.id });
      if (row && !explicit && (await paused(db, now)))
        return ok({
          stage: 'reviews_paused',
          sessionId: sessionId ?? row.item.sessionId,
          next: 'get_next_activity',
          instructions: 'Wait for an explicit request before using reviewNow.',
        });
      if (row) return ok(turn(row));
      if (topicId) return stale;
    },

    async hint({
      activityId,
      exerciseId,
      stuck,
    }: {
      activityId: string;
      exerciseId: string;
      stuck: boolean;
    }): Promise<EngineResult> {
      if (!stuck)
        return {
          status: 400,
          body: { error: 'Confirm that you are stuck before requesting review help.' },
        };
      const [row] = await rows(db).where(
        and(
          owned,
          due(clock()),
          eq(reviewCards.id, activityId),
          eq(reviewCards.conceptId, exerciseId),
        ),
      );
      if (!row) return stale;
      const { hint, reading } = clues(row.item, row.catalogId);
      return ok({
        level: 1,
        text: hint,
        reading,
        hasMore: false,
        revealedSolution: false,
        hintRecorded: false,
        guidance: hint
          ? undefined
          : 'Try recalling the context where you would use this phrase. If still stuck, submit dontRemember without an answer.',
      });
    },

    async status({ sessionId, activityId }: { sessionId: string; activityId: string }) {
      const [row] = await rows(db).where(and(owned, eq(reviewCards.id, activityId)));
      if (!row) return;
      const now = clock();
      if (
        row.item.sessionId !== sessionId ||
        row.card.dueAt >= startOfNextCalendarDay(now, timeZone)
      )
        return ok({ reviewStatus: 'complete' });
      if (await paused(db, now)) return ok({ reviewStatus: 'unavailable' });
      return ok({ reviewStatus: turn(row) });
    },

    async submit(
      target: ExerciseTarget | z.infer<typeof starterCard>,
      answer: unknown,
      forgot = false,
    ): Promise<EngineResult> {
      if (
        forgot
          ? answer !== undefined
          : typeof answer !== 'number' && (typeof answer !== 'string' || !answer.trim())
      )
        return {
          status: 400,
          body: { error: 'Send a text or number answer, or use dontRemember alone.' },
        };
      if ('cardId' in target) {
        const { deckId, cardId } = target;
        if (catalog().find((deck) => deck.id === deckId)?.cards[0]?.id !== cardId) return stale;
        const started = await decks.start({ deckId });
        if (started.status >= 400) return started;
        const [row] = await rows(db).where(
          and(owned, eq(userDecks.catalogId, deckId), eq(reviewItems.catalogCardId, cardId)),
        );
        if (!row || row.card.reps) return stale;
        target = turn(row).target;
      }
      if (target.mode !== 'review' || !target.sessionId) return stale;
      const now = clock();
      const sessionId = target.sessionId;
      return db.transaction(async (tx) => {
        await decks.lockLearner(tx);
        const [row] = await rows(tx)
          .where(
            and(
              owned,
              due(now),
              decksOnly ? isNotNull(reviewItems.deckId) : undefined,
              eq(reviewItems.sessionId, sessionId),
              eq(reviewCards.id, target.activityId),
              eq(reviewCards.conceptId, target.exerciseId),
            ),
          )
          .for('update', { of: [reviewCards, reviewItems] });
        if (!row || row.card.reps + 1 !== target.expectedAttempt) return stale;
        const { card, item } = row;
        const correct = !forgot && gradesCorrectly(item, String(answer), row.catalogId);
        const scheduled = scheduleReviewWithDetails(
          card.fsrs as Card,
          now,
          correct ? 'good' : 'again',
          timeZone,
          true,
          1,
        );
        const pause = await paused(tx, now);
        const disabled = pause === 'disabled';
        const next = disabled ? { ...scheduled.card, due: card.dueAt } : scheduled.card;
        await tx
          .update(reviewCards)
          .set({
            fsrs: next,
            dueAt: next.due,
            lastReviewAt: now,
            reps: next.reps,
            lapses: next.lapses,
          })
          .where(and(owned, eq(reviewCards.id, card.id)));
        const attemptId = crypto.randomUUID();
        await tx.insert(reviewLogs).values({
          id: attemptId,
          cardId: card.id,
          rating: String(scheduled.log.rating),
          fsrsLog: scheduled.log,
          rawDueAt: scheduled.rawDueAt,
          createdAt: now,
        });
        // Retire this widget handle so replaying it cannot open a future repetition.
        await tx
          .update(reviewItems)
          .set({ sessionId: crypto.randomUUID(), mastered: item.deckId ? correct : null })
          .where(eq(reviewItems.cardId, card.id));
        if (item.deckId && item.source === 'catalog' && !card.reps)
          await decks.advance(tx, item.deckId, now);
        const following = pause ? undefined : await first(tx, now, sessionId);
        return ok({
          status: 'graded',
          correct: Number(correct),
          credit: Number(correct),
          outcome: correct ? 'correct' : 'incorrect',
          feedback: [correct ? 'Correct.' : item.answer, item.explanation]
            .filter(Boolean)
            .join('\n'),
          correctAnswer: item.answer,
          sentence: item.sentence ?? undefined,
          sentenceTranslation: item.sentenceTranslation ?? undefined,
          reading: item.reading ?? undefined,
          explanation: item.explanation ?? undefined,
          graded_by: 'exact',
          attemptId,
          answeredTarget: target,
          attemptNo: next.reps,
          hintsUsed: 0,
          retryAllowed: false,
          activityCompleted: true,
          saved: true,
          dontRemember: forgot,
          reviewTitle: title(item),
          nextReviewAt: disabled ? undefined : next.due.toISOString(),
          ...(following
            ? turn(following)
            : decksOnly
              ? { next: 'list_decks' }
              : { next: 'get_study_progress', arguments: { view: 'reviews' } }),
        });
      });
    },
  };
}

export function isReviewItem(id: string) {
  return id.startsWith(prefix) && z.uuid().safeParse(id.slice(prefix.length)).success;
}
