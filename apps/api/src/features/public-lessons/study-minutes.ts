import { studyDays } from '@open-academy/engine/api';
import { z } from 'zod';

const aliases = new Map<string, (typeof studyDays)[number]>(
  studyDays.map((day) => [day.slice(0, 3), day]),
);
aliases.set('tues', 'tuesday');
aliases.set('weds', 'wednesday');
aliases.set('thur', 'thursday');
aliases.set('thurs', 'thursday');

export const dayGuidance = `Use each day once in dailyMinutes. Choose from ${studyDays.join(', ')} or ${[...aliases.keys()].join(', ')}. Short names ignore case.`;

const minutes = z
  .partialRecord(z.enum(studyDays), z.int().min(5).max(600))
  .refine((days) => Object.keys(days).length > 0);

export const studyMinutes = z.preprocess((value, ctx) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  const days = new Map<string, unknown>();
  for (const [key, amount] of Object.entries(value)) {
    const day = aliases.get(key.toLowerCase()) ?? studyDays.find((name) => name === key);
    if (!day) {
      ctx.addIssue({ code: 'custom', message: 'Unknown day in dailyMinutes.' });
      return z.NEVER;
    }
    if (days.has(day)) {
      ctx.addIssue({ code: 'custom', message: 'Multiple keys refer to the same day.' });
      return z.NEVER;
    }
    days.set(day, amount);
  }
  return Object.fromEntries(days);
}, minutes);
