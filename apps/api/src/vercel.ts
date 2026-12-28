import { readFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
import type { ContentIndex } from '@open-academy/engine';
import { createApp } from './app.js';
import { configuredAuth, env } from './config.js';
import type { CatalogDeck } from './content/decks.js';
import { createDb } from './db/client.js';

const auth = configuredAuth(env.ACADEMY_DEMO, env.GOOGLE_CLIENT_ID);

const db = createDb(env.DATABASE_URL);
const { content, decks } = deserialize(readFileSync(new URL('./content.bin', import.meta.url))) as {
  content: ContentIndex;
  decks: CatalogDeck[];
};
const app = createApp({
  db,
  content,
  decks,
  auth,
  ...(env.ACADEMY_DEMO
    ? { demo: { ttlHours: env.ACADEMY_DEMO_TTL_HOURS }, tutorProvider: null }
    : {}),
});

export default app;
