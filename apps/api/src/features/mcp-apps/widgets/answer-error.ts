import { ui } from './exercise-copy.js';

export function hostError(error: unknown) {
  const message = error instanceof Error ? error.message : error;
  return typeof message === 'string' && message.trim()
    ? message.replace(/[:—]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300)
    : ui.failed;
}

export function toolError(content: unknown) {
  const text = Array.isArray(content) && content[0]?.text;
  if (typeof text !== 'string') return { message: ui.failed, host: true };
  try {
    const data = JSON.parse(text);
    if (data?.staleTarget === true) return { message: ui.stale, stale: true };
    if (typeof data?.error === 'string' || typeof data?.feedback === 'string')
      return { message: hostError(data.error ?? data.feedback) };
  } catch {
    // Hosts can return plain text instead of an Academy error.
  }
  return { message: hostError(text), host: true };
}

export function chatAnswer(target: Record<string, unknown>, answer: unknown) {
  const key = [target.exerciseId, target.itemId, target.activityId, target.expectedAttempt]
    .filter((value) => value !== undefined)
    .join(' · ');
  const value =
    typeof answer === 'object' && answer !== null && !Array.isArray(answer)
      ? Object.entries(answer)
          .map(([field, value]) => `${field} = ${value}`)
          .join('\n')
      : String(answer);
  return `Check whether my answer was saved. Submit only for the same current question and attempt (${key}). My answer is\n${value}`;
}
