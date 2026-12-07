import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import {
  root,
  run,
  runFromPack,
  runWithInitCwd,
  runWorkspaceScript,
  temporaryDirectory,
} from './tests/helpers.js';

vi.setConfig({ testTimeout: 60_000 });

describe('academy CLI', () => {
  it('checks a pack from its root without a path argument', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'pack');
      expect(run(['init', pack, '--title', 'Pack']).status).toBe(0);
      const result = runFromPack(['check'], pack);
      expect(result.status, result.stderr).toBe(0);
      expect(result.stdout).toContain('1 topics, 0 lessons, 0 questions, 1 courses');
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  it('keeps added source files private in an existing pack without ignore rules', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'pack');
      expect(run(['init', pack, '--title', 'Applied Science']).status).toBe(0);
      rmSync(join(pack, 'sources/.gitignore'));
      expect(spawnSync('git', ['init', '--quiet', pack]).status).toBe(0);
      const source = join(parent, 'private-notes.txt');
      writeFileSync(source, 'Private lecture notes.');
      expect(run(['sources', 'add', source, '--pack', pack]).status).toBe(0);
      expect(
        spawnSync('git', ['check-ignore', 'sources/private-notes.txt'], { cwd: pack }).status,
      ).toBe(0);
      expect(spawnSync('git', ['check-ignore', 'sources/index.yaml'], { cwd: pack }).status).toBe(
        1,
      );
      expect(readFileSync(join(pack, 'sources/private-notes.txt'), 'utf8')).toBe(
        'Private lecture notes.',
      );
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  it('prints root and per-command help', () => {
    const noArguments = runWorkspaceScript([]);
    const rootHelp = run(['--help']);
    expect(noArguments.status).toBe(0);
    expect(rootHelp.status).toBe(0);
    expect(noArguments.stdout).toBe(rootHelp.stdout);
    const helpLines = rootHelp.stdout.trim().split('\n');
    expect(helpLines[0]).toBe('Usage:');
    expect(helpLines.slice(1)).toHaveLength(11);
    expect(helpLines.slice(1).every((line) => line.startsWith('  '))).toBe(true);
    expect(rootHelp.stdout).toContain('--pack');
    expect(rootHelp.stdout).toContain('--requires');
    expect(rootHelp.stdout).toContain('--course <id> --unit <n>');
    expect(rootHelp.stdout).toContain('sources add');
    expect(rootHelp.stdout).toContain('academy prereqs <topic-id>');
    expect(run(['new', 'topic', '--help']).stdout).toContain('academy new topic');
    expect(run(['prereqs', '--help']).stdout).toContain('academy prereqs <topic-id>');
    expect(run(['sources', 'add', '--help']).stdout).toContain('academy sources add');
    expect(run(['weights', 'verify', '--help']).stdout.trim()).toBe(
      'academy weights verify <uses.yaml> [--pack <dir>]',
    );
  });

  it('runs simulations with the memory driver', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'pack');
      const out = join(parent, 'simulation-output');
      cpSync(join(root, 'tests/fixtures/content'), pack, { recursive: true });
      const result = runWithInitCwd(
        [
          'simulate',
          pack,
          '--days',
          '1',
          '--profiles',
          'average,scenario-p14-fallback',
          '--courses',
          'fixture-course',
          '--out',
          out,
        ],
        parent,
      );
      expect(result.status).toBe(0);
      expect(existsSync(join(out, 'report.json'))).toBe(true);
      expect(existsSync(join(out, 'report.md'))).toBe(true);
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  it('prints simulate help without starting a run', () => {
    const parent = temporaryDirectory();
    const out = join(parent, 'simulation-output');
    const help =
      'academy simulate [dir] [--pack <dir>] [--days <n>] [--profiles <list|all>] [--out <dir>] [--courses <list>]';
    try {
      const shortHelp = run([
        'simulate',
        '-h',
        '--days',
        '1',
        '--profiles',
        'average',
        '--out',
        out,
      ]);
      const longHelp = run(['simulate', '--help']);
      expect(shortHelp.status).toBe(0);
      expect(longHelp.status).toBe(0);
      expect(shortHelp.stdout.trim()).toBe(help);
      expect(longHelp.stdout.trim()).toBe(help);
      expect(existsSync(out)).toBe(false);
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });
});
