import { z } from 'zod';
import { options, payload } from './exercise-card.js';
import { classify, type Review } from './review-data.js';
import { app } from './shell.js';

type Question = Extract<Review, { stage: 'question' }>;
const checkpoint = z.object({
  activityId: z.string(),
  title: z.string().nullish(),
  complete: z.boolean(),
  answered: z.string(),
});

type Snapshot =
  | { turn: Question }
  | { title?: Question['title']; complete: boolean; answered?: string };

// Keep writing to the original message target across local Next question clicks.
let key: string;

export function remember(turn: Review, next?: Review, completed = false) {
  if (turn.stage !== 'question' || !key) return;
  try {
    sessionStorage.setItem(
      key,
      JSON.stringify({
        activityId: next?.activityId ?? turn.activityId,
        title: turn.title,
        complete: completed && !next,
        answered: JSON.stringify(turn.target),
      }),
    );
  } catch {
    // Opaque sandbox origins and storage quotas can prevent writes.
  }
}

function saved(turn: Question) {
  key = `academy.review.${JSON.stringify(turn.target)}`;
  try {
    return checkpoint.safeParse(JSON.parse(sessionStorage.getItem(key) ?? 'null')).data;
  } catch {
    return undefined;
  }
}

export async function checkReview(turn: Question): Promise<Snapshot> {
  const progress = saved(turn);
  const fallback = progress ?? { complete: false, title: turn.title };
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
