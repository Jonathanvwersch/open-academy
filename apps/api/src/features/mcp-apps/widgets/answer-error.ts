import { ui } from './exercise-copy.js';
import { payload } from './payload.js';

export function hostError(error: unknown) {
  const message = error instanceof Error ? error.message : error;
  return typeof message === 'string' && message.trim()
    ? message.replace(/[:—]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300)
    : ui.failed;
}

export function toolError(content: unknown, structuredContent?: unknown) {
  const data = payload({ content, structuredContent });
  if (data?.staleTarget === true) return { message: ui.stale, stale: true };
  if (typeof data?.error === 'string' || typeof data?.feedback === 'string')
    return { message: hostError(data.error ?? data.feedback) };
  const text = Array.isArray(content) && content[0]?.text;
  if (typeof text !== 'string') return { message: ui.failed, host: true };
  return { message: hostError(text), host: true };
}

export function attemptKey(target: Record<string, unknown>) {
  return [
    target.exerciseId,
    target.itemId,
    target.problemId,
    target.activityId,
    target.expectedAttempt,
  ]
    .filter((value) => value !== undefined)
    .join(' · ');
}

export function chatAnswer(target: Record<string, unknown>, answer: unknown) {
  const key = attemptKey(target);
  const value =
    typeof answer === 'object' && answer !== null && !Array.isArray(answer)
      ? Object.entries(answer)
          .map(([field, value]) => `${field} = ${value}`)
          .join('\n')
      : String(answer);
  return `Check whether my answer was saved. Submit only for the same current question and attempt (${key}). My answer is\n${value}`;
}
