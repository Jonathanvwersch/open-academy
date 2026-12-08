import type { LessonRunAnswerPayload, LessonRunPayload } from '@open-academy/engine/api';
import { apiFetch } from '../../api/authenticated-fetch.js';

export async function startLessonPractice(
  conceptId: string,
  input: { pointId: string; activityId?: string; warmup?: boolean },
) {
  const response = await apiFetch(`/api/lessons/${encodeURIComponent(conceptId)}/run/practice`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = (await response.json()) as LessonRunPayload & { error?: string };
  if (!response.ok || !data.run) {
    throw new Error(data.error ?? 'Could not load a practice question.');
  }
  return data.run;
}

export async function submitLessonProblem(
  conceptId: string,
  input: { problemId: string; answer: unknown; durationMs: number; activityId?: string },
) {
  const response = await apiFetch(`/api/lessons/${encodeURIComponent(conceptId)}/run/answer`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = (await response.json()) as LessonRunAnswerPayload & { error?: string };
  if (!response.ok || !data.state) throw new Error(data.error ?? 'Your answer was not saved.');
  return data;
}
