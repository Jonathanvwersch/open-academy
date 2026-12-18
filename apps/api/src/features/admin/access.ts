import { createHash, timingSafeEqual } from 'node:crypto';
import type { Context } from 'hono';
import { z } from 'zod';
import type { ApiEnv } from '../../http/context.js';

const hourMs = 60 * 60 * 1000;
const defaultHours = 24;
const maxHours = defaultHours * 365;

export function statsDenied(context: Context<ApiEnv>) {
  const expected = process.env.STATS_TOKEN;
  if (!expected) return context.json({ error: 'Stats are not configured.' }, 503);
  const provided = bearerToken(context.req.header('Authorization'));
  if (!provided || !tokenMatches(provided, expected)) {
    return context.json({ error: 'Unauthorized.' }, 401);
  }
  return undefined;
}

export function statsWindow(
  sinceValue: string | undefined,
  untilValue: string | undefined,
  hoursValue: string | undefined,
) {
  const hours = parseHours(hoursValue);
  if (hoursValue !== undefined && hours === null) {
    return { error: `hours must be a whole number from 1 to ${maxHours}.` };
  }
  const span = (hours ?? defaultHours) * hourMs;
  if (sinceValue === undefined && untilValue === undefined) {
    const until = new Date();
    return { since: new Date(until.getTime() - span), until };
  }
  const since = parseBound(sinceValue);
  const until = parseBound(untilValue);
  if (sinceValue !== undefined && since === null) {
    return { error: 'since must be an ISO-8601 timestamp.' };
  }
  if (untilValue !== undefined && until === null) {
    return { error: 'until must be an ISO-8601 timestamp.' };
  }
  const end = until ?? new Date();
  const start = since ?? new Date(end.getTime() - span);
  if (start.getTime() > end.getTime()) return { error: 'since must be before until.' };
  return { since: start, until: end };
}

export function iso(value: unknown) {
  const date = value instanceof Date ? value : new Date(String(value));
  return date.toISOString();
}

function parseHours(value: string | undefined): number | null | undefined {
  if (value === undefined) return undefined;
  if (!/^[1-9]\d*$/.test(value)) return null;
  const hours = Number(value);
  if (!Number.isSafeInteger(hours) || hours > maxHours) return null;
  return hours;
}

function parseBound(value: string | undefined): Date | null | undefined {
  if (value === undefined) return undefined;
  const datetime = z.iso.datetime({ offset: true }).safeParse(value);
  if (datetime.success) return new Date(datetime.data);
  const date = z.iso.date().safeParse(value);
  if (date.success) return new Date(`${date.data}T00:00:00.000Z`);
  return null;
}

function bearerToken(header: string | undefined) {
  if (!header || header.length > 4096) return undefined;
  return /^Bearer (\S+)$/i.exec(header)?.[1];
}

function tokenMatches(provided: string, expected: string) {
  const left = createHash('sha256').update(provided).digest();
  const right = createHash('sha256').update(expected).digest();
  return timingSafeEqual(left, right);
}
