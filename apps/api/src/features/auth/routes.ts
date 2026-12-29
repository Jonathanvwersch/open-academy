import { isIP } from 'node:net';
import { eq } from 'drizzle-orm';
import { type Context, Hono, type MiddlewareHandler } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import { env } from '../../config.js';
import type { Database } from '../../db/client.js';
import { requestBudget } from '../../db/request-budget.js';
import { authSessions } from '../../db/schema.js';
import type { ApiEnv } from '../../http/context.js';
import { isValidTimeZone } from '../../http/request-context.js';
import {
  challengeSeconds,
  digest,
  firstCompletedLesson,
  issueChallenge,
  sessionAccount,
  sessionSeconds,
  signInAccount,
} from './accounts.js';
import type { GoogleSignIn } from './google.js';

const sessionCookie = 'academy_session';

function sessionToken(context: Context) {
  const token = getCookie(context, sessionCookie);
  return token && /^[\w-]{43}$/.test(token) ? token : undefined;
}

const challengeCookie = (nonce: string) => `academy_google_${nonce}`;
const loginBody = z.object({
  credential: z.string().min(1).max(16_384),
  nonce: z.string().regex(/^[a-f0-9]{64}$/),
  intent: z.enum(['signin', 'save']).default('signin'),
  lessonId: z.uuid().optional(),
});

