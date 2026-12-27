import { z } from 'zod';
import { options, payload } from './exercise-card.js';
import { classify, type Review } from './review-data.js';
import { app } from './shell.js';

type Question = Extract<Review, { stage: 'question' }>;
const checkpoint = z.object({
  activityId: z.string(),
  title: z.string().nullish(),
  answered: z.string(),
});

type Snapshot =
  | { turn: Question }
  | { title?: Question['title']; complete: boolean; answered?: string };

// Keep writing to the original message target across local Next question clicks.
let key: string;

export function remember(turn: Review, next?: Review) {
  if (turn.stage !== 'question' || !key) return;
  try {
    sessionStorage.setItem(
      key,
      JSON.stringify({
        activityId: next?.activityId ?? turn.activityId,
        title: turn.title,
        answered: JSON.stringify(turn.target),
      }),
    );
  } catch {
    // Opaque sandbox origins and storage quotas can prevent writes.
  }
}

function saved(turn: Question, continuing: boolean) {
  const targetKey = `academy.review.${JSON.stringify(turn.target)}`;
  if (!continuing) key = targetKey;
  try {
    return checkpoint.safeParse(JSON.parse(sessionStorage.getItem(targetKey) ?? 'null')).data;
  } catch {
    return undefined;
  }
}

export async function checkReview(turn: Question, continuing: boolean): Promise<Snapshot> {
  const progress = saved(turn, continuing);
  const fallback = {
    complete: false,
    title: progress?.title ?? turn.title,
    answered: progress?.answered,
  };
  const { sessionId } = turn;
  const activityId = progress?.activityId ?? turn.activityId;
  if (app.getHostCapabilities()?.serverTools) {
    try {
      const result = await app.callServerTool(
        { name: 'get_review_status', arguments: { sessionId, activityId } },
        options,
      );
      const live = !result.isError && payload(result)?.reviewStatus;
      if (live === 'complete') return { complete: true, title: progress?.title ?? turn.title };
      if (!live || live === 'unavailable') return fallback;
      const activity = classify(live);
      if (
        activity.type === 'review' &&
        activity.turn.stage === 'question' &&
        activity.turn.sessionId === sessionId &&
        (!progress ||
          (JSON.stringify(activity.turn.target) !== progress.answered &&
            JSON.stringify(activity.turn.target) !== JSON.stringify(turn.target)))
      )
        return { turn: activity.turn };
    } catch {
      // Never make an unverified replay submittable or send a chat message on mount.
    }
  }
  return fallback;
}
