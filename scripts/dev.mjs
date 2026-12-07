import { spawn, spawnSync } from 'node:child_process';
import 'dotenv/config';
import { waitForDatabase } from './wait-for-db.mjs';

if (!process.env.GOOGLE_CLIENT_ID && !process.env.ACADEMY_DEMO) {
  console.warn('Warning: Google sign-in is unconfigured. Using the local development learner.');
}

function run(command, args) {
  const result = spawnSync(command, args, { stdio: 'inherit' });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

const prebuiltE2e = process.env.NODE_ENV === 'test' && process.env.PLAYWRIGHT_PREBUILT_WEB === '1';
if (!prebuiltE2e || process.env.PLAYWRIGHT_DATABASE_READY !== '1') {
  run('docker', ['compose', 'up', '-d']);
  await waitForDatabase();
}
if (!prebuiltE2e) {
  run('pnpm', ['run', 'db:migrate']);
  run('pnpm', ['run', 'db:seed']);
}

const commands = prebuiltE2e
  ? [
      ['--filter', '@academy/api', 'exec', 'tsx', 'tests/e2e-server.ts'],
      [
        '--filter',
        '@academy/web',
        'exec',
        'vite',
        'preview',
        '--outDir',
        '../../node_modules/.cache/academy-e2e',
        '--host',
        '127.0.0.1',
        '--port',
        process.env.VITE_PORT ?? '5174',
      ],
    ]
  : [
      ['run', 'dev:api'],
      ['run', 'dev:web'],
    ];
const children = commands.map((args) => spawn('pnpm', args, { stdio: 'inherit' }));
const exitedChildren = new Set();
let shuttingDown = false;

function shutdown(signal) {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  for (const child of children) {
    child.kill(signal);
  }
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => shutdown(signal));
}

for (const child of children) {
  child.on('exit', (code) => {
    exitedChildren.add(child);
    if (!shuttingDown) {
      process.exitCode = code || 1;
      shutdown('SIGTERM');
    }
    if (exitedChildren.size === children.length) {
      process.exit();
    }
  });
}
