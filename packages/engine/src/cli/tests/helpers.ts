import { spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../..');
export const cli = join(root, 'packages/engine/src/cli/index.ts');

export function temporaryDirectory() {
  return mkdtempSync(join(tmpdir(), 'academy-cli-'));
}

export function run(args: string[], cwd = root, env: NodeJS.ProcessEnv = process.env) {
  return spawnSync(join(root, 'node_modules/.bin/tsx'), [cli, ...args], {
    cwd,
    env: { ...env, INIT_CWD: cwd },
    encoding: 'utf8',
  });
}

export function runWorkspaceScript(args: string[]) {
  return spawnSync('pnpm', ['academy', ...args], { cwd: root, encoding: 'utf8' });
}

export function runWithInitCwd(
  args: string[],
  initCwd: string,
  environment: NodeJS.ProcessEnv = {},
) {
  return spawnSync(join(root, 'node_modules/.bin/tsx'), [cli, ...args], {
    cwd: root,
    env: { ...process.env, ...environment, INIT_CWD: initCwd },
    encoding: 'utf8',
  });
}

export function runFromPack(args: string[], pack: string) {
  const environment: NodeJS.ProcessEnv = { ...process.env };
  delete environment.INIT_CWD;
  delete environment.CONTENT_DIR;
  return spawnSync(join(root, 'node_modules/.bin/tsx'), [cli, ...args], {
    cwd: pack,
    env: environment,
    encoding: 'utf8',
  });
}
