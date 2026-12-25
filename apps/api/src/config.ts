import { isIP } from 'node:net';
import { config } from 'dotenv';
import { googleSignIn } from './features/auth/google.js';
import { repositoryPath } from './paths.js';

config({ path: repositoryPath('.env'), quiet: true });

import { z } from 'zod';

export const openaiAppsChallengeSchema = z.preprocess(
  (value) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed === '' ? undefined : trimmed;
  },
  z
    .string()
    .max(512)
    .regex(/^[!-~]+$/, 'Use a single-line printable ASCII challenge token without spaces.')
    .optional(),
);

export function normalizeOpenaiAppsChallenge(value: string | undefined) {
  const parsed = openaiAppsChallengeSchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

export const openaiAppsChallengeWarning =
  'OPENAI_APPS_CHALLENGE is invalid (expected a single-line printable ASCII token without spaces, ' +
  'at most 512 characters); /.well-known/openai-apps-challenge is disabled.';

export function resolveOpenaiAppsChallengeEnv(
  value: unknown,
  warn: (message: string) => void = console.warn,
): string | undefined {
  const parsed = openaiAppsChallengeSchema.safeParse(value);
  if (parsed.success) return parsed.data;
  warn(openaiAppsChallengeWarning);
  return undefined;
}

export const envSchema = z.object({
  DATABASE_URL: z.string().url().default('postgres://academy:academy@localhost:5433/academy'),
  TEST_DATABASE_URL: z
    .string()
    .url()
    .default('postgres://academy:academy@localhost:5433/academy_test'),
  PORT: z.coerce.number().int().positive().default(3001),
  ACADEMY_MCP_FILTERED_DISCOVERY: z
    .enum(['0', '1'])
    .default('1')
    .transform((value) => value === '1'),
  ACADEMY_MCP_ORIGIN: z
    .url()
    .refine((value) => {
      const url = new URL(value);
      return (
        value === url.origin &&
        (url.protocol === 'https:' ||
          (url.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)))
      );
    }, 'Use a canonical HTTPS origin or a loopback origin for local development.')
    .optional(),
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
  ACADEMY_TRUSTED_PROXY: z
    .string()
    .refine((address) => isIP(address) !== 0)
    .optional(),
  ACADEMY_DEMO_TTL_HOURS: z.coerce.number().int().positive().default(24),
  OPENAI_API_KEY: z.string().min(1).optional(),
  OPENAI_APPS_CHALLENGE: z
    .string()
    .optional()
    .transform((value) => resolveOpenaiAppsChallengeEnv(value)),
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
