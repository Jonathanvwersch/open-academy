import { createRemoteJWKSet, jwtVerify } from 'jose';

const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

export function googleSignIn(clientId: string, keys: Parameters<typeof jwtVerify>[1] = googleKeys) {
  return {
    clientId,
    async verify(credential: string, nonce: string) {
      const { payload } = await jwtVerify(credential, keys, {
        algorithms: ['RS256'],
        issuer: ['https://accounts.google.com', 'accounts.google.com'],
        audience: clientId,
        requiredClaims: ['sub', 'iat', 'exp', 'nonce'],
      });
      if (!payload.sub || payload.nonce !== nonce || (payload.azp && payload.azp !== clientId)) {
        throw new Error('Google sign-in could not be verified');
      }
      return {
        subject: payload.sub,
        name: typeof payload.name === 'string' ? payload.name : 'Learner',
        email:
          payload.email_verified === true && typeof payload.email === 'string'
            ? payload.email
            : undefined,
      };
    },
  };
}

export type GoogleSignIn = ReturnType<typeof googleSignIn>;
