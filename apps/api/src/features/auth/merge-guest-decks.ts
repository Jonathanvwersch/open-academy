import { eq, sql } from 'drizzle-orm';
import type { Transaction } from '../../db/learner-core-store.js';
import { userDecks } from '../../db/review-item-schema.js';
import { users } from '../../db/schema.js';

// signInAccount already locks the guest. Deck writes take shared learner locks,
// so both collections stay stable until the login transaction commits.
export async function mergeGuestDecks(tx: Transaction, guest: string, account: string) {
  const [deck] = await tx
    .select({ id: userDecks.id })
    .from(userDecks)
    .where(eq(userDecks.userId, guest))
    .limit(1);
  if (!deck) return;
  await tx.select({ id: users.id }).from(users).where(eq(users.id, account)).for('update');

  // Catalog slugs and normalized custom titles identify matching decks. Only
  // catalog cards have a stable cross-learner identity. Keep both custom cards
  // even when their prompts happen to match.
  const matches = sql`
    select g.id as source, a.id as destination from user_decks g join user_decks a
      on (a.catalog_id = g.catalog_id or a.custom_key = g.custom_key)
    where g.user_id = ${guest} and a.user_id = ${account}`;
  const duplicates = sql`
    select g.card_id as source, a.card_id as destination from (${matches}) d
    join review_items g on g.deck_id = d.source
    join review_items a on a.deck_id = d.destination and a.catalog_card_id = g.catalog_card_id`;

  // The account keeps its selection, FSRS state and mastery on conflicts.
  // Reparent every log before deleting the redundant card and its item.
  await tx.execute(sql`update review_logs l set card_id = c.destination
    from (${duplicates}) c where l.card_id = c.source`);
  await tx.execute(sql`delete from review_cards c using (${duplicates}) d
    where c.user_id = ${guest} and c.id = d.source`);

  // Move intact cards, including their logs and due dates. Diagnostic runs
  // stay private to the original learner.
  await tx.execute(sql`update review_cards c set user_id = ${account}
    from review_items i join user_decks d on d.id = i.deck_id
    where d.user_id = ${guest} and c.user_id = ${guest} and c.id = i.card_id`);
  await tx.execute(sql`update review_items i set diagnostic_id = null, skill_id = null,
    deck_id = coalesce(m.destination, d.id)
    from user_decks d left join (${matches}) m on m.source = d.id
    where i.deck_id = d.id and d.user_id = ${guest}`);
  await tx.execute(sql`update user_decks d set unlocked = (
    select count(*) from review_items i where i.deck_id = d.id and i.source = 'catalog'
  ) from (${matches}) m where d.id = m.destination`);
  await tx.execute(sql`delete from user_decks d using (${matches}) m where d.id = m.source`);
  await tx.update(userDecks).set({ userId: account }).where(eq(userDecks.userId, guest));
}
