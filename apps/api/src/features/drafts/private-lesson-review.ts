import { startOfNextCalendarDay } from '@open-academy/engine/store';

export function privateLessonDueAt(input: { correct: boolean; now: Date; timeZone: string }): Date {
  if (!input.correct) return input.now;
  return startOfNextCalendarDay(input.now, input.timeZone);
}

export function privateLessonFeedback(correct: boolean, authored: string): string {
  return correct
    ? authored
    : 'That option is not correct. Review the worked example and try again.';
}
