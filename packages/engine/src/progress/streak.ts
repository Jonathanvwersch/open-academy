import type { StreakPayload } from '../api/progress.js';
import { shiftLocalDate, type XpEventDate } from './xp.js';

// XP dates are recorded in the learner's timezone when the activity is completed.
export function buildStreak(
  events: readonly (XpEventDate & { hasPositiveXp?: boolean })[],
  today: string,
  skillDays: Iterable<string> = [],
): StreakPayload {
  const active = new Set<string>();
  for (const date of skillDays) {
    if (date <= today) active.add(date);
  }
  for (const event of events) {
    if ((event.hasPositiveXp ?? event.amount > 0) && event.localDate <= today) {
      active.add(event.localDate);
    }
  }
  const dates = [...active].sort();
  const todayComplete = active.has(today);
  let cursor = todayComplete ? today : shiftLocalDate(today, -1);
  let current = 0;
  while (active.has(cursor)) {
    current += 1;
    cursor = shiftLocalDate(cursor, -1);
  }
  let longest = 0;
  let run = 0;
  let previous = '';
  for (const date of dates) {
    run = previous === shiftLocalDate(date, -1) ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = date;
  }
  return {
    current,
    longest,
    activeDays: active.size,
    lastActiveDate: dates.at(-1) ?? null,
    todayComplete,
    days: Array.from({ length: 7 }, (_, index) => {
      const date = shiftLocalDate(today, index - 6);
      return { date, complete: active.has(date) };
    }),
  };
}
