import { createHash, randomBytes } from 'node:crypto';
import { localDateKey } from '@open-academy/engine';
import { and, eq, getTableColumns, gt, gte, isNull, lt, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '../../db/client.js';
import { hasStudyAccess } from '../../db/guest-retention.js';
import { hasCourseExtensions, publishedCourseIds } from '../../db/learner-content-state.js';
import {
  authSessions,
  googleLoginChallenges,
  lessonRuns,
  mcpCodes,
  mcpGrants,
  sessionActivities,
  studySessions,
  users,
} from '../../db/schema.js';
import { mergeGuestDecks } from './merge-guest-decks.js';

export const sessionSeconds = 365 * 24 * 60 * 60;
export const challengeSeconds = 600;
export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const secret = () => randomBytes(32).toString('base64url');

export async function issueChallenge(db: Database, now: Date) {
  const browserSecret = secret();
  const nonce = digest(browserSecret);
  await db.transaction(async (tx) => {
    await tx.delete(googleLoginChallenges).where(lt(googleLoginChallenges.expiresAt, now));
    await tx
      .insert(googleLoginChallenges)
      .values({ nonce, expiresAt: new Date(+now + challengeSeconds * 1000) });
  });
  return { browserSecret, nonce };
}

export async function sessionAccount(db: Database, token: string, now: Date) {
  const [session] = await db
    .select({
      user: { ...getTableColumns(users), publishedCourseIds, hasCourseExtensions },
      lastSeen: authSessions.lastSeenAt,
    })
    .from(authSessions)
    .innerJoin(users, eq(authSessions.userId, users.id))
    .where(and(eq(authSessions.tokenHash, digest(token)), gt(authSessions.expiresAt, now)));
  if (!session?.user.googleSubject) return;
  const renew = !session.lastSeen || +now - +session.lastSeen > 86_400_000;
  if (renew)
    await db
      .update(authSessions)
      .set({ lastSeenAt: now, expiresAt: new Date(+now + sessionSeconds * 1000) })
      .where(eq(authSessions.tokenHash, digest(token)));
  return { user: session.user, renew };
}

export async function firstCompletedLesson(db: Pick<Database, 'execute'>, userId: string) {
  const [first] = await db.execute<{ id: string }>(sql`
    SELECT id FROM (
      SELECT ${lessonRuns.id} AS id, ${lessonRuns.completedAt} AS completed FROM ${lessonRuns}
      WHERE ${lessonRuns.userId} = ${userId} AND ${lessonRuns.status} = 'completed'
      UNION ALL
      SELECT ${sessionActivities.id} AS id, ${sessionActivities.completedAt} AS completed FROM ${sessionActivities}
      JOIN ${studySessions} ON ${studySessions.id} = ${sessionActivities.sessionId}
      WHERE ${studySessions.userId} = ${userId} AND ${sessionActivities.kind} = 'learn' AND ${sessionActivities.status} = 'completed'
    ) AS lessons ORDER BY completed, id LIMIT 1`);
  return first?.id;
}

export async function signInAccount(
  db: Database,
  input: {
    identity: { subject: string; name: string; email?: string };
    guestCookie?: string;
    guestTtlHours?: number;
    intent: 'save' | 'signin';
    lessonId?: string;
    nonce: string;
    now: Date;
    timeZone: string;
  },
) {
  return db.transaction(async (tx) => {
    // Only one learner can claim this Google identity, including simultaneous first sign-ins.
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${input.identity.subject}, 0))`,
    );
    const [challenge] = await tx
      .select()
      .from(googleLoginChallenges)
      .where(
        and(
          eq(googleLoginChallenges.nonce, input.nonce),
          gt(googleLoginChallenges.expiresAt, input.now),
        ),
      )
      .for('update');
    if (!challenge) return { status: 'expired' } as const;

    const [existing] = await tx
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(eq(users.googleSubject, input.identity.subject));
    const guestId = z.uuid().safeParse(input.guestCookie);
    const [guest] =
      input.guestTtlHours && guestId.success
        ? await tx
            .select({ id: users.id })
            .from(users)
            .where(
              and(
                eq(users.id, guestId.data),
                isNull(users.googleSubject),
                sql`${users.prefs}->>'demo' = 'true'`,
                or(
                  gte(users.createdAt, new Date(+input.now - input.guestTtlHours * 3_600_000)),
                  hasStudyAccess(input.now),
                ),
              ),
            )
            .for('update')
        : [];
    if (input.intent === 'save') {
      // A returning tab may now hold a fresh guest cookie after the original demo expired.
      const learnerId =
        guest?.id ?? (existing?.id === input.guestCookie ? existing?.id : undefined);
      if (
        !learnerId ||
        !input.lessonId ||
        (await firstCompletedLesson(tx, learnerId)) !== input.lessonId
      )
        return { status: 'guest_missing' } as const;
    }
    if (existing && guest) {
      // Keep the challenge live until the learner explicitly retries with signin.
      if (input.intent === 'save') return { status: 'existing' } as const;
      await mergeGuestDecks(tx, guest.id, existing.id);
    }
    let account: { id: string } | undefined = existing;
    if (existing && input.identity.email && input.identity.email !== existing.email) {
      await tx.update(users).set({ email: input.identity.email }).where(eq(users.id, existing.id));
    }
    if (!account && guest) {
      await tx.delete(mcpGrants).where(eq(mcpGrants.userId, guest.id));
      await tx.delete(mcpCodes).where(eq(mcpCodes.userId, guest.id));
      [account] = await tx
        .update(users)
        .set({
          googleSubject: input.identity.subject,
          displayName: input.identity.name,
          email: input.identity.email,
          prefs: sql`${users.prefs} - 'demo'`,
        })
        .where(eq(users.id, guest.id))
        .returning({ id: users.id });
    } else if (!account) {
      [account] = await tx
        .insert(users)
        .values({
          googleSubject: input.identity.subject,
          displayName: input.identity.name,
          email: input.identity.email,
          timezone: input.timeZone,
          startDate: localDateKey(input.now, input.timeZone),
          prefs: { scheduleMinutes: 60 },
        })
        .returning({ id: users.id });
    }
    if (!account) throw new Error('Could not create learner');
    const token = secret();
    await tx.delete(googleLoginChallenges).where(eq(googleLoginChallenges.nonce, input.nonce));
    await tx.insert(authSessions).values({
      tokenHash: digest(token),
      userId: account.id,
      lastSeenAt: input.now,
      expiresAt: new Date(+input.now + sessionSeconds * 1000),
    });
    return {
      status: 'ok',
      token,
      switched: Boolean(guest && existing),
      claimedGuest: guest?.id === account.id,
    } as const;
  });
}
