import { starterPrompts } from '@academy/shared/starter-prompts';
import { and, eq, gt, inArray, lt, notExists, or } from 'drizzle-orm';
import type { Context, Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { html } from 'hono/html';
import { z } from 'zod';
import type { Database } from '../../db/client.js';
import { requestBudget } from '../../db/request-budget.js';
import { mcpClients, mcpCodes, mcpGrants } from '../../db/schema.js';
import type { ApiEnv } from '../../http/context.js';
import {
  authorizationRequest,
  callback,
  callbackSource,
  digest,
  exchange,
  issueCode,
  loopback,
  refreshSeconds,
  secret,
  studyPath,
  studyScope,
  tokenRequest,
} from './authorization.js';

const base = '/api/mcp/oauth';
export const registrationPath = `${base}/register`;
export const authorizePath = `${base}/authorize`;
export const metadataPath = '/.well-known/oauth-protected-resource/api/mcp/study';
type Dependencies = { db: Database; origin?: string; now: () => Date; ip: (c: Context) => string };

export function createRegistrationLogger(now: () => Date) {
  const warningLimit = rateLimit(10, 60_000);
  return (reason: 'invalid_json' | z.ZodIssue['code']) => {
    const invalidJson = reason === 'invalid_json';
    if (invalidJson && !warningLimit(registrationPath, +now())) return;
    console.warn('mcp oauth registration rejected', { reason, invalidJson });
  };
}

export function connectorOrigin(c: Context, configured?: string) {
  if (configured) return configured;
  const url = new URL(c.req.url);
  url.host = c.req.header('Host') ?? url.host;
  if (loopback(url.hostname)) return url.origin;
}

// Limits are per warm server instance. A deployment-wide quota belongs at the ingress.
export function rateLimit(max: number, interval: number) {
  const counts = new Map<string, { count: number; until: number }>();
  let nextSweep = 0;
  return (key: string, now: number) => {
    if (now >= nextSweep) {
      for (const [k, v] of counts) if (v.until <= now) counts.delete(k);
      nextSweep = now + interval;
    }
    const last = counts.get(key);
    if (last && last.until > now) return ++last.count <= max;
    counts.set(key, { count: 1, until: now + interval });
    return true;
  };
}

export function registerConnectorDiscovery(
  app: Hono<ApiEnv>,
  deps: Dependencies & { logRegistrationRejection: ReturnType<typeof createRegistrationLogger> },
) {
  // Reject malformed consent probes before session lookup or guest creation.
  app.on(['GET', 'POST'], authorizePath, async (c, next) => {
    c.header('Referrer-Policy', 'no-referrer');
    c.header('X-Frame-Options', 'DENY');
    const origin = connectorOrigin(c, deps.origin);
    const parsed = authorizationRequest.safeParse(c.req.query());
    if (
      !origin ||
      !parsed.success ||
      (parsed.data.resource !== undefined && parsed.data.resource !== origin + studyPath)
    )
      return c.text('Invalid authorization request. Reconnect from your AI app.', 400);
    const request = { ...parsed.data, resource: origin + studyPath };
    c.set('connectorConsent', { origin, request });
    return next();
  });
  const registrationLimit = rateLimit(30, 3600_000);
  const tokenLimit = rateLimit(120, 60_000);
  const resourceMetadata = (c: Context) => {
    const origin = connectorOrigin(c, deps.origin);
    if (!origin) return c.json({ error: 'Connector origin is not configured.' }, 503);
    c.header('Access-Control-Allow-Origin', '*');
    return c.json({
      resource: origin + studyPath,
      authorization_servers: [origin],
      scopes_supported: [studyScope],
      bearer_methods_supported: ['header'],
      resource_name: 'Open Academy study',
    });
  };
  const authorizationServerMetadata = (c: Context) => {
    const origin = connectorOrigin(c, deps.origin);
    if (!origin) return c.json({ error: 'Connector origin is not configured.' }, 503);
    c.header('Access-Control-Allow-Origin', '*');
    return c.json({
      issuer: origin,
      authorization_response_iss_parameter_supported: true,
      authorization_endpoint: origin + authorizePath,
      token_endpoint: `${origin + base}/token`,
      registration_endpoint: origin + registrationPath,
      revocation_endpoint: `${origin + base}/revoke`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      token_endpoint_auth_methods_supported: ['none'],
      scopes_supported: [studyScope],
      code_challenge_methods_supported: ['S256'],
    });
  };
  app.get(metadataPath, resourceMetadata);
  app.get(`${metadataPath}/`, resourceMetadata);
  app.get('/.well-known/oauth-protected-resource', resourceMetadata);
  app.get('/.well-known/oauth-protected-resource/', resourceMetadata);
  app.get(`${base}/resource`, resourceMetadata);
  app.get('/.well-known/oauth-authorization-server', authorizationServerMetadata);
  app.get('/.well-known/oauth-authorization-server/', authorizationServerMetadata);
  for (const path of [
    metadataPath,
    `${metadataPath}/`,
    '/.well-known/oauth-protected-resource',
    '/.well-known/oauth-protected-resource/',
    '/.well-known/oauth-authorization-server',
    '/.well-known/oauth-authorization-server/',
  ]) {
    app.options(path, (c) => {
      c.header('Access-Control-Allow-Origin', '*');
      c.header('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
      c.header('Access-Control-Max-Age', '86400');
      return c.body(null, 204);
    });
  }
  let nextRegistrationCleanup = 0;
  app.post(registrationPath, async (c) => {
    if (!registrationLimit(deps.ip(c), +deps.now()))
      return c.json({ error: 'temporarily_unavailable' }, 429, { 'Retry-After': '3600' });
    const body = await c.req.json<unknown>().catch(() => undefined);
    const registration = z
      .object({
        client_name: z.string().trim().min(1).max(120).default('MCP client'),
        redirect_uris: z.array(callback).min(1).max(8),
        token_endpoint_auth_method: z.literal('none').default('none'),
        grant_types: z.array(z.enum(['authorization_code', 'refresh_token'])).optional(),
        response_types: z.array(z.literal('code')).optional(),
        scope: z.literal(studyScope).optional(),
      })
      .safeParse(body);
    if (!registration.success) {
      deps.logRegistrationRejection(
        body === undefined
          ? 'invalid_json'
          : (registration.error.issues[0]?.code ?? 'invalid_type'),
      );
      return c.json({ error: 'invalid_client_metadata' }, 400);
    }
    if (!(await requestBudget(deps.db, 'mcp-registration', 400, 3_600_000)))
      return c.json({ error: 'temporarily_unavailable' }, 429, { 'Retry-After': '3600' });
    const now = +deps.now();
    if (now >= nextRegistrationCleanup) {
      nextRegistrationCleanup = now + 86_400_000;
      await deps.db.transaction(async (tx) => {
        const unused = and(
          notExists(tx.select().from(mcpGrants).where(eq(mcpGrants.clientId, mcpClients.id))),
          notExists(tx.select().from(mcpCodes).where(eq(mcpCodes.clientId, mcpClients.id))),
        );
        const stale = await tx
          .select({ id: mcpClients.id })
          .from(mcpClients)
          .where(and(lt(mcpClients.registeredAt, new Date(now - refreshSeconds * 1000)), unused))
          .limit(500)
          .for('update', { skipLocked: true });
        // Recheck after locking so a just-issued code cannot be deleted through the foreign key.
        if (stale.length)
          await tx.delete(mcpClients).where(
            and(
              inArray(
                mcpClients.id,
                stale.map(({ id }) => id),
              ),
              unused,
            ),
          );
      });
    }
    const data = registration.data;
    const [client] = await deps.db
      .insert(mcpClients)
      .values({ name: data.client_name, redirectUris: data.redirect_uris })
      .returning({ id: mcpClients.id });
    return c.json({ ...data, client_id: client.id }, 201);
  });
  app.post(`${base}/token`, async (c) => {
    const origin = connectorOrigin(c, deps.origin);
    if (!origin) return c.json({ error: 'temporarily_unavailable' }, 503);
    if (!tokenLimit(deps.ip(c), +deps.now()))
      return c.json({ error: 'temporarily_unavailable' }, 429, { 'Retry-After': '60' });
    const request = tokenRequest.safeParse(await c.req.parseBody().catch(() => ({})));
    if (!request.success) return c.json({ error: 'invalid_request' }, 400);
    const tokens = await exchange(deps.db, request.data, origin + studyPath, deps.now());
    return tokens ? c.json(tokens) : c.json({ error: 'invalid_grant' }, 400);
  });
  app.post(`${base}/revoke`, async (c) => {
    const body = z
      .object({ client_id: z.uuid(), token: z.string().min(1).max(256) })
      .safeParse(await c.req.parseBody().catch(() => ({})));
    if (!body.success) return c.json({ error: 'invalid_request' }, 400);
    const hash = digest(body.data.token);
    await deps.db
      .delete(mcpGrants)
      .where(
        and(
          eq(mcpGrants.clientId, body.data.client_id),
          or(eq(mcpGrants.refreshHash, hash), eq(mcpGrants.accessHash, hash)),
        ),
      );
    return c.body(null, 200);
  });
}

// This route runs after the normal learner resolver. The authorization decision belongs to the browser.
export function registerConnectorConsent(
  app: Hono<ApiEnv>,
  deps: Dependencies & { googleSignIn: boolean },
) {
  app.on(['GET', 'POST'], authorizePath, async (c) => {
    const { origin, request } = c.get('connectorConsent');
    const [client] = await deps.db
      .select()
      .from(mcpClients)
      .where(eq(mcpClients.id, request.client_id));
    if (!client?.redirectUris.includes(request.redirect_uri))
      return c.text('Unregistered callback address.', 400);
    const callbackOrigin = callbackSource(request.redirect_uri);
    const signedIn = Boolean(c.get('signedIn'));
    const showGoogle = !signedIn && deps.googleSignIn;
    const google = 'https://accounts.google.com/gsi/';
    // Browsers also apply form-action to the redirect after the learner submits consent.
    c.header(
      'Content-Security-Policy',
      [
        "default-src 'none'",
        `script-src 'self'${showGoogle ? ` ${google}client` : ''}`,
        `style-src 'self'${showGoogle ? ` ${google}style` : ''}`,
        "img-src 'self'",
        `connect-src 'self'${showGoogle ? ` ${google}` : ''}`,
        ...(showGoogle ? [`frame-src ${google}`] : []),
        `form-action 'self' ${callbackOrigin}`,
        "frame-ancestors 'none'",
        "base-uri 'none'",
      ].join('; '),
    );
    const fingerprint = digest(JSON.stringify(request));
    const cookie = `academy_mcp_${fingerprint.slice(0, 12)}`;
    const options = {
      httpOnly: true,
      secure: origin.startsWith('https:'),
      sameSite: 'Lax' as const,
      path: authorizePath,
      maxAge: 600,
    };
    const json = c.req.header('Accept') === 'application/json';
    const consentIdentity = c.get('user').id + (signedIn ? ':account' : ':guest');
    if (c.req.method === 'GET') {
      const referrer = URL.parse(c.req.header('Referer') ?? '');
      const fromLesson =
        referrer?.origin === origin
          ? referrer.pathname.match(/^\/lessons\/([a-z0-9-]+)$/)?.[1]
          : undefined;
      const topic = c.req.query('topic') ?? fromLesson ?? getCookie(c, 'academy_starter_topic');
      const prompts =
        topic && /^[\p{L}\p{N}][\p{L}\p{N} +#.-]{0,99}$/u.test(topic)
          ? [`Teach me ${topic.replaceAll('-', ' ')} with Open Academy`, ...starterPrompts.slice(1)]
          : starterPrompts;
      // Reopening the same request must not invalidate a previously rendered consent form.
      const browserSecret = getCookie(c, cookie) || secret();
      const csrf = digest(browserSecret + fingerprint + consentIdentity);
      setCookie(c, cookie, browserSecret, options);
      return c.html(html`<!doctype html>
        <html lang="en">
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <title>Connect to Open Academy</title>
            <link rel="stylesheet" href="/connector/consent.css">
            <script src="/connector/consent.js" defer></script>
          </head>
          <body><main>
            <section aria-labelledby="consent-title">
              <header><img src="/favicon.svg" alt="" width="32" height="32">Open Academy</header>
              <div class="consent">
                <div id="connector-approval">
                  <h1 id="consent-title">Connect your<br>study progress?</h1>
                  <p><strong>${client.name}</strong> can run lessons and quizzes, save your study progress, and edit your course drafts.</p>
                  ${
                    signedIn
                      ? html`<p class="identity">Signed in as <strong>${c.get('user').displayName}</strong>.</p>`
                      : showGoogle
                        ? html`<div id="connector-google">Loading Google…</div>
                          <p class="identity">Syncs progress across devices and lets you publish courses.</p>
                          <p class="or-divider">or</p>`
                        : ''
                  }
                  <form method="post" id="connector-decision">
                    <input type="hidden" name="csrf" value="${csrf}">
                    <button class="${showGoogle ? '' : 'primary'}" name="decision" value="allow">${signedIn ? 'Connect' : 'Connect as guest'}</button>
                    <button class="cancel" name="decision" value="deny">Cancel</button>
                  </form>
                  ${
                    signedIn
                      ? ''
                      : html`<p class="identity">Guests can study and save drafts on this browser.</p>`
                  }
                  <p class="identity" id="connector-status" role="status"></p>
                </div>
                <div id="connector-connected" class="connected-panel" hidden>
                  <h1 id="connected-title">You’re connected</h1>
                  <p>Switch back to <strong>${client.name}</strong> and paste one of these prompts in chat to start.</p>
                  ${prompts.map(
                    (prompt, index) => html`<div class="featured-prompt">
                    <span class="starter-prompt" id="${`connected-prompt-${index}`}">${prompt}</span>
                    <button type="button" class="${index === 0 ? 'primary ' : ''}copy-featured-prompt" data-copy-target="${`connected-prompt-${index}`}">Copy prompt</button>
                  </div>`,
                  )}
                  <p class="identity" id="connected-copy-status" role="status"></p>
                  <p class="return-action"><a class="primary" id="connected-return" href="#">Continue to ${client.name}</a></p>
                </div>
              </div>
              <footer><a href="/privacy.html" target="_blank" rel="noreferrer">Privacy</a></footer>
            </section>
            <div class="art" id="connector-art" aria-hidden="true"><img src="/connector/academy-door.svg" alt=""></div>
          </main></body>
        </html>`);
    }
    const body = await c.req.parseBody();
    const browserSecret = getCookie(c, cookie);
    if (
      typeof body.csrf !== 'string' ||
      !['allow', 'deny'].includes(String(body.decision)) ||
      !browserSecret ||
      body.csrf !== digest(browserSecret + fingerprint + consentIdentity)
    ) {
      if (json) return c.json({ expired: true }, 403);
      const retry = authorizePath + new URL(c.req.url).search;
      return c.html(
        html`<!doctype html>
        <html lang="en"><head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <title>Connection request expired · Open Academy</title>
          <link rel="stylesheet" href="/connector/consent.css">
        </head><body><main>
          <section>
            <header><img src="/favicon.svg" alt="" width="32" height="32">Open Academy</header>
            <div class="consent">
              <h1>Connection request expired</h1>
              <p>Try again here, or start a new connection in your AI app if it has stopped waiting.</p>
              <p class="identity"><a href="${retry}">Try again</a></p>
            </div>
          </section>
          <div class="art" aria-hidden="true"><img src="/connector/academy-door.svg" alt=""></div>
        </main></body></html>`,
        403,
      );
    }
    deleteCookie(c, cookie, { path: authorizePath });
    const redirect = new URL(request.redirect_uri);
    redirect.searchParams.set('iss', origin);
    if (request.state !== undefined) redirect.searchParams.set('state', request.state);
    if (body.decision === 'deny') redirect.searchParams.set('error', 'access_denied');
    else {
      const now = deps.now();
      await deps.db.delete(mcpCodes).where(lt(mcpCodes.expiresAt, now));
      const code = await issueCode(deps.db, c.get('user').id, request, now, signedIn);
      if (!code) return c.json({ expired: true }, 403);
      redirect.searchParams.set('code', code);
      if (!c.get('signedIn'))
        setCookie(c, 'academy_demo', c.get('user').id, {
          ...options,
          path: '/',
          maxAge: refreshSeconds,
        });
    }
    return json ? c.json({ redirect: redirect.href }) : c.redirect(redirect.href, 303);
  });
  app.get('/api/mcp/connections', async (c) =>
    c.json(
      await deps.db
        .select({ id: mcpGrants.id, name: mcpClients.name })
        .from(mcpGrants)
        .innerJoin(mcpClients, eq(mcpGrants.clientId, mcpClients.id))
        .where(and(eq(mcpGrants.userId, c.get('user').id), gt(mcpGrants.refreshUntil, deps.now()))),
    ),
  );
  app.delete('/api/mcp/connections/:id', async (c) => {
    const id = z.uuid().safeParse(c.req.param('id'));
    if (!id.success) return c.notFound();
    await deps.db
      .delete(mcpGrants)
      .where(and(eq(mcpGrants.userId, c.get('user').id), eq(mcpGrants.id, id.data)));
    return c.body(null, 204);
  });
}
