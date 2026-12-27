import { z } from 'zod';
import { options, payload } from './exercise-card.js';
import { type Review, review } from './review-data.js';
import { app } from './shell.js';

type Question = Extract<Review, { stage: 'question' }>;
const checkpoint = z.object({
  activityId: z.string(),
  title: z.string().nullish(),
  answered: z.string(),
  next: review.optional().catch(undefined),
});

type Progress = z.infer<typeof checkpoint>;
const stores = ['sessionStorage', 'localStorage'] as const;

type Snapshot = { turn: Question } | { title?: Question['title']; complete: boolean };

// Keep writing to the original message target across local Next question clicks.
let key: string;
const remembered = new Map<string, Progress>();

function storageKey(turn: Question) {
  // The target includes sessionId and activityId and distinguishes fresh attempts.
  return `academy.review.${JSON.stringify(turn.target)}`;
}

export function remember(turn: Review, next?: Review) {
  if (turn.stage !== 'question' || !key) return;
  const progress = {
    activityId: next?.activityId ?? turn.activityId,
    title: turn.title,
    answered: JSON.stringify(turn.target),
    // Only the parsed question belongs in storage, never the grade or learner input.
    next: next?.stage === 'question' && next.sessionId === turn.sessionId ? next : undefined,
  };
  const serialized = JSON.stringify(progress);
  for (const targetKey of new Set([key, storageKey(turn)])) {
    remembered.set(targetKey, progress);
    for (const store of stores) {
      try {
        window[store].setItem(targetKey, serialized);
      } catch {
        // Sandbox restrictions and quotas can differ between stores.
      }
    }
  }
}

export function saved(turn: Question, continuing: boolean) {
  const targetKey = storageKey(turn);
  if (!continuing) key = targetKey;
  const local = remembered.get(targetKey);
  if (local) return local;
  for (const store of stores) {
    try {
      const raw = window[store].getItem(targetKey);
      const progress = raw && checkpoint.safeParse(JSON.parse(raw)).data;
      if (progress) return progress;
    } catch {
      // Try the other store if access is blocked or the entry is corrupt.
    }
  }
}

function playable(turn: Question, next: Question, progress?: Progress) {
  if (next.sessionId !== turn.sessionId) return false;
  if (!progress) return true;
  const target = JSON.stringify(next.target);
  return target !== progress.answered && target !== JSON.stringify(turn.target);
}

export function preview(turn: Question, progress?: Progress) {
  const next = progress?.next;
  if (next && next.activityId === progress.activityId && playable(turn, next, progress))
    return next;
}

export async function checkReview(turn: Question, progress?: Progress): Promise<Snapshot> {
  const fallback: Snapshot = progress
    ? { complete: false, title: progress.title ?? turn.title }
    : { turn };
  const { sessionId } = turn;
  const activityId = progress?.activityId ?? turn.activityId;
  if (typeof app.callServerTool === 'function') {
    try {
      const result = await app.callServerTool(
        { name: 'get_review_status', arguments: { sessionId, activityId } },
        options,
      );
      const live = !result.isError && payload(result)?.reviewStatus;
      if (live === 'complete') return { complete: true, title: progress?.title ?? turn.title };
      if (!live || live === 'unavailable') return fallback;
      const next = review.safeParse(live).data;
      if (next && playable(turn, next, progress)) return { turn: next };
    } catch {
      // Only a saved checkpoint can confirm an answer when the host check fails.
    }
  }
  return fallback;
}
