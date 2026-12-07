import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll } from 'vitest';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../..');
export const cli = join(root, 'packages/engine/src/cli/index.ts');
const cliArgs =
  process.env.ACADEMY_TEST_BUILT_CLI === '1'
    ? [join(root, 'packages/engine/dist/cli/index.js')]
    : ['--import', 'tsx', cli];

export function temporaryDirectory() {
  return mkdtempSync(join(tmpdir(), 'academy-cli-'));
}

export function run(args: string[], cwd = root, env: NodeJS.ProcessEnv = process.env) {
  return spawnSync(process.execPath, [...cliArgs, ...args], {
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
  return spawnSync(process.execPath, [...cliArgs, ...args], {
    cwd: root,
    env: { ...process.env, ...environment, INIT_CWD: initCwd },
    encoding: 'utf8',
  });
}

export function runFromPack(args: string[], pack: string) {
  const environment: NodeJS.ProcessEnv = { ...process.env };
  delete environment.INIT_CWD;
  delete environment.CONTENT_DIR;
  return spawnSync(process.execPath, [...cliArgs, ...args], {
    cwd: pack,
    env: environment,
    encoding: 'utf8',
  });
}

export function usePackFixture(title: string) {
  let parent: string | undefined;
  afterAll(() => {
    if (parent) rmSync(parent, { recursive: true, force: true });
  });

  return (destination: string) => {
    if (!parent) {
      parent = temporaryDirectory();
      const result = run(['init', join(parent, 'pack'), '--title', title]);
      if (result.status !== 0) {
        throw new Error(result.stderr || 'Could not initialize the CLI pack fixture.');
      }
    }
    cpSync(join(parent, 'pack'), destination, { recursive: true });
  };
}
