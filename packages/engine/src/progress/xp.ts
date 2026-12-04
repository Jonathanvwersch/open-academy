import type { SessionKind, SessionPreferences } from '../planner/session-budget.js';
import { dailyStudyMinutes, sessionBudget } from '../planner/session-budget.js';

export const XP_PER_REMAINING_TOPIC = 40;
export const LESSON_STEP_XP = 15;
export const LESSON_EXPLANATION_XP = 5;
export const ACTIVITY_XP_SCALE = {
  perfectScore: 1,
  perfectMultiplier: 1.25,
  fullCreditScore: 0.8,
  fullCreditMultiplier: 1,
  reducedCreditScore: 0.6,
  reducedCreditMultiplier: 0.75,
  minimalCreditScore: 0.4,
  minimalCreditMultiplier: 0.25,
  rushedAnswerMaxDurationMs: 4_000,
  rushedWrongAnswerMinimum: 3,
  rushedWrongAnswerRatio: 0.5,
  firstPenaltyMultiplier: 0.5,
  repeatPenaltyMultiplier: 1,
} as const;

export type ActivityXpReason = 'perfect_bonus' | 'rushed_answers';

export interface ActivityAnswer {
  correct: number;
  durationMs: number | null;
}

export function activityXpAward(
  plannedXp: number,
  firstAnswers: readonly ActivityAnswer[],
  allAnswers: readonly ActivityAnswer[],
  hadPenaltyToday: boolean,
): { amount: number; reason?: ActivityXpReason } {
  if (allAnswers.length > 0) {
    const rushedWrongAnswers = allAnswers.filter(
      (answer) =>
        answer.correct < 1 &&
        answer.durationMs !== null &&
        answer.durationMs < ACTIVITY_XP_SCALE.rushedAnswerMaxDurationMs,
    ).length;
    if (
      rushedWrongAnswers >= ACTIVITY_XP_SCALE.rushedWrongAnswerMinimum &&
      rushedWrongAnswers / allAnswers.length >= ACTIVITY_XP_SCALE.rushedWrongAnswerRatio
    ) {
      const multiplier = hadPenaltyToday
        ? ACTIVITY_XP_SCALE.repeatPenaltyMultiplier
        : ACTIVITY_XP_SCALE.firstPenaltyMultiplier;
      return { amount: -Math.round(plannedXp * multiplier), reason: 'rushed_answers' };
    }
  }

  if (firstAnswers.length === 0) return { amount: 0 };
  const score = firstAnswers.filter((answer) => answer.correct >= 1).length / firstAnswers.length;
  if (score >= ACTIVITY_XP_SCALE.perfectScore) {
    return {
      amount: Math.round(plannedXp * ACTIVITY_XP_SCALE.perfectMultiplier),
      reason: 'perfect_bonus',
    };
  }
  if (score >= ACTIVITY_XP_SCALE.fullCreditScore) {
    return { amount: plannedXp * ACTIVITY_XP_SCALE.fullCreditMultiplier };
  }
  if (score >= ACTIVITY_XP_SCALE.reducedCreditScore) {
    return { amount: Math.round(plannedXp * ACTIVITY_XP_SCALE.reducedCreditMultiplier) };
  }
  if (score >= ACTIVITY_XP_SCALE.minimalCreditScore) {
    return { amount: Math.round(plannedXp * ACTIVITY_XP_SCALE.minimalCreditMultiplier) };
  }
  return { amount: 0 };
}

export interface XpEventDate {
  amount: number;
  localDate: string;
  reason?: string | null;
}

export interface LessonXpState {
  points: Array<{ status: string }>;
}

export function sessionKindForDate(localDate: string): Exclude<SessionKind, 'custom'> {
  const weekday = new Date(`${localDate}T00:00:00.000Z`).getUTCDay();
  if (weekday === 6) return 'saturday';
  if (weekday === 0) return 'sunday';
  return 'weekday';
}

export function defaultAverageDailyXp(prefs?: SessionPreferences): number {
  return Object.values(dailyStudyMinutes(prefs)).reduce((sum, minutes) => sum + minutes, 0) / 7;
}

export function xpGoalFor(localDate: string, prefs?: SessionPreferences): number {
  return sessionBudget(sessionKindForDate(localDate), prefs, localDate);
}

export function estimateTaskXp(
  activity: { kind: string; plannedMinutes: number },
  lessonState?: LessonXpState,
): number {
  if (activity.kind === 'learn' && lessonState) {
    return lessonState.points.filter((point) => point.status !== 'passed').length * LESSON_STEP_XP;
  }
  if (activity.kind === 'lab' || activity.kind === 'paper') return 0;
  return activity.plannedMinutes;
}

export function weekXp(
  events: readonly XpEventDate[],
  todayLocal: string,
  prefs?: SessionPreferences,
) {
  const monday = new Date(`${todayLocal}T00:00:00.000Z`);
  const daysSinceMonday = (monday.getUTCDay() + 6) % 7;
  monday.setUTCDate(monday.getUTCDate() - daysSinceMonday);
  const totals = new Map<string, number>();
  for (const event of events) {
    totals.set(event.localDate, (totals.get(event.localDate) ?? 0) + event.amount);
  }
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday);
    date.setUTCDate(monday.getUTCDate() + index);
    const localDate = date.toISOString().slice(0, 10);
    return {
      date: localDate,
      xp: totals.get(localDate) ?? 0,
      goal: xpGoalFor(localDate, prefs),
    };
  });
}

export function coursePercent(topicsDone: number, topicsTotal: number): number {
  return topicsTotal > 0 ? Math.round((topicsDone / topicsTotal) * 100) : 0;
}

export function averageDailyXp(events: readonly XpEventDate[], todayLocal: string): number {
  const firstDate = shiftLocalDate(todayLocal, -13);
  const total = events.reduce(
    (sum, event) =>
      event.localDate >= firstDate && event.localDate <= todayLocal ? sum + event.amount : sum,
    0,
  );
  return total / 14;
}

const dateFormatters = new Map<string, Intl.DateTimeFormat>();

export function localDateKey(date: Date, timeZone: string): string {
  let formatter = dateFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    if (dateFormatters.size >= 64) dateFormatters.clear();
    dateFormatters.set(timeZone, formatter);
  }
  const parts = formatter.formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function shiftLocalDate(localDate: string, days: number): string {
  const date = new Date(`${localDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function localDateDifference(from: string, to: string): number {
  const days = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000;
  return Math.max(-36_600, Math.min(36_600, days));
}
