import type { Card } from 'ts-fsrs';
import { createEmptyCard, fsrs, generatorParameters, Rating } from 'ts-fsrs';

export type ReviewRating = 'again' | 'hard' | 'good';

export const MAXIMUM_INTERVAL_DAYS = 60;

export function fsrsScheduler(enableFuzz = true) {
  return fsrs(
    generatorParameters({
      request_retention: 0.9,
      maximum_interval: MAXIMUM_INTERVAL_DAYS,
      enable_short_term: false,
      enable_fuzz: enableFuzz,
    }),
  );
}

export function newReviewCard(now: Date): Card {
  return createEmptyCard(now);
}

export function isSlowCorrectAnswer(input: {
  correct: number;
  durationMs?: number | null;
  targetSeconds?: number;
}): boolean {
  return (
    input.correct >= 1 &&
    input.durationMs !== undefined &&
    input.durationMs !== null &&
    input.targetSeconds !== undefined &&
    input.durationMs > input.targetSeconds * 1000
  );
}

export function mapReviewRating(input: {
  correct: number;
  hintsUsed: number;
  attemptNo: number;
  durationMs?: number | null;
  targetSeconds?: number;
}): Rating {
  if (input.correct <= 0) {
    return Rating.Again;
  }
  if (
    input.hintsUsed > 0 ||
    input.attemptNo > 1 ||
    input.correct < 1 ||
    isSlowCorrectAnswer(input)
  ) {
    return Rating.Hard;
  }
  return Rating.Good;
}

export function reviewActivityRating(
  items: Array<{
    correct: number;
    hintsUsed: number;
    durationMs?: number | null;
    targetSeconds?: number;
  }>,
): Rating {
  if (items.length === 0) return Rating.Again;
  const correctCount = items.filter((item) => item.correct >= 1).length;
  if (
    correctCount === items.length &&
    items.every((item) => item.hintsUsed === 0) &&
    items.every((item) => !isSlowCorrectAnswer(item))
  ) {
    return Rating.Good;
  }
  return correctCount / items.length >= 2 / 3 ? Rating.Hard : Rating.Again;
}

export function scheduleReview(
  card: Card,
  now: Date,
  rating: ReviewRating | Rating,
  timezone = 'UTC',
  enableFuzz = true,
  speed = 1,
) {
  const { card: next, log } = scheduleReviewWithDetails(
    card,
    now,
    rating,
    timezone,
    enableFuzz,
    speed,
  );
  return { card: next, log };
}

export function scheduleReviewWithDetails(
  card: Card,
  now: Date,
  rating: ReviewRating | Rating,
  timezone: string,
  enableFuzz: boolean,
  speed: number,
) {
  const mappedRating =
    rating === 'again'
      ? Rating.Again
      : rating === 'hard'
        ? Rating.Hard
        : rating === 'good'
          ? Rating.Good
          : rating;
  const safeRating =
    mappedRating === Rating.Again || mappedRating === Rating.Hard || mappedRating === Rating.Good
      ? mappedRating
      : mappedRating === Rating.Easy
        ? Rating.Good
        : Rating.Again;
  const scheduled = fsrsScheduler(enableFuzz).next(card, now, safeRating);
  const rawDueAt = scheduled.card.due;
  const earliestDue = startOfNextCalendarDay(now, timezone);
  const scale = speed !== 1 && safeRating !== Rating.Again;
  const dayMs = 86_400_000;
  const dueTime = scale
    ? now.getTime() +
      Math.min(MAXIMUM_INTERVAL_DAYS * dayMs, (rawDueAt.getTime() - now.getTime()) * speed)
    : rawDueAt.getTime();
  const due = new Date(Math.max(earliestDue.getTime(), dueTime));
  return {
    ...scheduled,
    card: {
      ...scheduled.card,
      due,
      scheduled_days: scale
        ? (due.getTime() - now.getTime()) / dayMs
        : scheduled.card.scheduled_days,
    },
    rawDueAt,
  };
}

export function scheduleInitialReview(
  card: Card,
  now: Date,
  rating: ReviewRating | Rating,
  timezone = 'UTC',
  enableFuzz = true,
  speed = 1,
) {
  return scheduleReview(card, now, rating, timezone, enableFuzz, speed);
}

export function retrievability(card: Card, now: Date, enableFuzz = true): number {
  return fsrsScheduler(enableFuzz).retrievability(card, now);
}

// A planner pass checks many cards against the same clock and timezone.
let lastDayBoundary: { time: number; timezone: string; midnight: number } | undefined;

function nextMidnightTime(now: Date, timezone: string): number {
  const time = now.getTime();
  if (lastDayBoundary?.time === time && lastDayBoundary.timezone === timezone) {
    return lastDayBoundary.midnight;
  }
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hourCycle: 'h23',
  });
  const fields = (date: Date) => {
    const parts = formatter.formatToParts(date);
    return Object.fromEntries(parts.map((part) => [part.type, Number(part.value)]));
  };
  const current = fields(now);
  const nextDate = new Date(Date.UTC(current.year, current.month - 1, current.day + 1));
  const target = Date.UTC(nextDate.getUTCFullYear(), nextDate.getUTCMonth(), nextDate.getUTCDate());
  let candidate = target;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const local = fields(new Date(candidate));
    const represented = Date.UTC(
      local.year,
      local.month - 1,
      local.day,
      local.hour,
      local.minute,
      local.second,
    );
    const adjustment = target - represented;
    candidate += adjustment;
    if (adjustment === 0) break;
  }
  // Some timezones jump at midnight. Verify the calendar boundary when the first
  // local hour is missing or occurs twice.
  const sameDay = (at: number) => {
    const date = fields(new Date(at));
    return date.year === current.year && date.month === current.month && date.day === current.day;
  };
  if (sameDay(candidate) || !sameDay(candidate - 1)) {
    let low = time;
    let high = time + 2 * 86_400_000;
    while (high - low > 1) {
      const mid = Math.floor((low + high) / 2);
      if (sameDay(mid)) low = mid;
      else high = mid;
    }
    candidate = high;
  }
  lastDayBoundary = { time, timezone, midnight: candidate };
  return candidate;
}

export function startOfNextCalendarDay(now: Date, timezone: string): Date {
  return new Date(nextMidnightTime(now, timezone));
}

export function isDueToday(dueAt: Date | string, now: Date, timezone: string): boolean {
  return new Date(dueAt).getTime() < nextMidnightTime(now, timezone);
}
