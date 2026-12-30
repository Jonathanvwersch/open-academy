import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '../../db/client.js';
import { publishedCourseIds } from '../../db/learner-content-state.js';
import { mcpClients, mcpCodes, mcpGrants, users } from '../../db/schema.js';
import { reviewSnapshot } from '../review-summary.js';
import type { McpRequestKind } from './mcp-telemetry.js';

export const studyPath = '/api/mcp/study';
export const studyScope = 'study';
export const refreshSeconds = 90 * 86400;
export const authorizationCodeMs = 300_000;
const accessSeconds = 3600;
export const digest = (value: string) => createHash('sha256').update(value).digest('base64url');
export const secret = () => randomBytes(32).toString('base64url');
export const loopback = (host: string) => ['localhost', '127.0.0.1', '[::1]'].includes(host);
const blockedProtocols = new Set(['javascript:', 'data:', 'vbscript:', 'file:', 'blob:', 'about:']);
const privateScheme = /^[a-z][a-z0-9+.-]*$/;

// Native apps register private-use schemes (RFC 8252), for example cursor://.
function allowedCallback(value: string) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.username || url.password || url.hash) return false;
  if (url.protocol === 'https:') return true;
  if (url.protocol === 'http:') return loopback(url.hostname);
  if (blockedProtocols.has(url.protocol)) return false;
  const scheme = url.protocol.endsWith(':') ? url.protocol.slice(0, -1) : url.protocol;
  if (!privateScheme.test(scheme)) return false;
  if (url.hostname.length > 0) return true;
  return url.pathname.length > 1 || (url.pathname.length > 0 && !url.pathname.startsWith('/'));
}

export const callback = z.url().max(2048).refine(allowedCallback);

export function callbackSource(redirectUri: string) {
  const url = new URL(redirectUri);
  return url.protocol === 'http:' || url.protocol === 'https:' ? url.origin : url.protocol;
}
export const authorizationRequest = z.object({
  response_type: z.literal('code'),
  client_id: z.uuid(),
  redirect_uri: callback,
  resource: z.url().optional(),
  scope: z.literal(studyScope).default(studyScope),
  code_challenge_method: z.literal('S256'),
  code_challenge: z.string().regex(/^[\w-]{43}$/),
  state: z.string().max(2048).optional(),
});
export type AuthorizationRequest = Omit<z.infer<typeof authorizationRequest>, 'resource'> & {
  resource: string;
};
export const tokenRequest = z.discriminatedUnion('grant_type', [
  z.object({
    grant_type: z.literal('authorization_code'),
    client_id: z.uuid(),
    code: z.string().max(256),
    code_verifier: z.string().regex(/^[a-zA-Z0-9._~-]{43,128}$/),
    redirect_uri: callback,
    resource: z.url().optional(),
  }),
  z.object({
    grant_type: z.literal('refresh_token'),
    client_id: z.uuid(),
    refresh_token: z.string().max(256),
    resource: z.url().optional(),
    scope: z.literal(studyScope).optional(),
  }),
]);

export async function issueCode(
  db: Database,
  userId: string,
  request: AuthorizationRequest,
  now: Date,
  signedIn: boolean,
) {
  const code = secret();
  return db.transaction(async (tx) => {
    const [client] = await tx
      .select({ id: mcpClients.id })
      .from(mcpClients)
      .where(eq(mcpClients.id, request.client_id))
      .for('key share');
    if (!client) return;
    const [learner] = await tx
      .select({ googleSubject: users.googleSubject })
      .from(users)
      .where(eq(users.id, userId))
      .for('update');
    if (!learner || Boolean(learner.googleSubject) !== signedIn) return;
    await tx.insert(mcpCodes).values({
      hash: digest(code),
      clientId: request.client_id,
      userId,
      redirectUri: request.redirect_uri,
      resource: request.resource,
      challenge: request.code_challenge,
      expiresAt: new Date(+now + authorizationCodeMs),
    });
    return code;
  });
}

