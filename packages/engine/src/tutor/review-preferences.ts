import type { TutoringPreferences } from '../api/tutoring-memory.js';
import type { CoreStore, Settings } from '../store/core-store.js';
import { tutoringPreferences } from './tutoring-memory-schema.js';

export function readTutoringPreferences(prefs: Record<string, unknown> | undefined) {
  const parsed = tutoringPreferences.safeParse(prefs?.tutoring);
  return parsed.success ? parsed.data : {};
}

export function reviewsArePaused(
  prefs: TutoringPreferences,
  until: Date | null,
  now: Date,
  timeZone: string,
) {
  if (until && until > now) return true;
  const quiet = prefs.reviewQuietHours;
  if (!quiet) return false;
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(now);
  return quiet.start < quiet.end
    ? time >= quiet.start && time < quiet.end
    : time >= quiet.start || time < quiet.end;
}

// Undefined means no upcoming clock change can affect this schedule.
export function reviewScheduleStatus(
  prefs: Record<string, unknown> | undefined,
  until: Date | null,
  now: Date,
  timeZone: string,
) {
  if (prefs?.reviewsEnabled === false) return true;
  const preferences = readTutoringPreferences(prefs);
  return preferences.reviewQuietHours || until
    ? reviewsArePaused(preferences, until, now, timeZone)
    : undefined;
}

export function isScheduledReview({ kind }: { kind: string }) {
  return kind === 'review' || kind === 'multistep';
}

// A follow-up or manually requested review is an explicit choice. In regular
// sessions the first row may be marked in progress before the learner sees it.
export function deferredSessionReviews(
  activities: readonly { id: string; kind: string; status: string }[],
  attempts: ReadonlyMap<string, ReadonlySet<string>>,
  paused: boolean,
  plan: unknown,
) {
  const context = plan as { quizFollowUp?: string; requestedReviews?: boolean } | null;
  return new Set(
    paused && !context?.quizFollowUp && !context?.requestedReviews
      ? activities
          .filter(
            (row) =>
              isScheduledReview(row) &&
              (row.status === 'planned' || row.status === 'in_progress') &&
              !attempts.get(row.id)?.size,
          )
          .map((row) => row.id)
      : [],
  );
}

export async function loadDeferredSessionReviews(
  session: { status: string; plan: unknown } | undefined,
  activities: readonly { id: string; kind: string; status: string }[],
  attempts: ReadonlyMap<string, ReadonlySet<string>>,
  context: {
    store: Pick<CoreStore, 'readReviewPause'>;
    settings: () => Promise<Settings | undefined>;
    userId: string;
    now: Date;
    timeZone: string;
  },
) {
  const deferred = deferredSessionReviews(
    activities,
    attempts,
    session?.status === 'active',
    session?.plan,
  );
  let reviewsPaused: boolean | undefined;
  if (deferred.size) {
    const { userId, store, now, timeZone } = context;
    const [settings, until] = await Promise.all([
      context.settings(),
      store.readReviewPause(userId, now),
    ]);
    reviewsPaused = reviewScheduleStatus(settings?.prefs, until, now, timeZone);
    if (!reviewsPaused) deferred.clear();
  }
  return { deferred, reviewsPaused };
}
