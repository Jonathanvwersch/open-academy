import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const engine = fileURLToPath(new URL('../packages/engine', import.meta.url));
const consumer = mkdtempSync(join(tmpdir(), 'academy-engine-consumer-'));

try {
  execFileSync('pnpm', ['pack', '--pack-destination', consumer], { cwd: engine, stdio: 'inherit' });
  const tarball = readdirSync(consumer).find((name) => name.endsWith('.tgz'));
  if (!tarball) throw new Error('pnpm pack did not create an engine tarball');
  writeFileSync(
    join(consumer, 'package.json'),
    JSON.stringify({
      private: true,
      type: 'module',
      dependencies: { '@open-academy/engine': `file:./${tarball}` },
    }),
  );
  // pnpm sets INIT_CWD to the caller's workspace. An installed CLI runs from its consumer.
  const env = { ...process.env, INIT_CWD: consumer };
  const options = { cwd: consumer, env, stdio: 'inherit' };
  execFileSync('pnpm', ['install', '--no-frozen-lockfile'], options);
  const academy = join(consumer, 'node_modules/.bin/academy');
  execFileSync(academy, ['init', 'course', '--title', 'Chemistry'], options);
  execFileSync(academy, ['new', 'topic', 'atoms', '--title', 'Atoms', '--pack', 'course'], options);
  execFileSync(
    academy,
    [
      'new',
      'topic',
      'molecules',
      '--title',
      'Molecules',
      '--requires',
      'atoms',
      '--pack',
      'course',
    ],
    options,
  );
  execFileSync(academy, ['check', 'course'], options);
  assert.match(readFileSync(join(consumer, 'course/AGENTS.md'), 'utf8'), /prereqs: \[\{ id:/);
  const index = join(consumer, 'course/sources/index.yaml');
  const original = readFileSync(index);
  writeFileSync(index, 'version: 1\n');
  writeFileSync(join(consumer, 'notes.txt'), 'Course notes');
  assert.throws(() =>
    execFileSync(academy, ['sources', 'add', 'notes.txt', '--pack', 'course'], {
      ...options,
      stdio: 'pipe',
    }),
  );
  assert.equal(existsSync(join(consumer, 'course/sources/notes.txt')), false);
  writeFileSync(index, original);
  const sharedIndex = join(consumer, 'source-index.yaml');
  renameSync(index, sharedIndex);
  symlinkSync(sharedIndex, index);
  execFileSync(academy, ['sources', 'add', 'notes.txt', '--pack', 'course'], options);
  assert.match(readFileSync(sharedIndex, 'utf8'), /notes\.txt/);
  execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `
    import assert from 'node:assert/strict';
    import { createEngine, memoryStore } from '@open-academy/engine';
    import { loadContentFromDirectory } from '@open-academy/engine/node';
    const engine = createEngine({ content: () => loadContentFromDirectory('course'), store: memoryStore() });
    const learner = engine.learner({ id: 'smoke', timeZone: 'UTC', now: () => new Date('2026-01-01T12:00:00Z'), random: () => 0.5 });
    assert.ok(await learner.today());
  `,
    ],
    options,
  );
} finally {
  rmSync(consumer, { recursive: true, force: true });
}