export async function exchange(
  db: Database,
  input: z.infer<typeof tokenRequest>,
  resource: string,
  now: Date,
) {
  if (input.resource !== undefined && input.resource !== resource) return;
  const access = secret();
  const refresh = secret();
  const replacement = {
    accessHash: digest(access),
    refreshHash: digest(refresh),
    accessUntil: new Date(+now + accessSeconds * 1000),
    refreshUntil: new Date(+now + refreshSeconds * 1000),
  };
  const issued = await db.transaction(async (tx) => {
    if (input.grant_type === 'refresh_token') {
      const [updated] = await tx
        .update(mcpGrants)
        .set(replacement)
        .where(
          and(
            eq(mcpGrants.refreshHash, digest(input.refresh_token)),
            eq(mcpGrants.clientId, input.client_id),
            eq(mcpGrants.resource, resource),
            gt(mcpGrants.refreshUntil, now),
          ),
        )
        .returning({ id: mcpGrants.id });
      return updated;
    }
    const [pending] = await tx
      .select({ userId: mcpCodes.userId })
      .from(mcpCodes)
      .where(eq(mcpCodes.hash, digest(input.code)));
    if (!pending) return;
    // Serialize exchange with guest promotion before consuming the code.
    const [learner] = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, pending.userId))
      .for('update');
    if (!learner) return;
    const [code] = await tx
      .delete(mcpCodes)
      .where(
        and(
          eq(mcpCodes.hash, digest(input.code)),
          eq(mcpCodes.clientId, input.client_id),
          eq(mcpCodes.redirectUri, input.redirect_uri),
          eq(mcpCodes.resource, resource),
          eq(mcpCodes.challenge, digest(input.code_verifier)),
          gt(mcpCodes.expiresAt, now),
        ),
      )
      .returning();
    if (!code) return;
    const [grant] = await tx
      .insert(mcpGrants)
      .values({ ...replacement, resource, clientId: code.clientId, userId: code.userId })
      .returning({ id: mcpGrants.id });
    return grant;
  });
  if (issued)
    return {
      access_token: access,
      refresh_token: refresh,
      token_type: 'Bearer',
      expires_in: accessSeconds,
      scope: studyScope,
    };
}

export function createStudyIdentity(db: Database) {
  const cache = new Map<
    string,
    { until: number; identity: NonNullable<Awaited<ReturnType<typeof lookup>>> }
  >();
  return async function studyIdentity(
    authorization: string | undefined,
    resource: string,
    now: Date,
    kind: McpRequestKind,
  ) {
    const match = /^Bearer ([\w-]{43})$/i.exec(authorization ?? '');
    if (!match) return;
    const hash = digest(match[1]);
    const key = hash + resource;
    // Only static discovery and notifications can tolerate brief revocation lag.
    // Always revalidate tools, learner data and initialize against the database.
    const cached = cache.get(key);
    if (kind === 'protocol' && cached && cached.until > +now) return cached.identity;
    cache.delete(key);
    const identity = await lookup(db, hash, resource, now, kind);
    if (identity && kind === 'protocol') {
      if (cache.size >= 512) cache.delete(cache.keys().next().value ?? '');
      cache.set(key, { until: Math.min(+now + 30_000, +identity.accessUntil), identity });
    }
    return identity;
  };
}

async function lookup(
  db: Database,
  hash: string,
  resource: string,
  now: Date,
  kind: McpRequestKind,
) {
  const [identity] = await db
    .select({
      id: users.id,
      timeZone: users.timezone,
      grant: mcpGrants.id,
      author: sql<boolean>`${users.googleSubject} is not null`,
      clientName: mcpClients.name,
      accessUntil: mcpGrants.accessUntil,
      publishedCourseIds: kind === 'protocol' ? sql<string[]>`array[]::text[]` : publishedCourseIds,
      ...(kind === 'initialize' ? { snapshot: reviewSnapshot(now) } : {}),
      enabled: sql<boolean>`coalesce(${users.prefs}->>'reviewsEnabled','true') != 'false'`,
    })
    .from(mcpGrants)
    .innerJoin(users, eq(users.id, mcpGrants.userId))
    .innerJoin(mcpClients, eq(mcpClients.id, mcpGrants.clientId))
    .where(
      and(
        eq(mcpGrants.accessHash, hash),
        eq(mcpGrants.resource, resource),
        gt(mcpGrants.accessUntil, now),
      ),
    );
  return identity;
}
