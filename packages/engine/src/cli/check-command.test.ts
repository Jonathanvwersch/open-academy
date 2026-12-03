import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { parse, stringify } from 'yaml';
import { check } from './check-command.js';

it('reports when wrong-answer feedback intercepts the correct answer in a multistep exercise', async () => {
  const pack = mkdtempSync(join(tmpdir(), 'academy-grading-'));
  try {
    cpSync('tests/fixtures/content', pack, { recursive: true });
    const file = join(pack, 'multisteps/fixture-gradient-path.yaml');
    const multistep = parse(readFileSync(file, 'utf8'));
    const exercise = multistep.parts[0].exercise;
    exercise.common_wrong = [
      { answer: exercise.answer, category: 'math_error', feedback: 'Try again.' },
    ];
    writeFileSync(file, stringify(multistep));
    const messages = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await check(pack)).toBe(1);
    expect(messages).toHaveBeenCalledWith(
      expect.stringContaining(`${exercise.id}: authored answer graded`),
    );
    expect(messages).toHaveBeenCalledWith(expect.stringContaining('math_error'));
  } finally {
    vi.restoreAllMocks();
    rmSync(pack, { recursive: true, force: true });
  }
});

it('checks the shipped curriculum by default when invoked from the repository root', () => {
  const env = { ...process.env };
  delete env.CONTENT_DIR;
  const result = spawnSync('pnpm', ['academy', 'check'], { env, encoding: 'utf8' });
  expect(result.status, result.stderr).toBe(0);
});
