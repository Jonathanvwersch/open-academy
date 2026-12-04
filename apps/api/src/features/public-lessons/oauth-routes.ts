import { and, eq, gt, lt, or } from 'drizzle-orm';
import type { Context, Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { html } from 'hono/html';
import { z } from 'zod';
import type { Database } from '../../db/client.js';
import { mcpClients, mcpCodes, mcpGrants } from '../../db/schema.js';
import type { ApiEnv } from '../../http/context.js';
import {
  authorizationRequest,
  callback,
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
export const authorizePath = `${base}/authorize`;
export const metadataPath = '/.well-known/oauth-protected-resource/api/mcp/study';
type Dependencies = { db: Database; origin?: string; now: () => Date; ip: (c: Context) => string };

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

export function registerConnectorDiscovery(app: Hono<ApiEnv>, deps: Dependencies) {
  const registrationLimit = rateLimit(30, 3600_000);
  const tokenLimit = rateLimit(120, 60_000);
  const resourceMetadata = (c: Context) => {
    const origin = connectorOrigin(c, deps.origin);
    if (!origin) return c.json({ error: 'Connector origin is not configured.' }, 503);
    return c.json({
      resource: origin + studyPath,
      authorization_servers: [origin],
      scopes_supported: [studyScope],
      bearer_methods_supported: ['header'],
      resource_name: 'Open Academy study',
    });
  };
  app.get(metadataPath, resourceMetadata);
  app.get(`${base}/resource`, resourceMetadata);
  app.get('/.well-known/oauth-authorization-server', (c) => {
    const origin = connectorOrigin(c, deps.origin);
    if (!origin) return c.json({ error: 'Connector origin is not configured.' }, 503);
    return c.json({
      issuer: origin,
      authorization_response_iss_parameter_supported: true,
      authorization_endpoint: origin + authorizePath,
      token_endpoint: `${origin + base}/token`,
      registration_endpoint: `${origin + base}/register`,
      revocation_endpoint: `${origin + base}/revoke`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      token_endpoint_auth_methods_supported: ['none'],
      scopes_supported: [studyScope],
      code_challenge_methods_supported: ['S256'],
    });
  });
  app.post(`${base}/register`, async (c) => {
    if (!registrationLimit(deps.ip(c), +deps.now()))
      return c.json({ error: 'temporarily_unavailable' }, 429, { 'Retry-After': '3600' });
    const registration = z
      .object({
        client_name: z.string().trim().min(1).max(120).default('MCP client'),
        redirect_uris: z.array(callback).min(1).max(8),
        token_endpoint_auth_method: z.literal('none').default('none'),
        grant_types: z.array(z.enum(['authorization_code', 'refresh_token'])).optional(),
        response_types: z.array(z.literal('code')).optional(),
        scope: z.literal(studyScope).optional(),
      })
      .safeParse(await c.req.json().catch(() => null));
    if (!registration.success) return c.json({ error: 'invalid_client_metadata' }, 400);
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
export function registerConnectorConsent(app: Hono<ApiEnv>, deps: Dependencies) {
  app.on(['GET', 'POST'], authorizePath, async (c) => {
    c.header('Referrer-Policy', 'no-referrer');
    const origin = connectorOrigin(c, deps.origin);
    const parsed = authorizationRequest.safeParse(c.req.query());
    if (!origin || !parsed.success || parsed.data.resource !== origin + studyPath)
      return c.text('Invalid authorization request. Reconnect from your AI app.', 400);
    const request = parsed.data;
    const [client] = await deps.db
      .select()
      .from(mcpClients)
      .where(eq(mcpClients.id, request.client_id));
    if (!client?.redirectUris.includes(request.redirect_uri))
      return c.text('Unregistered callback address.', 400);
    const callbackOrigin = new URL(request.redirect_uri).origin;
    // Browsers also apply form-action to the redirect after the learner submits consent.
    c.header(
      'Content-Security-Policy',
      `default-src 'none'; style-src 'unsafe-inline'; form-action 'self' ${callbackOrigin}; frame-ancestors 'none'; base-uri 'none'`,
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
    if (c.req.method === 'GET') {
      const csrf = secret();
      setCookie(c, cookie, digest(csrf + fingerprint + c.get('user').id), options);
      return c.html(html`<!doctype html>
        <html lang="en">
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <title>Connect to Open Academy</title>
            <style>
              body { background: #f6f4ef; color: #263629; font: 1.05rem/1.55 system-ui; margin: 0 }
              main { max-width: 34rem; margin: 12vh auto; padding: 1.5rem }
              h1 { font: 2.5rem/1.1 Georgia, serif }
              a { color: inherit }
              small { overflow-wrap: anywhere }
              button { padding: .8rem 1.3rem; border-radius: .4rem; border: 1px solid #465541; background: transparent; color: inherit; font: inherit; cursor: pointer }
              button[value="allow"] { color: white; background: #384a38 }
            </style>
          </head>
          <body><main>
            <p>Open Academy</p>
            <h1>Connect your study progress?</h1>
            <p><strong>${client.name}</strong> can read your study plan and notes, submit answers, and start quizzes. Work you do in the app counts toward your courses.</p>
            <p><small>After you choose, you’ll return to <strong>${callbackOrigin}</strong>.</small></p>
            <p><a href="/connector/privacy.html" target="_blank" rel="noreferrer">Privacy</a> · <a href="/connector/terms.html" target="_blank" rel="noreferrer">Connector terms</a></p>
            <form method="post">
              <input type="hidden" name="csrf" value="${csrf}">
              <button name="decision" value="allow">Connect</button>
              <button name="decision" value="deny">Cancel</button>
            </form>
          </main></body>
        </html>`);
    }
    const body = await c.req.parseBody();
    if (
      typeof body.csrf !== 'string' ||
      !['allow', 'deny'].includes(String(body.decision)) ||
      getCookie(c, cookie) !== digest(body.csrf + fingerprint + c.get('user').id)
    )
      return c.text('Connection request expired. Reconnect from your AI app.', 403);
    deleteCookie(c, cookie, { path: authorizePath });
    const redirect = new URL(request.redirect_uri);
    redirect.searchParams.set('iss', origin);
    if (request.state !== undefined) redirect.searchParams.set('state', request.state);
    if (body.decision === 'deny') redirect.searchParams.set('error', 'access_denied');
    else {
      const now = deps.now();
      await deps.db.delete(mcpCodes).where(lt(mcpCodes.expiresAt, now));
      redirect.searchParams.set('code', await issueCode(deps.db, c.get('user').id, request, now));
      if (!c.get('signedIn'))
        setCookie(c, 'academy_demo', c.get('user').id, {
          ...options,
          path: '/',
          maxAge: refreshSeconds,
        });
    }
    return c.redirect(redirect.href, 303);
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
