import { expect, it } from 'vitest';
import { isDueToday, startOfNextCalendarDay } from './fsrs.js';

it('keeps the midnight cutoff specific to the instant and timezone across DST', () => {
  const now = new Date('2026-11-01T07:00:00Z');
  const zone = 'America/Los_Angeles';
  const midnight = '2026-11-02T08:00:00.000Z';
  const returned = startOfNextCalendarDay(now, zone);
  expect(returned.toISOString()).toBe(midnight);
  returned.setTime(0);
  expect(isDueToday('2026-11-02T07:59:59.999Z', now, zone)).toBe(true);
  expect(isDueToday(midnight, now, zone)).toBe(false);
  expect(startOfNextCalendarDay(now, 'UTC').toISOString()).toBe('2026-11-02T00:00:00.000Z');
  now.setTime(Date.parse(midnight));
  expect(isDueToday(midnight, now, zone)).toBe(true);
});
