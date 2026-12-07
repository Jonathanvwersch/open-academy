import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { parse, stringify } from 'yaml';

import { run, temporaryDirectory, usePackFixture } from './tests/helpers.js';

vi.setConfig({ testTimeout: 60_000 });
const copyPack = usePackFixture('Applied Science');

describe('academy CLI', () => {
  it('creates topics and courses while preserving YAML comments', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'pack');
      copyPack(pack);
      const conceptFile = join(pack, 'concepts/main.yaml');
      writeFileSync(conceptFile, `# Keep this note\n${readFileSync(conceptFile, 'utf8')}`);
      expect(
        run([
          'new',
          'topic',
          'second-topic',
          '--title',
          'Second topic',
          '--requires',
          'applied-science-first-topic',
          '--course',
          'applied-science-basics',
          '--unit',
          '1',
          '--pack',
          pack,
        ]).status,
      ).toBe(0);
      expect(readFileSync(conceptFile, 'utf8')).toContain('# Keep this note');
      const course = parse(
        readFileSync(join(pack, 'courses/applied-science-basics.yaml'), 'utf8'),
      ) as { units: Array<{ concepts: string[] }> };
      expect(course.units[0]?.concepts).toEqual(['applied-science-first-topic', 'second-topic']);
      const concepts = parse(readFileSync(conceptFile, 'utf8')) as {
        concepts: Array<{ id: string; prereqs: Array<{ id: string }> }>;
      };
      expect(concepts.concepts.find(({ id }) => id === 'second-topic')?.prereqs).toContainEqual({
        id: 'applied-science-first-topic',
      });
      expect(
        run(['new', 'course', 'advanced-path', '--title', 'Advanced path', '--pack', pack]).status,
      ).toBe(0);
      const checked = run(['check', pack]);
      expect(checked.status).toBe(0);
      expect(checked.stdout).toContain('3 topics, 0 lessons, 0 questions, 2 courses');
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  it('adds a topic without course options to the default course', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'pack');
      copyPack(pack);
      const created = run([
        'new',
        'topic',
        'second-topic',
        '--title',
        'Second topic',
        '--pack',
        pack,
      ]);
      expect(created.status).toBe(0);
      expect(created.stdout).toContain('Added second-topic to Applied Science basics, unit 1.');
      expect(created.stdout).toContain('Removed the starter topic applied-science-first-topic.');
      const course = parse(
        readFileSync(join(pack, 'courses/applied-science-basics.yaml'), 'utf8'),
      ) as { units: Array<{ concepts: string[] }> };
      expect(course.units[0]?.concepts).toEqual(['second-topic']);
      const concepts = parse(readFileSync(join(pack, 'concepts/main.yaml'), 'utf8')) as {
        concepts: Array<{ id: string }>;
      };
      expect(concepts.concepts.map(({ id }) => id)).toEqual(['second-topic']);
      const checked = run(['check', pack]);
      expect(checked.status).toBe(0);
      expect(checked.stdout).toContain('1 topics, 0 lessons, 0 questions, 1 courses');
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  it('removes the starter topic with explicit course and unit options', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'pack');
      copyPack(pack);
      const created = run([
        'new',
        'topic',
        'second-topic',
        '--title',
        'Second topic',
        '--course',
        'applied-science-basics',
        '--unit',
        '1',
        '--pack',
        pack,
      ]);
      expect(created.status, created.stderr).toBe(0);
      expect(created.stdout.trim()).toBe('Removed the starter topic applied-science-first-topic.');
      const course = parse(
        readFileSync(join(pack, 'courses/applied-science-basics.yaml'), 'utf8'),
      ) as { units: Array<{ concepts: string[] }> };
      expect(course.units[0]?.concepts).toEqual(['second-topic']);
      const concepts = parse(readFileSync(join(pack, 'concepts/main.yaml'), 'utf8')) as {
        concepts: Array<{ id: string }>;
      };
      expect(concepts.concepts.map(({ id }) => id)).toEqual(['second-topic']);
      const checked = run(['check', pack]);
      expect(checked.status).toBe(0);
      expect(checked.stdout).toContain('1 topics, 0 lessons, 0 questions, 1 courses');
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  it('keeps a starter topic after its lesson is created', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'pack');
      copyPack(pack);
      const starterId = 'applied-science-first-topic';
      expect(run(['new', 'lesson', starterId, '--pack', pack]).status).toBe(0);
      const created = run([
        'new',
        'topic',
        'second-topic',
        '--title',
        'Second topic',
        '--course',
        'applied-science-basics',
        '--unit',
        '1',
        '--pack',
        pack,
      ]);
      expect(created.status, created.stderr).toBe(0);
      expect(created.stdout).not.toContain(`Removed the starter topic ${starterId}.`);
      expect(existsSync(join(pack, 'lessons', `${starterId}.yaml`))).toBe(true);
      expect(existsSync(join(pack, 'exercises', `${starterId}.yaml`))).toBe(true);
      const course = parse(
        readFileSync(join(pack, 'courses/applied-science-basics.yaml'), 'utf8'),
      ) as { units: Array<{ concepts: string[] }> };
      expect(course.units[0]?.concepts).toEqual([starterId, 'second-topic']);
      const concepts = parse(readFileSync(join(pack, 'concepts/main.yaml'), 'utf8')) as {
        concepts: Array<{ id: string }>;
      };
      expect(concepts.concepts.map(({ id }) => id)).toContain(starterId);
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  it('keeps a starter topic referenced by another course unit', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'pack');
      copyPack(pack);
      const starterId = 'applied-science-first-topic';
      const courseFile = join(pack, 'courses/applied-science-basics.yaml');
      const originalCourse = parse(readFileSync(courseFile, 'utf8')) as {
        id: string;
        title: string;
        description: string;
        subject: string;
      };
      writeFileSync(
        join(pack, 'courses/other-course.yaml'),
        stringify({
          ...originalCourse,
          id: 'other-course',
          title: 'Other course',
          units: [{ title: 'Basics', concepts: [starterId] }],
        }),
      );
      const curriculumFile = join(pack, 'curriculum.yaml');
      const curriculum = parse(readFileSync(curriculumFile, 'utf8')) as {
        courses: string[];
      };
      curriculum.courses.push('other-course');
      writeFileSync(curriculumFile, stringify(curriculum));

      const created = run([
        'new',
        'topic',
        'second-topic',
        '--title',
        'Second topic',
        '--course',
        'applied-science-basics',
        '--unit',
        '1',
        '--pack',
        pack,
      ]);
      expect(created.status, created.stderr).toBe(0);
      expect(created.stdout).not.toContain(`Removed the starter topic ${starterId}.`);
      const otherCourse = parse(readFileSync(join(pack, 'courses/other-course.yaml'), 'utf8')) as {
        units: Array<{ concepts: string[] }>;
      };
      expect(otherCourse.units[0]?.concepts).toContain(starterId);
      const concepts = parse(readFileSync(join(pack, 'concepts/main.yaml'), 'utf8')) as {
        concepts: Array<{ id: string }>;
      };
      expect(concepts.concepts.map(({ id }) => id)).toContain(starterId);
      expect(run(['check', pack]).status).toBe(0);
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });
});
