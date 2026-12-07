import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { serve } from '@hono/node-server';
import { answerFor } from '@open-academy/engine/simulator';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config.js';
import { loadContent } from '../../src/content/load.js';
import { createDb } from '../../src/db/client.js';
import { repositoryPath } from '../../src/paths.js';
import { createTestGoogle } from './google-fixture.js';

export async function startAccountTestServer(demo: boolean) {
  const google = await createTestGoogle();
  const db = createDb(env.TEST_DATABASE_URL);
  const contentDir = process.env.PLAYWRIGHT_CONTENT_DIR ?? 'tests/fixtures/content';
  const content = await loadContent(contentDir);
  const app = createApp({
    db,
    auth: google.auth,
    demo: demo ? { ttlHours: 24 } : null,
    tutorProvider: null,
    content,
    ...(contentDir === 'tests/fixtures/content' && {
      paperFetcher: {
        fetch: (paper) => readFile(repositoryPath('tests/fixtures/papers', `${paper.id}.pdf`)),
      },
    }),
  });
  const vite = `http://127.0.0.1:${process.env.PLAYWRIGHT_WEB_PORT ?? '5174'}`;
  const server = serve({
    hostname: '127.0.0.1',
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      if (url.pathname.startsWith('/api/')) return app.fetch(request);
      return fetch(new URL(url.pathname + url.search, vite), {
        headers: { 'accept-encoding': 'identity' },
      });
    },
  });
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('Missing account test port');
  return {
    db,
    subject: randomUUID(),
    token: google.token,
    answer: (exerciseId: string, seed: number | null) => answerFor(content, exerciseId, seed ?? 0),
    origin: `http://127.0.0.1:${address.port}`,
    async close() {
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
      await db.$client.end();
    },
  };
}