export function isSecureRequest(context: Context): boolean {
  const forwarded = context.req.header('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  return forwarded === 'https' || new URL(context.req.url).protocol === 'https:';
}

export function requestIp(context: Context): string {
  const peer = context.env?.incoming?.socket?.remoteAddress?.replace(/^::ffff:/i, '');
  const header =
    process.env.VERCEL === '1'
      ? 'x-vercel-forwarded-for'
      : peer && peer === env.ACADEMY_TRUSTED_PROXY
        ? 'x-forwarded-for'
        : undefined;
  const forwarded = header && context.req.header(header)?.trim();
  return forwarded && isIP(forwarded) ? forwarded : peer || 'unknown';
}

function cookieOptions(context: Context) {
  return { httpOnly: true, sameSite: 'Lax' as const, path: '/', secure: isSecureRequest(context) };
}

export function publishedEnrollmentPage(path: string) {
  return /^\/api\/course-releases\/[0-9a-f-]{36}\/\d+(?=\/enroll\/[^/]+$)/.exec(path)?.[0];
}

export function createAuth({
  db,
  auth,
  now = () => new Date(),
  demo,
}: {
  db: Database;
  auth?: GoogleSignIn | null;
  now?: () => Date;
  demo?: { ttlHours: number } | null;
}) {
  const middleware: MiddlewareHandler<ApiEnv> = async (context, next) => {
    const path = context.req.path;
    if (path === '/api/health') return next();
    const token = sessionToken(context);
    if (auth && token) {
      const account = await sessionAccount(db, token, now());
      if (account) {
        context.set('signedIn', true);
        context.set('user', account.user);
        if (account.renew)
          setCookie(context, sessionCookie, token, {
            ...cookieOptions(context),
            maxAge: sessionSeconds,
          });
      }
    }
    if (auth && !demo && !context.get('signedIn') && !path.startsWith('/api/auth/')) {
      const release = context.req.method === 'POST' ? publishedEnrollmentPage(path) : undefined;
      if (release) return context.redirect(`/login?redirect=${encodeURIComponent(release)}`, 303);
      return context.json({ error: 'unauthenticated' }, 401);
    }
    return next();
  };

  const challengesByIp = new Map<string, { until: number; count: number }>();
  const routes = new Hono<ApiEnv>();
  routes.get('/me', async (context) => {
    context.header('Cache-Control', 'private, no-store');
    const authenticated = Boolean(context.get('signedIn'));
    const learner = context.get('user');
    const guest = !authenticated && demo ? learner : undefined;
    return context.json({
      authenticated,
      ...(authenticated && learner
        ? { account: { displayName: learner.displayName, email: learner.email } }
        : {}),
      authRequired: demo ? !authenticated && !guest : Boolean(auth),
      demo: authenticated ? null : (demo ?? null),
      ...(auth ? { googleSignIn: true } : {}),
      ...(auth && guest
        ? { firstCompletedLessonId: await firstCompletedLesson(db, guest.id) }
        : {}),
    });
  });

  routes.post('/demo', (context) => (demo ? context.json({ ok: true }) : context.notFound()));

  routes.post('/google/challenge', async (context) => {
    if (!auth) return context.json({ error: 'Google sign-in is not configured.' }, 503);
    const time = now();
    const ip = requestIp(context);
    for (const [key, entry] of challengesByIp) if (entry.until <= +time) challengesByIp.delete(key);
    const attempts = challengesByIp.get(ip) ?? { until: +time + challengeSeconds * 1000, count: 0 };
    if (attempts.count >= 60)
      return context.json({ error: 'Too many sign-in attempts. Please try again later.' }, 429);
    attempts.count++;
    challengesByIp.set(ip, attempts);
    if (!(await requestBudget(db, 'google-challenge', 1000, 60_000)))
      return context.json({ error: 'Sign-in is busy. Please try again shortly.' }, 429, {
        'Retry-After': '60',
      });
    const { browserSecret, nonce } = await issueChallenge(db, time);
    setCookie(context, challengeCookie(nonce), browserSecret, {
      ...cookieOptions(context),
      path: '/api/auth/google',
      maxAge: challengeSeconds,
    });
    return context.json({ clientId: auth.clientId, nonce });
  });

  routes.post('/google', async (context) => {
    if (!auth) return context.json({ error: 'Google sign-in is not configured.' }, 503);
    const body = loginBody.safeParse(await context.req.json());
    if (!body.success) return context.json({ error: 'Invalid sign-in request.' }, 400);
    const { nonce } = body.data;
    const browserSecret = getCookie(context, challengeCookie(nonce));
    const expired = 'Your sign-in expired. Please try again.';
    if (!browserSecret || digest(browserSecret) !== nonce)
      return context.json({ error: expired }, 401);
    let identity: Awaited<ReturnType<GoogleSignIn['verify']>>;
    try {
      identity = await auth.verify(body.data.credential, nonce);
    } catch {
      return context.json(
        { error: 'Google sign-in could not be verified. Please try again.' },
        401,
      );
    }
    const zone = context.req.header('X-Time-Zone');
    const result = await signInAccount(db, {
      identity,
      nonce,
      intent: body.data.intent,
      lessonId: body.data.lessonId,
      now: now(),
      timeZone: isValidTimeZone(zone) ? zone : 'UTC',
      guestCookie: getCookie(context, 'academy_demo'),
      guestTtlHours: demo?.ttlHours,
    });
    if (result.status === 'existing')
      return context.json(
        {
          code: 'existing_account',
          error:
            'This Google account already has a learner profile. You can open that profile or keep this lesson in the guest demo.',
        },
        409,
      );
    if (result.status === 'guest_missing')
      return context.json({ error: 'This guest lesson is no longer available to save.' }, 410);
    if (result.status === 'expired') return context.json({ error: expired }, 401);
    deleteCookie(context, challengeCookie(nonce), {
      ...cookieOptions(context),
      path: '/api/auth/google',
    });
    if (result.claimedGuest) deleteCookie(context, 'academy_demo', cookieOptions(context));
    setCookie(context, sessionCookie, result.token, {
      ...cookieOptions(context),
      maxAge: sessionSeconds,
    });
    return context.json({ ok: true, switchedLearner: result.switched });
  });

  routes.post('/logout', async (context) => {
    const token = sessionToken(context);
    if (token) await db.delete(authSessions).where(eq(authSessions.tokenHash, digest(token)));
    deleteCookie(context, sessionCookie, cookieOptions(context));
    return context.json({ ok: true });
  });
  routes.post('/logout-all', async (context) => {
    if (!context.get('signedIn')) return context.json({ error: 'unauthenticated' }, 401);
    await db.delete(authSessions).where(eq(authSessions.userId, context.get('user').id));
    deleteCookie(context, sessionCookie, cookieOptions(context));
    return context.json({ ok: true });
  });
  routes.all('*', (context) => context.notFound());
  return { middleware, routes };
}
