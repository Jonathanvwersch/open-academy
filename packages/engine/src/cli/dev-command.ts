import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fail, repoRoot, requirePack } from './command-context.js';

export function dev(directory: string) {
  if (!existsSync(join(repoRoot, 'apps/api')))
    fail('academy dev runs the Open Academy app and needs its source checkout');
  requirePack(directory);
  const child = spawn('pnpm', ['dev'], {
    cwd: repoRoot,
    env: { ...process.env, CONTENT_DIR: directory },
    stdio: 'inherit',
  });
  child.on('exit', (code) => {
    process.exitCode = code ?? 1;
  });
}
