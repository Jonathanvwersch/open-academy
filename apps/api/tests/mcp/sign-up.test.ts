import { randomUUID } from 'node:crypto';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { eq } from 'drizzle-orm';
import { afterAll, expect, test } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { users } from '../../src/db/schema.js';
import { repositoryPath } from '../../src/paths.js';
import { createTestGoogle } from '../auth/google-fixture.js';

const db = createDb(env.TEST_DATABASE_URL);
afterAll(async () => {
  await db.$client.end();
});

test('signing in through the MCP login link creates an account and signs in again', async () => {
  const subject = randomUUID();
  const google = await createTestGoogle();
  const app = createApp({
    db,
    auth: google.auth,
    content: await loadContent(repositoryPath('tests', 'fixtures', 'content')),
    demo: { ttlHours: 24 },
    tutorProvider: null,
  });
  const client = new Client({ name: 'academy-signup-link', version: '1.0.0' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL('http://localhost/api/mcp'), {
      fetch: async (input, init) => app.request(input, init),
    }),
  );
  try {
    const result = await client.callTool({ name: 'sign_up', arguments: {} });
    const { signUpUrl } = JSON.parse((result.content as { text: string }[])[0]?.text ?? '') as {
      signUpUrl: string;
    };
    const page = new URL(signUpUrl);
    expect(page.pathname).toBe('/login');
    expect(page.search).toBe('');
    // The login page posts a lesson save only when the URL sets intent=save.
    const intent = page.searchParams.get('intent') === 'save' ? 'save' : 'signin';

    async function signIn() {
      const challenge = await app.request('/api/auth/google/challenge', { method: 'POST' });
      expect(challenge.status).toBe(200);
      const { nonce } = (await challenge.json()) as { nonce: string };
      const challengeCookie = challenge.headers.getSetCookie()[0]?.split(';')[0] ?? '';
      return app.request('/api/auth/google', {
        method: 'POST',
        headers: { cookie: challengeCookie, 'content-type': 'application/json' },
        body: JSON.stringify({
          nonce,
          credential: await google.token(nonce, subject),
          intent,
        }),
      });
    }

    const created = await signIn();
    expect(created.status).toBe(200);
    expect(await created.json()).toEqual({ ok: true, switchedLearner: false });
    const session =
      created.headers
        .getSetCookie()
        .find((value) => value.startsWith('academy_session='))
        ?.split(';')[0] ?? '';
    const me = await app.request('/api/auth/me', { headers: { cookie: session } });
    expect(await me.json()).toMatchObject({
      authenticated: true,
      account: { displayName: 'A learner', email: 'learner@example.test' },
    });
    expect(await db.select().from(users).where(eq(users.googleSubject, subject))).toHaveLength(1);

    const returning = await signIn();
    expect(returning.status).toBe(200);
    expect(await db.select().from(users).where(eq(users.googleSubject, subject))).toHaveLength(1);
  } finally {
    await client.close();
    await db.delete(users).where(eq(users.googleSubject, subject));
  }
});
