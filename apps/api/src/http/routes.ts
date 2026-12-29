import type { ContentIndex } from '@open-academy/engine';
import { EngineLearnerRepository, type EngineUser } from '@open-academy/engine/store';
import { and, asc, eq, getTableColumns, isNull, ne, sql } from 'drizzle-orm';
import type { Context } from 'hono';
import { Hono } from 'hono';
import { env } from '../config.js';
import type { Database } from '../db/client.js';
import { hasCourseExtensions, publishedCourseIds } from '../db/learner-content-state.js';
import { drizzleLearnerStore } from '../db/learner-store.js';
import { users, xpEvents } from '../db/schema.js';
import { registerCourseRoutes } from '../features/course/overview-routes.js';
import { registerLearnCourseRoutes } from '../features/course/routes.js';
import { learnerCourseExtensions } from '../features/drafts/course-extensions.js';
import { learnerReleaseContent } from '../features/drafts/release-content.js';
import { registerDraftRoutes } from '../features/drafts/routes.js';
import { registerExercisesRoutes } from '../features/exercises/routes.js';
import { registerLessonsRoutes, rememberLessonView } from '../features/lessons/review-routes.js';
import { registerLessonRunRoutes } from '../features/lessons/run-routes.js';
import type { PaperPdfLoader } from '../features/papers/pdf-loader.js';
import { registerPaperRoutes } from '../features/papers/routes.js';
import { registerPlacementRoutes } from '../features/placement/routes.js';
import { registerProgressRoutes } from '../features/progress/routes.js';
import { registerProjectsRoutes } from '../features/projects/routes.js';
import { registerQuizRoutes } from '../features/quizzes/routes.js';
import { registerReviewsRoutes } from '../features/reviews/routes.js';
import { registerSessionsRoutes } from '../features/sessions/routes.js';
import { registerSettingsRoutes } from '../features/settings/routes.js';
import { registerSkillRoutes } from '../features/skills/routes.js';
import {
  createTutorProvider,
  E2ETutorProvider,
  type TutorProvider,
} from '../features/tutor/provider.js';
import { registerTutorThreadRoutes } from '../features/tutor/routes.js';
import { TutorService } from '../features/tutor/service.js';
import type { ApiEnv, LearnerOptions } from './context.js';
import { createApiEngine, fsrsFuzzEnabled } from './engine.js';
import { isValidTimeZone, requestNow } from './request-context.js';
export function createApiRoutes(deps: {
  db: Database;
  content: () => Promise<ContentIndex>;
  publicLessonsMcp?: string;
  tutorProvider?: TutorProvider | null;
  loadPaperPdf: PaperPdfLoader;
  demo?: { ttlHours: number } | null;
}) {
  const api = new Hono<ApiEnv>();
  const requests = new WeakMap<Context<ApiEnv>, Promise<ContentIndex>>();
  const content = (context: Context<ApiEnv>) => {
    let current = requests.get(context);
    if (!current) {
      current = deps
        .content()
        .then((base) =>
          learnerReleaseContent(deps.db, context.get('user').publishedCourseIds, base),
        )
        .then((base) =>
          context.get('user').hasCourseExtensions
            ? learnerCourseExtensions(deps.db, context.get('userId'), base)
            : base,
        );
      requests.set(context, current);
    }
    return current;
  };
  const db = deps.db;
  const tutorProvider =
    deps.tutorProvider === undefined
      ? process.env.ACADEMY_E2E === '1'
        ? new E2ETutorProvider()
        : deps.demo
          ? null
          : createTutorProvider({ apiKey: env.OPENAI_API_KEY, model: env.OPENAI_MODEL })
      : deps.tutorProvider;
  api.use('*', async (context, next) => {
    const [user] =
      context.get('user') || deps.demo
        ? [context.get('user')]
        : await db
            .select({ ...getTableColumns(users), publishedCourseIds, hasCourseExtensions })
            .from(users)
            .where(
              and(
                isNull(users.googleSubject),
                sql`coalesce(${users.prefs}->>'demo', 'false') <> 'true'`,
              ),
            )
            .orderBy(asc(users.createdAt), asc(users.id))
            .limit(1);
    if (!user) {
      return context.json({ error: 'Seed the default learner before using the API.' }, 503);
    }
    const requestedTimeZone = context.req.header('X-Time-Zone');
    const timeZone = isValidTimeZone(requestedTimeZone) ? requestedTimeZone : user.timezone;
    if (timeZone !== user.timezone) {
      await db.transaction(async (tx) => {
        const changed = await tx
          .update(users)
          .set({ timezone: timeZone })
          .where(and(eq(users.id, user.id), ne(users.timezone, timeZone)))
          .returning({ id: users.id });
        if (!changed.length) return;
        const zone = new Intl.DateTimeFormat('en-US', { timeZone }).resolvedOptions().timeZone;
        const localTime = /^[+-]/.test(zone)
          ? sql`timezone(${zone}::interval, ${xpEvents.earnedAt})`
          : sql`timezone(${zone}::text, ${xpEvents.earnedAt})`;
        const localDate = sql`to_char(${localTime}, 'YYYY-MM-DD')`;
        await tx
          .update(xpEvents)
          .set({ localDate })
          .where(and(eq(xpEvents.userId, user.id), ne(xpEvents.localDate, localDate)));
      });
    }
    context.set('userId', user.id);
    context.set('timeZone', timeZone);
    context.set('user', { ...user, timezone: timeZone });
    await next();
  });
  const withRepo = (context: Context<ApiEnv>) =>
    new EngineLearnerRepository(
      drizzleLearnerStore(db, { schedulerTimezone: context.get('user').timezone ?? 'UTC' }),
      context.get('userId'),
      context.get('user') as EngineUser,
      { load: () => content(context), now: () => requestNow(context) },
      fsrsFuzzEnabled(),
    );
  const tutor = (context: Context<ApiEnv>) =>
    tutorProvider &&
    new TutorService(
      db,
      tutorProvider,
      context.get('userId'),
      env.TUTOR_DAILY_CALL_CAP,
      context.get('timeZone'),
    );
  const learner = (
    context: Context<ApiEnv>,
    { grade, hasTutorReply, generateHint, tutorPaper, judgeExplanation }: LearnerOptions = {},
  ) =>
    createApiEngine({
      channel: 'web',
      db,
      content: () => content(context),
      tutorEnabled: tutorProvider !== null,
    }).learner({
      id: context.get('userId'),
      timeZone: context.get('timeZone'),
      now: () => requestNow(context),
      random: Math.random,
      settings: {
        activeCourseId: context.get('user').activeCourseId,
        studySetInitializedAt: context.get('user').studySetInitializedAt,
        startDate: context.get('user').startDate,
        timeZone: context.get('timeZone'),
        prefs: context.get('user').prefs as Record<string, unknown>,
      },
      ...(grade ? { grade } : {}),
      ...(hasTutorReply ? { hasTutorReply } : {}),
      ...(generateHint ? { generateHint } : {}),
      ...(tutorPaper ? { tutorPaper } : {}),
      ...(judgeExplanation ? { judgeExplanation } : {}),
    });
  const services = { db, content, withRepo, tutor, requestNow, learner, tutorProvider };
  api.use('*', rememberLessonView);
  registerLessonRunRoutes(api, {
    ...services,
  });
  registerDraftRoutes(api, services);
  registerLearnCourseRoutes(api, services);
  registerTutorThreadRoutes(api, { ...services, publicLessonsMcp: deps.publicLessonsMcp });
  registerPaperRoutes(api, {
    ...services,
    loadPdf: deps.loadPaperPdf,
  });
  registerSessionsRoutes(api, services);
  registerExercisesRoutes(api, services);
  registerLessonsRoutes(api, services);
  registerPlacementRoutes(api, services);
  registerCourseRoutes(api, services);
  registerSettingsRoutes(api, services);
  registerProjectsRoutes(api, services);
  registerProgressRoutes(api, services);
  registerReviewsRoutes(api, services);
  registerQuizRoutes(api, services);
  registerSkillRoutes(api, services);
  return api;
}
