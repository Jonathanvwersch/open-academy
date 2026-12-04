import { serve } from '@hono/node-server';
import { createApp } from './app.js';
import { configuredAuth, env } from './config.js';
import { createDb } from './db/client.js';

const db = createDb(env.DATABASE_URL);
const app = createApp({
  db,
  auth: configuredAuth(
    env.ACADEMY_DEMO,
    env.GOOGLE_CLIENT_ID,
    process.env.NODE_ENV === 'production',
  ),
  ...(env.ACADEMY_DEMO
    ? { demo: { ttlHours: env.ACADEMY_DEMO_TTL_HOURS }, tutorProvider: null }
    : {}),
});

serve({
  fetch: app.fetch,
  port: env.PORT,
});
