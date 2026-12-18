import type { EngineResult } from '@open-academy/engine';
import type { StudyAccess } from './study-activity.js';

export async function withDuePrivateLessons(
  view: string,
  result: EngineResult,
  load: StudyAccess['duePrivateLessons'],
): Promise<EngineResult> {
  if ((view !== 'plan' && view !== 'reviews') || !load || result.status >= 400) return result;
  const privateLessons = await load();
  if (!result.body || typeof result.body !== 'object') return result;
  const body = result.body as { dueNow?: number; dueReviews?: number };
  if (view === 'reviews') {
    return {
      ...result,
      body: { ...body, dueNow: (body.dueNow ?? 0) + privateLessons.length, privateLessons },
    };
  }
  return {
    ...result,
    body: {
      ...body,
      dueReviews: (body.dueReviews ?? 0) + privateLessons.length,
      privateLessons,
    },
  };
}
