import { config } from 'dotenv';
import { googleSignIn } from './features/auth/google.js';
import { repositoryPath } from './paths.js';

config({ path: repositoryPath('.env'), quiet: true });

import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.string().url().default('postgres://academy:academy@localhost:5433/academy'),
  TEST_DATABASE_URL: z
    .string()
    .url()
    .default('postgres://academy:academy@localhost:5433/academy_test'),
  PORT: z.coerce.number().int().positive().default(3001),
  GOOGLE_CLIENT_ID: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z
      .string()
      .regex(/^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/)
      .optional(),
  ),
  ACADEMY_DEMO: z
    .string()
    .optional()
    .transform((value) => value === '1'),
  ACADEMY_DEMO_TTL_HOURS: z.coerce.number().int().positive().default(24),
  OPENAI_API_KEY: z.string().min(1).optional(),
  OPENAI_MODEL: z.string().default('gpt-6.1-sol'),
  TUTOR_DAILY_CALL_CAP: z.coerce.number().int().positive().default(200),
});

export const env = envSchema.parse(process.env);

export function configuredAuth(demo: boolean, clientId?: string, production = true) {
  if (clientId) return googleSignIn(clientId);
  if ((!demo && production) || process.env.ACADEMY_PASSWORD) {
    throw new Error(
      'Set GOOGLE_CLIENT_ID to enable Google sign-in. Remove the previous ACADEMY_PASSWORD setting.',
    );
  }
  return null;
}
