import { defineConfig, devices } from '@playwright/test';
import { browserShard } from './scripts/ci/browser-shard.js';

const apiPort = process.env.PLAYWRIGHT_API_PORT ?? '3002';
const webPort = process.env.PLAYWRIGHT_WEB_PORT ?? '5174';

const testDir = './tests/e2e';
const fixtureShard = process.env.PLAYWRIGHT_FIXTURE_SHARD;

export default defineConfig({
  testDir,
  ...(fixtureShard ? { testMatch: browserShard(testDir, fixtureShard) } : {}),
  workers: 1,
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  use: {
    screenshot: 'only-on-failure',
    baseURL: `http://127.0.0.1:${webPort}`,
    viewport: { width: 1280, height: 900 },
  },
  globalSetup: './tests/e2e/global-setup.ts',
  webServer: {
    command: 'pnpm dev',
    url: `http://127.0.0.1:${webPort}`,
    reuseExistingServer: false,
    env: {
      ...process.env,
      CONTENT_DIR: process.env.PLAYWRIGHT_CONTENT_DIR ?? 'tests/fixtures/content',
      PAPER_FIXTURE_DIR: 'tests/fixtures/papers',
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ?? 'postgres://academy:academy@localhost:5433/academy_test',
      NODE_ENV: 'test',
      NOW_OVERRIDE: '2026-01-01T12:00:00.000Z',
      ACADEMY_E2E: '1',
      GOOGLE_CLIENT_ID: '',
      ACADEMY_PASSWORD: '',
      ACADEMY_DEMO: '0',
      VITE_E2E: '1',
      PORT: apiPort,
      VITE_PORT: webPort,
    },
    timeout: 120_000,
  },
});
