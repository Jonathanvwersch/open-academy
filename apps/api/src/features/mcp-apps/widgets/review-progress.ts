import { z } from 'zod';
import { payload } from './exercise-card.js';
import { review } from './review-data.js';
import { app } from './shell.js';

export type Question = z.infer<typeof review>;
type Target = Question['target'];
const prefix = 'academy.review.';
const maxEntries = 32;
const lifetime = 24 * 60 * 60 * 1000;
const checkpoint = z.object({
  savedAt: z.number().default(() => Date.now()),
  activityId: z.string(),
  title: z.string().nullish(),
  answered: z.string(),
});

type Progress = z.infer<typeof checkpoint>;
const stores = ['sessionStorage', 'localStorage'] as const;

// Only sibling frames in this tab receive the event. Never leave an open
// marker behind that could retire an unanswered card on a later remount.
export const opened = 'academy.open-review';
const counter = 'academy.review-open-order';
let order = 0;

export function announce(target: Target) {
  try {
    // Same-tab frames share this sequence even when event delivery is delayed.
    const previous = Number(sessionStorage.getItem(counter));
    order = Number.isSafeInteger(previous) && previous > 0 ? previous + 1 : 1;
    sessionStorage.setItem(counter, String(order));
    sessionStorage.setItem(opened, JSON.stringify({ key: storageKey(target), order }));
    sessionStorage.removeItem(opened);
  } catch {
    // Opaque frames can still check the original target with the host.
  }
}

export function newerCopy(event: StorageEvent, key: string) {
  if (event.key !== opened || !event.newValue || !order) return false;
  try {
    const other = JSON.parse(event.newValue);
    return (
      event.storageArea === sessionStorage &&
      other?.key === key &&
      Number.isSafeInteger(other.order) &&
      other.order > order
    );
  } catch {
    return false;
  }
}

export function storageKey(target: Target) {
  return prefix + JSON.stringify(target);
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

function write(store: Storage, key: string, receipt: Progress) {
  const older: { name: string; savedAt: number }[] = [];
  for (const name of Object.keys(store)) {
    if (!name.startsWith(prefix) || name === key) continue;
    const progress = read(store, name);
    if (progress) older.push({ name, savedAt: progress.savedAt });
  }
  older.sort((a, b) => b.savedAt - a.savedAt);
  for (const entry of older.splice(maxEntries - 1)) store.removeItem(entry.name);
  store.setItem(key, JSON.stringify(receipt));
}

export function remember(target: Target) {
  const key = storageKey(target);
  const receipt = {
    savedAt: Date.now(),
    activityId: target.activityId,
    answered: JSON.stringify(target),
  };
  for (const store of stores) {
    try {
      write(window[store], key, receipt);
    } catch {
      // Sandboxed cards retain their own receipt in the mounted view.
    }
  }
}

export function saved(target: Target) {
  for (const store of stores) {
    try {
      if (read(window[store], storageKey(target))) return true;
    } catch {
      // Try the other store if access is blocked.
    }
  }
  return false;
}

export function sameQuestion(turn: Question, other: Question) {
  return (
    turn.sessionId === other.sessionId &&
    turn.activityId === other.activityId &&
    turn.question.id === other.question.id
  );
}

export function advanced(turn: Question, other: Question) {
  if (turn.sessionId !== other.sessionId) return false;
  if (sameQuestion(turn, other)) return other.target.expectedAttempt > turn.target.expectedAttempt;
  // An older status response can race the grade that opened this card.
  if (turn.activityId === other.activityId && turn.questionNumber && other.questionNumber)
    return other.questionNumber >= turn.questionNumber;
  return true;
}

export async function checkReview(turn: Question) {
  const { sessionId, activityId } = turn;
  try {
    // Some mobile hosts answer status checks without advertising tools.
    const timeout = app.getHostCapabilities()?.serverTools ? 2000 : 1000;
    const result = await app.callServerTool(
      { name: 'get_review_status', arguments: { sessionId, activityId } },
      { timeout },
    );
    const live = !result.isError && payload(result)?.reviewStatus;
    if (live === 'complete') return 'complete';
    const other = review.safeParse(live).data;
    if (other && advanced(turn, other)) return 'continued';
  } catch {
    // A failed check says nothing about whether the original question was answered.
  }
  return 'unknown';
}
