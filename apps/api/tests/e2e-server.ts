import { serve } from '@hono/node-server';
import { createApp } from '../src/app.js';
import { configuredAuth, env } from '../src/config.js';
import { createDb } from '../src/db/client.js';
import { prepareDatabase } from '../src/db/prepare.js';
import { loadContentFixture } from './content-test-utils.js';

if (process.env.NODE_ENV !== 'test' || process.env.ACADEMY_E2E !== '1') {
  throw new Error('The browser test server requires the Playwright test environment.');
}

const db = createDb(env.DATABASE_URL);
try {
  const [content] = await Promise.all([loadContentFixture(), prepareDatabase(db)]);
  const app = createApp({
    db,
    content,
    auth: configuredAuth(env.ACADEMY_DEMO, env.GOOGLE_CLIENT_ID, false),
    ...(env.ACADEMY_DEMO
      ? { demo: { ttlHours: env.ACADEMY_DEMO_TTL_HOURS }, tutorProvider: null }
      : {}),
  });
  serve({ fetch: app.fetch, hostname: '127.0.0.1', port: env.PORT });
} catch (error) {
  await db.$client.end();
  throw error;
}
