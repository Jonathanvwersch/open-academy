import type { EngineResult } from '@open-academy/engine';
import { newReviewCard, startOfNextCalendarDay } from '@open-academy/engine/store';
import { and, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { type CatalogDeck, level, situation } from '../../content/decks.js';
import type { Database } from '../../db/client.js';
import type { DrizzleConnection } from '../../db/learner-core-store.js';
import { reviewItems, userDecks } from '../../db/review-item-schema.js';
import { reviewCards, users } from '../../db/schema.js';

export const deckId = z.string().trim().min(1).describe('Deck ID from list_decks.');
export const starterCard = z.strictObject({
  kind: z.literal('starter_card'),
  deckId,
  cardId: z.string().min(1).max(256),
});
export const filters = {
  deckId: deckId.optional().describe('Only due cards in this deck from list_decks.'),
  level: level.optional().describe('Only due cards at this level.'),
  situation: situation.optional().describe('Only due cards in this situation.'),
};
export const startDeck = z.strictObject({
  deckId,
  startLevel: level.optional().describe('Skip earlier levels.'),
  situation: filters.situation,
});
export const deckOutputs = {
  list_decks: z.object({
    decks: z.array(
      z.object({
        deckId: z.string(),
        title: z.string(),
        source: z.enum(['custom', 'catalog']),
        started: z.boolean(),
        language: z.string().optional(),
        variant: z.string().optional(),
        sourceLanguage: z.string().optional(),
        description: z.string().optional(),
        levels: z.array(level).optional(),
        startLevel: level.nullish(),
        currentLevel: level.nullish(),
        situation: situation.nullish(),
        unlocked: z.number(),
        due: z.number(),
        mastered: z.number(),
        total: z.number(),
      }),
    ),
  }),
  start_deck: z.object({
    deckId: z.string(),
    startLevel: level,
    situation: situation.nullable(),
    unlocked: z.number(),
    currentLevel: level,
  }),
  export_deck_anki: z.object({ title: z.string(), cardCount: z.number(), tsv: z.string() }),
};
const signIn = {
  status: 403 as const,
  body: { error: 'Sign in to export a deck for Anki.' },
};
export const missingDeck = {
  status: 404 as const,
  body: { error: 'Choose a deck from list_decks.' },
};
const ok = (body: unknown): EngineResult => ({ status: 200, body });
type Deck = typeof userDecks.$inferSelect;
type Item = Omit<typeof reviewItems.$inferInsert, 'sessionId' | 'cardId'>;
export async function enqueue(tx: DrizzleConnection, userId: string, dueAt: Date, items: Item[]) {
  // A widget can advance within a session without receiving the original filters.
  const sessions = new Map<string, string>();
  const rows = items.map((item) => {
    const id = crypto.randomUUID();
    const group = JSON.stringify([item.level, item.situation]);
    const sessionId = sessions.get(group) ?? crypto.randomUUID();
    sessions.set(group, sessionId);
    return {
      content: { ...item, cardId: id, sessionId },
      card: {
        id,
        userId,
        conceptId: `recall/${id}`,
        dimension: 'conceptual',
        fsrs: newReviewCard(dueAt),
        dueAt,
      },
    };
  });
  await tx.insert(reviewCards).values(rows.map((row) => row.card));
  await tx.insert(reviewItems).values(rows.map((row) => row.content));
}

function selected(deck: Pick<Deck, 'startLevel' | 'situation'>, catalog?: CatalogDeck) {
  return (
    catalog?.cards.filter(
      (card) =>
        (!deck.startLevel || card.level >= deck.startLevel) &&
        (!deck.situation || card.situation === deck.situation),
    ) ?? []
  );
}

const noMatchingCards = 'Check startLevel and situation. No cards match this selection.';

export function deckSelection(catalog: CatalogDeck[], input: z.infer<typeof startDeck>) {
  const info = catalog.find((deck) => deck.id === input.deckId);
  if (!info)
    return {
      status: 404 as const,
      error: 'Check deckId. Choose a catalog deck from list_decks {} and call start_deck {deckId}.',
    };
  const startLevel = input.startLevel ?? info.levels[0];
  const requested = { startLevel, situation: input.situation ?? null };
  if (!info.levels.includes(startLevel) || !selected(requested, info).length)
    return {
      status: 400 as const,
      error: `${noMatchingCards} Call start_deck {deckId} with deckId set to ${info.id} to use the default selection.`,
    };
  return { requested, info };
}

function savedSelection(deckId: string, { startLevel, situation }: Deck, reason: string) {
  return {
    error: `${reason} It starts at ${startLevel} and covers ${situation ?? 'all situations'}. The selection cannot be changed. Call get_next_activity {deckId} with deckId set to ${deckId} to continue.`,
    deckId,
    startLevel,
    situation,
  };
}

// Match stable IDs so later additions or rank edits never duplicate an unlocked card.
function locked(deck: Deck, catalog: CatalogDeck | undefined, ids: (string | null)[]) {
  const seen = new Set(ids);
  return selected(deck, catalog).filter((card) => !seen.has(card.id));
}

export function anki(title: string, items: Item[]) {
  // Anki file directives keep column names out of the first note.
  const field = (s?: string | null) =>
    s ? `"${s.replace(/[\t\r\n]+/g, ' ').replaceAll('"', '""')}"` : '';
  const columns = [
    'Front',
    'Back',
    'Explanation',
    'Hint',
    'Reading',
    'Sentence',
    'SentenceTranslation',
    'Tags',
    'NoteType',
  ];
  const lines = items.map((item) => {
    const tags = [
      item.level && `level::${item.level}`,
      item.situation && `situation::${item.situation}`,
      item.cardType && `type::${item.cardType}`,
      item.source && `source::${item.source}`,
      ...(item.grammarTags ?? []).map((tag) => `grammar::${tag.replace(/\s+/gu, '_')}`),
    ]
      .filter(Boolean)
      .join(' ');
    const front =
      item.cardType === 'cloze'
        ? item.prompt.replace(
            '___',
            () => `{{c1::${item.answer}${item.hint ? `::${item.hint}` : ''}}}`,
          )
        : item.prompt;
    return [
      field(front),
      field(item.answer),
      field(item.explanation),
      field(item.hint),
      field(item.reading),
      field(item.sentence),
      field(item.sentenceTranslation),
      tags,
      item.cardType === 'cloze' ? 'Cloze' : 'Basic',
    ].join('\t');
  });
  return ok({
    title,
    cardCount: lines.length,
    tsv: [
      '#separator:tab',
      '#html:false',
      '#tags column:8',
      '#notetype column:9',
      `#columns:${columns.join('\t')}`,
      ...lines,
    ].join('\n'),
  });
}

export function learnerDecks(
  db: Database,
  userId: string,
  clock: () => Date,
  timeZone: string,
  catalog: () => CatalogDeck[],
  signedIn: boolean,
) {
  async function lockLearner(tx: DrizzleConnection) {
    const [learner] = await tx
      .select({ subject: users.googleSubject })
      .from(users)
      .where(eq(users.id, userId))
      .for('share');
    if (!learner || (!signedIn && learner.subject)) throw new Error('Guest identity expired');
  }
  const owner = eq(userDecks.userId, userId);
  const find = (id: string) => catalog().find((d) => d.id === id);
  async function lookup(tx: DrizzleConnection, id: string) {
    const [deck] = await tx
      .select()
      .from(userDecks)
      .where(
        and(
          owner,
          z.uuid().safeParse(id).success ? eq(userDecks.id, id) : eq(userDecks.catalogId, id),
        ),
      );
    return deck;
  }
  async function advance(tx: DrizzleConnection, id: string, now: Date) {
    // Serialize concurrent last answers before checking for unseen cards.
    const [deck] = await tx
      .select()
      .from(userDecks)
      .where(and(owner, eq(userDecks.id, id)))
      .for('update');
    if (!deck?.catalogId) return;
    const existing = await tx
      .select({
        id: reviewItems.catalogCardId,
        reps: reviewCards.reps,
        suspended: reviewCards.suspendedAt,
      })
      .from(reviewItems)
      .innerJoin(reviewCards, eq(reviewItems.cardId, reviewCards.id))
      .where(
        and(
          eq(reviewItems.deckId, id),
          eq(reviewItems.source, 'catalog'),
          eq(reviewCards.userId, userId),
        ),
      );
    if (existing.some((row) => !row.suspended && !row.reps)) return deck;
    const batch = locked(
      deck,
      find(deck.catalogId),
      existing.map((row) => row.id),
    ).slice(0, 10);
    if (!batch.length) return deck;
    await enqueue(
      tx,
      userId,
      now,
      batch.map(({ id: catalogCardId, frequencyRank: _, ...item }) => ({
        ...item,
        catalogCardId,
        deckId: id,
        topic: deck.title,
        source: 'catalog',
      })),
    );
    const [updated] = await tx
      .update(userDecks)
      .set({
        unlocked: existing.length + batch.length,
        currentLevel: batch[batch.length - 1].level,
      })
      .where(eq(userDecks.id, id))
      .returning();
    return updated;
  }
  async function onlyDeckId() {
    const decks = await db.select({ id: userDecks.id }).from(userDecks).where(owner).limit(2);
    return decks.length === 1 ? decks[0].id : undefined;
  }
  async function list() {
    const owned = await db.select().from(userDecks).where(owner);
    const end = startOfNextCalendarDay(clock(), timeZone);
    const rows = owned.length
      ? await db
          .select({
            id: reviewItems.deckId,
            mastered: reviewItems.mastered,
            dueAt: reviewCards.dueAt,
            catalogCardId: reviewItems.catalogCardId,
            suspended: reviewCards.suspendedAt,
          })
          .from(reviewItems)
          .innerJoin(reviewCards, eq(reviewItems.cardId, reviewCards.id))
          .where(
            and(
              eq(reviewCards.userId, userId),
              inArray(
                reviewItems.deckId,
                owned.map((d) => d.id),
              ),
            ),
          )
      : [];
    const byDeck = new Map<string, typeof rows>();
    for (const row of rows) {
      if (!row.id) continue;
      const group = byDeck.get(row.id);
      if (group) group.push(row);
      else byDeck.set(row.id, [row]);
    }
    const decks = owned.map((deck) => {
      const info = deck.catalogId ? find(deck.catalogId) : undefined;
      const cards = byDeck.get(deck.id) ?? [];
      return {
        deckId: deck.catalogId ?? deck.id,
        title: deck.title,
        started: true,
        source: deck.catalogId ? 'catalog' : 'custom',
        language: info?.language,
        variant: info?.variant,
        sourceLanguage: info?.sourceLanguage,
        description: info?.description,
        levels: info?.levels,
        startLevel: deck.startLevel,
        currentLevel: deck.currentLevel,
        situation: deck.situation,
        unlocked: cards.length,
        total:
          cards.length +
          locked(
            deck,
            info,
            cards.map((c) => c.catalogCardId),
          ).length,
        due: cards.filter((c) => !c.suspended && c.dueAt < end).length,
        mastered: cards.filter((c) => c.mastered).length,
      };
    });
    const available = catalogListing(
      catalog().filter((c) => !owned.some((d) => d.catalogId === c.id)),
    );
    return ok({ decks: [...decks, ...available] });
  }
  async function start(input: z.infer<typeof startDeck>) {
    const { deckId } = input;
    const selection = deckSelection(catalog(), input);
    if (selection.error !== undefined) {
      const saved = selection.status === 400 ? await lookup(db, deckId) : undefined;
      return {
        status: selection.status,
        body: saved ? savedSelection(deckId, saved, noMatchingCards) : { error: selection.error },
      };
    }
    const { requested, info } = selection;
    const initial = requested.startLevel;
    return db.transaction(async (tx) => {
      await lockLearner(tx);
      // The unique learner and catalog pair decides which concurrent selection wins.
      const [created] = await tx
        .insert(userDecks)
        .values({
          userId,
          catalogId: deckId,
          title: info.title,
          currentLevel: initial,
          ...requested,
        })
        .onConflictDoNothing()
        .returning();
      const deck = created ?? (await lookup(tx, deckId));
      const effective = { deckId, startLevel: deck.startLevel, situation: deck.situation };
      if (deck.startLevel !== initial || deck.situation !== requested.situation)
        return {
          status: 409 as const,
          body: savedSelection(deckId, deck, 'This deck already uses a different selection.'),
        };
      const updated = await advance(tx, deck.id, clock());
      return ok({ ...effective, unlocked: updated?.unlocked, currentLevel: updated?.currentLevel });
    });
  }
  async function exportAnki(id: string) {
    if (!signedIn) return signIn;
    const deck = await lookup(db, id);
    if (!deck) return missingDeck;
    const info = deck.catalogId ? find(deck.catalogId) : undefined;
    if (deck.catalogId && !info)
      return {
        status: 409 as const,
        body: {
          error: 'The catalog deck is unavailable. A complete Anki export cannot be created.',
        },
      };
    const saved = await db
      .select({ item: reviewItems })
      .from(reviewItems)
      .innerJoin(reviewCards, eq(reviewCards.id, reviewItems.cardId))
      .where(and(eq(reviewItems.deckId, deck.id), eq(reviewCards.userId, userId)))
      .orderBy(reviewItems.cardId);
    const items: Item[] = saved.map((row) => row.item);
    if (info) {
      const remaining = locked(
        deck,
        info,
        saved.map((row) => row.item.catalogCardId),
      );
      for (const card of remaining) items.push({ ...card, source: 'catalog' });
    }
    return anki(deck.title, items);
  }
  async function custom(tx: DrizzleConnection, title: string) {
    const customKey = title.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ');
    await tx.insert(userDecks).values({ userId, title, customKey }).onConflictDoNothing();
    const [deck] = await tx
      .select()
      .from(userDecks)
      .where(and(owner, eq(userDecks.customKey, customKey)));
    return deck;
  }
  function notStarted(id: string) {
    if (!find(id)) return missingDeck;
    return {
      status: 409 as const,
      body: {
        error: 'Use start_deck first to begin this deck.',
      },
    };
  }
  async function canPreview(deckId: string, cardId: string) {
    const deck = await lookup(db, deckId);
    if (!deck) return true;
    if (deck.situation || deck.startLevel !== find(deckId)?.levels[0]) return false;
    const [row] = await db
      .select({ card: reviewCards })
      .from(reviewItems)
      .innerJoin(reviewCards, eq(reviewCards.id, reviewItems.cardId))
      .where(
        and(
          eq(reviewItems.deckId, deck.id),
          eq(reviewItems.catalogCardId, cardId),
          eq(reviewCards.userId, userId),
        ),
      );
    return Boolean(
      row &&
        !row.card.reps &&
        !row.card.suspendedAt &&
        row.card.dueAt < startOfNextCalendarDay(clock(), timeZone),
    );
  }
  return {
    canPreview,
    lockLearner,
    start,
    list,
    onlyDeckId,
    exportAnki,
    advance,
    lookup,
    custom,
    notStarted,
  };
}

export function catalogListing(catalog: CatalogDeck[]) {
  return catalog.map(({ cards, id, aliases: _aliases, ...meta }) => ({
    ...meta,
    deckId: id,
    source: 'catalog',
    started: false,
    total: cards.length,
    unlocked: 0,
    due: 0,
    mastered: 0,
  }));
}
