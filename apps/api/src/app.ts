import type { ContentIndex } from '@open-academy/engine';
import { sql } from 'drizzle-orm';
import type { Context } from 'hono';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import { env, normalizeOpenaiAppsChallenge } from './config.js';
import { type CatalogDeck, defaultDecks } from './content/decks.js';
import type { Database } from './db/client.js';
import { drizzleLearnerStore } from './db/learner-store.js';
import { registerAdminEvents } from './features/admin/events.js';
import { registerAdminStats } from './features/admin/stats.js';
import type { GoogleSignIn } from './features/auth/google.js';
import {
  createAuth,
  isSecureRequest,
  publishedEnrollmentPage,
  requestIp,
} from './features/auth/routes.js';
import { createDemoLearnerResolver } from './features/demo/learner.js';
import { learnerCourseExtensions } from './features/drafts/course-extensions.js';
import { draftLibrary } from './features/drafts/library.js';
import {
  learnerReleaseContent,
  resolvePublishedSelection,
} from './features/drafts/release-content.js';
import { registerReleaseRoutes } from './features/drafts/routes.js';
import { registerDraftTools } from './features/drafts/tools.js';
import { createMcpNoise } from './features/mcp-noise.js';
import { activityOption } from './features/mcp-web-option.js';
import type { PaperFetcher } from './features/papers/fetcher.js';
import { createPaperPdfLoader } from './features/papers/pdf-loader.js';
import { readPaperPage } from './features/papers/service.js';
import { createStudyIdentity, studyPath } from './features/public-lessons/authorization.js';
import { createPublicLessonsMcp } from './features/public-lessons/mcp.js';
import {
  apiRequestBodyLimit,
  mcpRequestTooLargeResponse,
} from './features/public-lessons/mcp-body-limit.js';
import {
  canonicalMcpPath,
  mcpCorsHeaders,
  mcpRequest,
  withMcpCors,
} from './features/public-lessons/mcp-http.js';
import { trackMcpRequest } from './features/public-lessons/mcp-telemetry.js';
import {
  authorizePath,
  connectorOrigin,
  createRegistrationLogger,
  metadataPath,
  rateLimit,
  registerConnectorConsent,
  registerConnectorDiscovery,
  registrationPath,
} from './features/public-lessons/oauth-routes.js';
import { learnerReviewItems } from './features/public-lessons/review-items.js';
import { learnerTopicInterests } from './features/public-lessons/topic-interests.js';
import { hasStudyHistory } from './features/public-lessons/unstarted-study.js';
import { guestSummary, reviewService, summarize } from './features/review-summary.js';
import type { TutorProvider } from './features/tutor/provider.js';
import type { ApiEnv } from './http/context.js';
import { createApiEngine } from './http/engine.js';
import { isValidTimeZone } from './http/request-context.js';
import { createApiRoutes } from './http/routes.js';
import { securityHeaders } from './http/security-headers.js';

const HealthResponseSchema = z.object({
  ok: z.literal(true),
  db: z.literal(true),
});

/**
 * openaiAppsChallenge semantics:
 * - omitted or undefined: use the ambient OPENAI_APPS_CHALLENGE env (config.ts).
 * - null: disable /.well-known/openai-apps-challenge regardless of the env.
 * - string: override the env; normalized (trimmed) and served if valid, otherwise a JSON 404.
 */
