import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { parse } from 'yaml';

import {
  cli,
  root,
  run,
  runWithInitCwd,
  temporaryDirectory,
  usePackFixture,
} from './tests/helpers.js';

vi.setConfig({ testTimeout: 60_000 });
const copyPack = usePackFixture('Applied Science');

describe('academy CLI', () => {
  it('adds and lists source files and marks missing indexed files', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'pack');
      const source = join(parent, 'machine-learning-notes.pdf');
      copyPack(pack);
      writeFileSync(source, 'fixture');
      expect(
        runWithInitCwd(
          [
            'sources',
            'add',
            'machine-learning-notes.pdf',
            '--title',
            'Machine learning notes',
            '--kind',
            'pdf',
            '--pack',
            'pack',
          ],
          parent,
        ).status,
      ).toBe(0);
      const sourceIndex = parse(readFileSync(join(pack, 'sources/index.yaml'), 'utf8')) as {
        sources: Array<{ added?: string }>;
      };
      expect(sourceIndex.sources[0]?.added).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(runWithInitCwd(['sources', 'list', '--pack', 'pack'], parent).stdout).toContain(
        'machine-learning-notes\tMachine learning notes',
      );
      writeFileSync(
        join(pack, 'sources/index.yaml'),
        'sources:\n  - id: missing\n    title: Missing\n    file: absent.pdf\n',
      );
      expect(runWithInitCwd(['sources', 'list', '--pack', 'pack'], parent).stdout).toContain(
        'missing\tMissing\tmissing',
      );
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  it('reports broken packs and checks grounded lessons with and without citations', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'broken');
      cpSync(join(root, 'tests/fixtures/content'), pack, { recursive: true });
      const lesson = join(pack, 'lessons/derivatives.yaml');
      const original = readFileSync(lesson, 'utf8');
      const noCitation = original.replace(
        'sources: [{ source: fixture-notes, section: "Chapter 1" }]\n',
        '',
      );
      writeFileSync(lesson, noCitation);
      const invalid = run(['check', pack]);
      expect(invalid.status).toBe(1);
      expect(invalid.stderr).toContain('grounded curriculum requires at least one source citation');
      writeFileSync(lesson, original);
      expect(run(['check', pack]).status).toBe(0);
      writeFileSync(join(pack, 'curriculum.yaml'), 'curriculum: invalid\n');
      expect(run(['check', pack]).status).toBe(1);
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  it('reports the missing curriculum for every command that reads a pack', () => {
    const parent = temporaryDirectory();
    try {
      const missingDirectory = join(parent, 'missing');
      const emptyDirectory = join(parent, 'without-curriculum');
      mkdirSync(emptyDirectory);
      const readers = [
        (directory: string) => ['check', directory],
        (directory: string) => ['dev', '--pack', directory],
        (directory: string) => ['new', 'topic', 'topic', '--title', 'Topic', '--pack', directory],
        (directory: string) => ['new', 'lesson', 'topic', '--pack', directory],
        (directory: string) => [
          'new',
          'course',
          'course',
          '--title',
          'Course',
          '--pack',
          directory,
        ],
        (directory: string) => ['sources', 'list', '--pack', directory],
        (directory: string) => ['sources', 'add', join(parent, 'missing.pdf'), '--pack', directory],
      ];
      for (const directory of [missingDirectory, emptyDirectory]) {
        const expected = `No course pack at ${directory} (missing curriculum.yaml).`;
        for (const args of readers) {
          const result = run(args(directory));
          expect(result.status).toBe(1);
          expect(result.stderr).toContain(expected);
        }
      }
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  }, 60_000);

  it('runs academy dev with the absolute pack directory in CONTENT_DIR', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'pack');
      copyPack(pack);
      const bin = join(parent, 'bin');
      const output = join(parent, 'content-dir');
      mkdirSync(bin);
      const fakePnpm = join(bin, 'pnpm');
      writeFileSync(fakePnpm, `#!/bin/sh\nprintf '%s' "$CONTENT_DIR" > '${output}'\n`);
      chmodSync(fakePnpm, 0o755);
      const result = spawnSync(process.execPath, ['--import', 'tsx', cli, 'dev', 'pack'], {
        cwd: root,
        encoding: 'utf8',
        env: {
          ...process.env,
          INIT_CWD: parent,
          PATH: `${bin}:${process.env.PATH}`,
        },
      });
      expect(result.status).toBe(0);
      expect(readFileSync(output, 'utf8')).toBe(pack);
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });
});
