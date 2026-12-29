import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import type { createApp } from '../../src/app.js';
import { googleSignIn } from '../../src/features/auth/google.js';

export async function createTestGoogle() {
  const clientId = 'academy-test.apps.googleusercontent.com';
  const keys = await generateKeyPair('RS256');
  const jwks = createLocalJWKSet({
    keys: [{ ...(await exportJWK(keys.publicKey)), kid: 'test-key', alg: 'RS256' }],
  });
  return {
    auth: googleSignIn(clientId, jwks),
    token(nonce: string, subject = 'google-a', audience = clientId, expires = '5m') {
      return new SignJWT({
        nonce,
        name: 'A learner',
        email: 'learner@example.test',
        email_verified: true,
      })
        .setProtectedHeader({ alg: 'RS256', kid: 'test-key' })
        .setSubject(subject)
        .setIssuer('https://accounts.google.com')
        .setAudience(audience)
        .setIssuedAt()
        .setExpirationTime(expires)
        .sign(keys.privateKey);
    },
  };
}

export async function signInWithTestGoogle(
  app: ReturnType<typeof createApp>,
  google: Awaited<ReturnType<typeof createTestGoogle>>,
  subject: string,
  guestCookie = '',
) {
  const challenge = await app.request('/api/auth/google/challenge', { method: 'POST' });
  const { nonce } = await challenge.json();
  const result = await app.request('/api/auth/google', {
    method: 'POST',
    headers: {
      cookie: [challenge.headers.getSetCookie()[0].split(';')[0], guestCookie]
        .filter(Boolean)
        .join('; '),
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      nonce,
      credential: await google.token(nonce, subject),
      intent: 'signin',
    }),
  });
  const cookie = result.headers
    .getSetCookie()
    .find((value) => value.startsWith('academy_session='))
    ?.split(';')[0];
  if (!result.ok || !cookie) throw new Error('Missing signed-in browser session');
  return cookie;
}
