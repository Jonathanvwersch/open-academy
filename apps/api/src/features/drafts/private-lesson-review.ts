import { startOfNextCalendarDay } from '@open-academy/engine/store';

export function privateLessonDueAt(input: { correct: boolean; now: Date; timeZone: string }): Date {
  if (!input.correct) return input.now;
  return startOfNextCalendarDay(input.now, input.timeZone);
}

export function missedPrivateLessonFeedback(authored: string): string {
  const guidance =
    'That option is not correct. Stay with this question, use the feedback, and try again.';
  const trimmed = authored.trim();
  return trimmed ? `${trimmed} ${guidance}` : guidance;
}