export function createApp(deps: {
  db: Database;
  content?: ContentIndex;
  decks?: CatalogDeck[];
  tutorProvider?: TutorProvider | null;
  paperFetcher?: PaperFetcher;
  auth?: GoogleSignIn | null;
  authClock?: () => Date;
  demo?: { ttlHours: number } | null;
  /** undefined = ambient env, null = disabled, string = override (see createApp docs). */
  openaiAppsChallenge?: string | null;
}) {
  const app = new Hono<ApiEnv>();
  const decks = () => deps.decks ?? defaultDecks();
  if (process.env.NODE_ENV === 'production') app.use('*', securityHeaders);
  const demo = deps.demo ?? null;
  const loadPaperPdf = createPaperPdfLoader(deps.db, deps.paperFetcher);
  let contentPromise: Promise<ContentIndex> | undefined;
  const content = () => {
    contentPromise ??= deps.content
      ? Promise.resolve(deps.content)
      : import('./content/load.js')
          .then(({ loadContent }) => loadContent())
          .catch((error) => {
            contentPromise = undefined;
            throw error;
          });
    return contentPromise;
  };
  const clock = deps.authClock ?? (() => new Date());
  const resolve = createDemoLearnerResolver(deps.db, demo?.ttlHours ?? 0);
  async function demoLearner(context: Context<ApiEnv>, allowCreate: boolean) {
    if (!demo) return;
    const requested = context.req.header('X-Time-Zone');
    const guest = await resolve({
      cookie: getCookie(context, 'academy_demo'),
      allowCreate,
      ip: requestIp(context),
      timeZone: isValidTimeZone(requested) ? requested : 'Europe/London',
      now: clock(),
    });
    if (guest?.created)
      setCookie(context, 'academy_demo', guest.user.id, {
        httpOnly: true,
        sameSite: 'Lax',
        path: '/',
        secure: isSecureRequest(context),
        maxAge: demo.ttlHours * 3600,
      });
    return guest;
  }
  const noise = createMcpNoise();
  const mcpPath = '/api/mcp';
  const connector = { db: deps.db, origin: env.ACADEMY_MCP_ORIGIN, now: clock, ip: requestIp };
  const logRegistrationRejection = createRegistrationLogger(clock);
  const publicLimit = rateLimit(180, 60_000);
  const studyIdentity = createStudyIdentity(deps.db);
  const studyLimit = rateLimit(180, 60_000);
  app.use('/api/*', async (context, next) => {
    await next();
    if (!context.res.headers.has('Cache-Control')) {
      context.header('Cache-Control', 'private, no-store');
    }
  });
  app.use(
    '/api/*',
    bodyLimit({
      maxSize: apiRequestBodyLimit,
      onError: (context) => {
        const path = canonicalMcpPath(context.req.path);
        if (path === mcpPath || path === studyPath) {
          return mcpRequestTooLargeResponse(path === studyPath);
        }
        return context.json({ error: 'Request body exceeds the 1 MB limit.' }, 413);
      },
    }),
  );
  app.use('/api/*', async (context, next) => {
    const path = canonicalMcpPath(context.req.path);
    const isMcp = path === mcpPath || path === studyPath;
    if (isMcp) {
      if (!demo) return await context.notFound();
      if (context.req.method === 'OPTIONS') {
        return new Response(null, {
          status: 204,
          headers: { ...mcpCorsHeaders, 'Access-Control-Max-Age': '86400' },
        });
      }
      const request = mcpRequest(context.req.raw, path);
      const response = withMcpCors(
        await trackMcpRequest(
          deps.db,
          request,
          path === mcpPath ? 'public' : 'study',
          async (request, requestKind) => {
            if (path === mcpPath) {
              if (!publicLimit(requestIp(context), +clock())) {
                return {
                  response: context.json({ error: 'Too many requests.' }, 429, {
                    'Retry-After': '60',
                  }),
                };
              }
              return {
                response: await createPublicLessonsMcp(content, {
                  origin: connectorOrigin(context, connector.origin),
                  db: deps.db,
                  endpoint: 'public',
                  initial:
                    request.method === 'POST' &&
                    getCookie(context, 'academy_demo') &&
                    !originRejection(context) &&
                    (await requestKind()) === 'initialize'
                      ? await guestSummary(
                          deps.db,
                          getCookie(context, 'academy_demo'),
                          clock(),
                          demo.ttlHours,
                        )
                      : undefined,
                  guestReviews: async (allowCreate) => {
                    if (originRejection(context)) return;
                    if (!allowCreate && !getCookie(context, 'academy_demo')) return;
                    const guest = await demoLearner(context, allowCreate);
                    if (!guest) return;
                    return {
                      created: guest.created,
                      service: reviewService(deps.db, guest.user.id, clock, guest.user.timezone),
                      reviews: learnerReviewItems(
                        deps.db,
                        guest.user.id,
                        clock,
                        guest.user.timezone,
                        decks,
                        false,
                        true,
                        deps.decks ? decks : undefined,
                      ),
                    };
                  },
                  decks: deps.decks ? decks : undefined,
                  rateLimitKey: requestIp(context),
                }).fetch(request),
              };
            }
            const origin = connectorOrigin(context, connector.origin);
            if (!origin) {
              return {
                response: context.json(
                  { error: 'Set ACADEMY_MCP_ORIGIN to enable study connections.' },
                  503,
                ),
              };
            }
            if (request.method !== 'POST' && context.req.header('Authorization')) {
              return { response: new Response(null, { status: 405, headers: { Allow: 'POST' } }) };
            }
            const identity = await studyIdentity(
              context.req.header('Authorization'),
              origin + studyPath,
              clock(),
              await requestKind(),
            );
            if (!identity) {
              return {
                response: context.json({ error: 'Connect your learner to study.' }, 401, {
                  'WWW-Authenticate': `Bearer resource_metadata="${origin}${metadataPath}", scope="study"${context.req.header('Authorization') ? ', error="invalid_token"' : ''}`,
                }),
              };
            }
            if (!studyLimit(identity.grant, +clock())) {
              return {
                response: context.json({ error: 'Too many study requests.' }, 429, {
                  'Retry-After': '60',
                }),
                actor: identity,
              };
            }
            const studyBase = async () =>
              learnerReleaseContent(deps.db, identity.publishedCourseIds, await content());
            let loaded: Promise<ContentIndex> | undefined;
            const studyContent = () =>
              (loaded ??= studyBase().then((base) =>
                learnerCourseExtensions(deps.db, identity.id, base),
              ));
            const studyEngine = createApiEngine({
              channel: 'mcp',
              db: deps.db,
              content: studyContent,
              tutorEnabled: false,
            });
            const learner = () =>
              studyEngine.learner({
                id: identity.id,
                timeZone: identity.timeZone,
                now: clock,
                random: Math.random,
              });
            const reviews = reviewService(
              deps.db,
              identity.id,
              clock,
              identity.timeZone,
              studyContent,
            );
            const drafts = {
              reviews,
              enabled: identity.enabled,
              learner,
              db: deps.db,
              userId: identity.id,
              author: identity.author,
              now: clock,
              timeZone: identity.timeZone,
            };
            const study = createPublicLessonsMcp(content, {
              origin,
              signedIn: identity.author,
              decks: deps.decks ? decks : undefined,
              db: deps.db,
              endpoint: 'study',
              initial: identity.snapshot
                ? summarize(identity.snapshot, clock(), identity.timeZone)
                : undefined,
              rateLimitKey: identity.id,
              userId: identity.id,
              grantId: identity.grant,
              clientName: identity.clientName,
              study: {
                reviews,
                hasHistory: () => hasStudyHistory(deps.db, identity.id),
                resolveCourse: async (id) =>
                  (await content()).coursesById.has(id)
                    ? { courseId: id }
                    : resolvePublishedSelection(
                        deps.db,
                        identity.id,
                        identity.publishedCourseIds,
                        id,
                      ),
                activityOption: (id) => activityOption(drafts, origin, id),
                readPaperPage: async (paperId, page) =>
                  readPaperPage(
                    deps.db,
                    loadPaperPdf,
                    (await studyContent()).papersById.get(paperId),
                    page,
                  ),
                learner,
                timeZone: identity.timeZone,
                interests: identity.author
                  ? learnerTopicInterests(deps.db, identity.id)
                  : undefined,
                reviewItems: learnerReviewItems(
                  deps.db,
                  identity.id,
                  clock,
                  identity.timeZone,
                  decks,
                  identity.author,
                  false,
                  deps.decks ? decks : undefined,
                ),
                activeQuiz: async () =>
                  (
                    await drizzleLearnerStore(deps.db).listTimedQuizRuns(identity.id, {
                      active: true,
                    })
                  )[0]?.id,
                duePrivateLessons: () =>
                  draftLibrary({ ...drafts, origin }).dueLessons(identity.timeZone),
                studyContent,
                readPrivateLesson: (id) => draftLibrary(drafts).readLesson(id),
                listDrafts: (seriesId) => draftLibrary({ ...drafts, origin }).list(seriesId),
                openPrivateLessons: () => draftLibrary({ ...drafts, origin }).openLessons(),
              },
              extend: (server) => registerDraftTools(server, drafts, origin, studyBase),
            });
            return { response: await study.fetch(request), actor: identity };
          },
          { noise },
        ),
      );
      return context.newResponse(response.body, response);
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(context.req.method)) {
      const rejected = originRejection(context);
      if (rejected) return rejected;
      if (
        context.req.raw.body &&
        ![authorizePath, '/api/mcp/oauth/token', '/api/mcp/oauth/revoke'].includes(path)
      ) {
        try {
          const body = await context.req.text();
          if (body.length > 0) await context.req.json();
        } catch {
          if (demo && context.req.method === 'POST' && path === registrationPath) {
            logRegistrationRejection('invalid_json');
          }
          return context.json({ error: 'Invalid JSON request body.' }, 400);
        }
      }
    }
    await next();
  });
  registerAdminStats(app, deps.db, noise);
  registerAdminEvents(app, deps.db, noise);
  registerReleaseRoutes(app, deps.db);
  if (demo) registerConnectorDiscovery(app, { ...connector, logRegistrationRejection });
  app.get('/.well-known/openai-apps-challenge', (context) => {
    const token =
      deps.openaiAppsChallenge === undefined
        ? env.OPENAI_APPS_CHALLENGE
        : deps.openaiAppsChallenge === null
          ? undefined
          : normalizeOpenaiAppsChallenge(deps.openaiAppsChallenge);
    if (!token) return context.json({ error: 'Not found' }, 404);
    return context.text(token, 200, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
  });
  // Public proof of openacademy.dev ownership for the Official MCP Registry (HTTP domain auth).
  // The matching Ed25519 private key is never stored in the repository.
  app.get('/.well-known/mcp-registry-auth', (context) =>
    context.text('v=MCPv1; k=ed25519; p=Sk8d0KgyqcqEYJM7o61RLiA8pTMu1aUCVk0hItubxiU=', 200, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    }),
  );
  app.all('/.well-known', (context) => context.json({ error: 'Not found' }, 404));
  app.all('/.well-known/', (context) => context.json({ error: 'Not found' }, 404));
  app.all('/.well-known/*', (context) => context.json({ error: 'Not found' }, 404));
  const auth = createAuth({ db: deps.db, auth: deps.auth, now: deps.authClock, demo });
  app.use('/api/*', auth.middleware);
  if (demo) {
    app.use('/api/*', async (context, next) => {
      const path = context.req.path;
      const startDemo = path === '/api/auth/demo' && context.req.method === 'POST';
      if (
        context.get('signedIn') ||
        path === '/api/health' ||
        (path.startsWith('/api/auth/') && path !== '/api/auth/me' && !startDemo)
      )
        return next();
      // Connector authorization and enrolling from a shared course are explicit guest entry points.
      const allowCreate =
        startDemo ||
        Boolean(context.get('connectorConsent')) ||
        (context.req.method === 'POST' && Boolean(publishedEnrollmentPage(path)));
      const result = await demoLearner(context, allowCreate);
      if (!result) {
        if (allowCreate)
          return context.json({ error: 'Too many new demo learners, try again later' }, 429);
        if (path === '/api/auth/me') return next();
        return context.json({ error: 'unauthenticated' }, 401);
      }
      context.set('user', result.user);
      await next();
    });
  }

  // Expose server work separately from network latency in production browser timings.
  app.use('/api/*', async (context, next) => {
    const started = performance.now();
    await next();
    context.header('Server-Timing', `api;dur=${(performance.now() - started).toFixed(1)}`);
  });

  let healthyUntil = 0;
  let checking: Promise<void> | undefined;
  async function checkDatabase() {
    await deps.db.execute(sql`select 1`);
    healthyUntil = Date.now() + 60_000;
  }
  app.get('/api/health', async (context) => {
    if (Date.now() >= healthyUntil) {
      checking ??= checkDatabase().finally(() => {
        checking = undefined;
      });
      await checking;
    }
    return context.json(HealthResponseSchema.parse({ ok: true, db: true }));
  });

  app.route('/api/auth', auth.routes);
  if (demo) registerConnectorConsent(app, { ...connector, googleSignIn: Boolean(deps.auth) });
  app.route(
    '/api',
    createApiRoutes({
      ...deps,
      content,
      loadPaperPdf,
      publicLessonsMcp: demo ? mcpPath : undefined,
    }),
  );

  return app;
}

function originRejection(context: Context<ApiEnv>) {
  const origin = context.req.header('Origin');
  const site = context.req.header('Sec-Fetch-Site');
  const requestUrl = new URL(context.req.url);
  requestUrl.host = context.req.header('Host') ?? requestUrl.host;
  if (isSecureRequest(context)) requestUrl.protocol = 'https:';
  if (
    site === 'cross-site' ||
    site === 'same-site' ||
    (site !== 'same-origin' && origin !== undefined && origin !== requestUrl.origin)
  ) {
    return context.json({ error: 'Cross-origin writes are not allowed.' }, 403);
  }
}
