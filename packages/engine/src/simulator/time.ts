import { localDateKey } from '../progress/xp.js';

export function dateAfter(localDate: string, days: number): string {
  const date = new Date(`${localDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function localNoon(localDate: string, timeZone: string): Date {
  return localTime(localDate, timeZone, 12);
}

export function localTime(localDate: string, timeZone: string, hour: number): Date {
  const [year = 0, month = 1, day = 1] = localDate.split('-').map(Number);
  const target = Date.UTC(year, month - 1, day, hour);
  let timestamp = target;
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  for (let iteration = 0; iteration < 3; iteration += 1) {
    const parts = Object.fromEntries(
      formatter.formatToParts(new Date(timestamp)).map((part) => [part.type, part.value]),
    );
    const localAsUtc = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
      Number(parts.second),
    );
    timestamp += target - localAsUtc;
  }
  return new Date(timestamp);
}

export function localDate(date: Date, timeZone: string): string {
  return localDateKey(date, timeZone);
}
