import { z } from 'zod';
import { payload } from './exercise-card.js';
import { type Review, review } from './review-data.js';
import { app } from './shell.js';

type Question = Extract<Review, { stage: 'question' }>;
const prefix = 'academy.review.';
const maxEntries = 32;
const lifetime = 24 * 60 * 60 * 1000;
const checkpoint = z.object({
  savedAt: z.number().default(() => Date.now()),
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
  return `${prefix}${JSON.stringify(turn.target)}`;
}

function read(store: Storage, name: string) {
  const raw = store.getItem(name);
  if (raw === null) return;
  try {
    const data = JSON.parse(raw);
    const progress = checkpoint.safeParse(data).data;
    if (progress && progress.savedAt > Date.now() - lifetime) {
      // Start the lifetime once for receipts from before timestamps were added.
      if (data.savedAt === undefined) {
        try {
          store.setItem(name, JSON.stringify(progress));
        } catch {
          // A read-only store can still confirm that the question was answered.
        }
      }
      return progress;
    }
  } catch {
    // Drop corrupt entries without disturbing the other checkpoints.
  }
  store.removeItem(name);
}

function write(store: Storage, entries: Map<string, Progress>) {
  const older: { name: string; savedAt: number }[] = [];
  for (const name of Object.keys(store)) {
    if (!name.startsWith(prefix) || entries.has(name)) continue;
    const progress = read(store, name);
    if (progress) older.push({ name, savedAt: progress.savedAt });
  }
  older.sort((a, b) => b.savedAt - a.savedAt);
  for (const entry of older.splice(maxEntries - entries.size)) store.removeItem(entry.name);
  for (const [name, progress] of entries) {
    const value = JSON.stringify(progress);
    try {
      store.setItem(name, value);
    } catch (error) {
      // A large question can hit the origin quota before the entry limit.
      if (!(error instanceof DOMException && error.name === 'QuotaExceededError')) throw error;
      // Prefer a small receipt to leaving a stale preview in place.
      if (!progress.next) throw error;
      store.setItem(name, JSON.stringify({ ...progress, next: undefined }));
    }
  }
}

function persist(entries: Map<string, Progress>) {
  // Refresh insertion order when the original card advances to another question.
  for (const [name, progress] of entries) {
    remembered.delete(name);
    remembered.set(name, progress);
  }
  for (const name of remembered.keys()) {
    if (remembered.size <= maxEntries) break;
    remembered.delete(name);
  }
  for (const store of stores) {
    try {
      write(window[store], entries);
    } catch {
      // Sandbox restrictions and quotas can differ between stores.
    }
  }
}

export function remember(turn: Review, next?: Review) {
  if (turn.stage !== 'question' || !key) return;
  const receipt = {
    savedAt: Date.now(),
    activityId: next?.activityId ?? turn.activityId,
    title: turn.title,
    answered: JSON.stringify(turn.target),
  };
  // Only the original card needs a preview. Intermediate targets stay closed
  // on replay without retaining another copy of each question.
  const entries = new Map<string, Progress>();
  entries.set(key, {
    ...receipt,
    next: next?.stage === 'question' && next.sessionId === turn.sessionId ? next : undefined,
  });
  const currentKey = storageKey(turn);
  if (currentKey !== key) entries.set(currentKey, receipt);
  persist(entries);
}

export function clearPreview(turn: Question, progress?: Progress) {
  if (progress?.next) persist(new Map([[storageKey(turn), { ...progress, next: undefined }]]));
}

export function saved(turn: Question, continuing: boolean) {
  const targetKey = storageKey(turn);
  if (!continuing) key = targetKey;
  let latest = remembered.get(targetKey);
  if (latest && latest.savedAt <= Date.now() - lifetime) {
    remembered.delete(targetKey);
    latest = undefined;
  }
  for (const store of stores) {
    try {
      const progress = read(window[store], targetKey);
      if (progress && (!latest || progress.savedAt > latest.savedAt)) latest = progress;
    } catch {
      // Try the other store if access is blocked.
    }
  }
  return latest;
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
      // Some mobile hosts answer status checks without advertising tools.
      // Give them a brief chance to reconcile a replay before falling back.
      const timeout = app.getHostCapabilities()?.serverTools ? 2000 : 1000;
      const result = await app.callServerTool(
        { name: 'get_review_status', arguments: { sessionId, activityId } },
        { timeout },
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
