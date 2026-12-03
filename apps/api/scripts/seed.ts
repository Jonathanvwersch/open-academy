import { env } from '../src/config.js';
import { createDb } from '../src/db/client.js';
import { seedDefaultLearner } from '../src/db/prepare.js';

const db = createDb(env.DATABASE_URL);
try {
  await seedDefaultLearner(db);
} finally {
  await db.$client.end();
}
