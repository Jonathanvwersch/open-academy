import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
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
      return new SignJWT({ nonce, name: 'A learner' })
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
