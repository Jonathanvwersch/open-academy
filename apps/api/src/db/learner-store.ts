import type { CourseStore } from '@open-academy/engine/store';
import { eq } from 'drizzle-orm';
import { type DrizzleConnection, drizzleCoreStore } from './learner-core-store.js';
import { drizzleCourseStore } from './learner-course-store.js';
import { drizzleFlowStore } from './learner-flow-store.js';
import { drizzleLessonStore } from './learner-lesson-store.js';
import { drizzlePlacementReviewStore } from './learner-placement-review-store.js';
import { drizzleSessionStore } from './learner-session-store.js';
import { users } from './schema.js';
import { drizzleTutoringMemoryStore } from './tutoring-memory-store.js';

export function drizzleLearnerStore(
  db: DrizzleConnection,
  {
    activeReviewCardsOnly = false,
    schedulerTimezone,
    channel,
  }: {
    activeReviewCardsOnly?: boolean;
    schedulerTimezone?: string;
    channel?: 'mcp' | 'web';
  } = {},
): CourseStore & { connection: DrizzleConnection } {
  const core = drizzleCoreStore(db);

  return {
    connection: db,
    async transaction(fn) {
      return db.transaction((tx) =>
        fn(
          drizzleLearnerStore(tx, {
            activeReviewCardsOnly,
            schedulerTimezone,
            channel,
          }) as typeof this,
        ),
      );
    },
    async lockLearner(learnerId, strength) {
      await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, learnerId))
        .for(strength === 'no_key_update' ? 'no key update' : 'update');
    },
    ...core,
    ...drizzleTutoringMemoryStore(db),
    ...drizzleSessionStore(db, core, { schedulerTimezone, channel }),
    ...drizzleLessonStore(db),
    ...drizzlePlacementReviewStore(db, { activeReviewCardsOnly }),
    ...drizzleFlowStore(db),
    ...drizzleCourseStore(db),
  };
}
