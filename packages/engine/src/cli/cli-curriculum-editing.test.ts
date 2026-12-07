import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { parse, stringify } from 'yaml';

import { run, temporaryDirectory } from './tests/helpers.js';

vi.setConfig({ testTimeout: 60_000 });

describe('academy CLI', () => {
  it('creates topics and courses while preserving YAML comments', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'pack');
      expect(run(['init', pack, '--title', 'Applied Science']).status).toBe(0);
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
      expect(run(['init', pack, '--title', 'Applied Science']).status).toBe(0);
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
      expect(run(['init', pack, '--title', 'Applied Science']).status).toBe(0);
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
      expect(run(['init', pack, '--title', 'Applied Science']).status).toBe(0);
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
      expect(run(['init', pack, '--title', 'Applied Science']).status).toBe(0);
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

  it('removes an untouched placeholder created for a new course', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'pack');
      expect(run(['init', pack, '--title', 'Applied Science']).status).toBe(0);
      expect(
        run(['new', 'course', 'advanced-path', '--title', 'Advanced path', '--pack', pack]).status,
      ).toBe(0);
      const created = run([
        'new',
        'topic',
        'advanced-topic',
        '--title',
        'Advanced topic',
        '--course',
        'advanced-path',
        '--unit',
        '1',
        '--pack',
        pack,
      ]);
      expect(created.status, created.stderr).toBe(0);
      expect(created.stdout.trim()).toBe('Removed the starter topic advanced-path-first-topic.');
      const course = parse(readFileSync(join(pack, 'courses/advanced-path.yaml'), 'utf8')) as {
        units: Array<{ concepts: string[] }>;
      };
      expect(course.units[0]?.concepts).toEqual(['advanced-topic']);
      const checked = run(['check', pack]);
      expect(checked.status).toBe(0);
      expect(checked.stdout).toContain('2 topics, 0 lessons, 0 questions, 2 courses');
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  it('keeps a new-course starter after its course title is changed', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'pack');
      expect(run(['init', pack, '--title', 'Applied Science']).status).toBe(0);
      expect(
        run(['new', 'course', 'advanced-path', '--title', 'Advanced path', '--pack', pack]).status,
      ).toBe(0);
      const courseFile = join(pack, 'courses/advanced-path.yaml');
      const courseData = parse(readFileSync(courseFile, 'utf8')) as {
        title: string;
        units: Array<{ concepts: string[] }>;
      };
      courseData.title = 'Renamed path';
      writeFileSync(courseFile, stringify(courseData));

      const created = run([
        'new',
        'topic',
        'advanced-topic',
        '--title',
        'Advanced topic',
        '--course',
        'advanced-path',
        '--unit',
        '1',
        '--pack',
        pack,
      ]);
      expect(created.status, created.stderr).toBe(0);
      expect(created.stdout).not.toContain('Removed the starter topic advanced-path-first-topic.');
      expect(courseData.units[0]?.concepts).toEqual(['advanced-path-first-topic']);
      const updatedCourse = parse(readFileSync(courseFile, 'utf8')) as {
        units: Array<{ concepts: string[] }>;
      };
      expect(updatedCourse.units[0]?.concepts).toEqual([
        'advanced-path-first-topic',
        'advanced-topic',
      ]);
      expect(run(['check', pack]).status).toBe(0);
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  it('keeps a starter topic when its title has been edited', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'pack');
      expect(run(['init', pack, '--title', 'Applied Science']).status).toBe(0);
      const starterId = 'applied-science-first-topic';
      const conceptsFile = join(pack, 'concepts/main.yaml');
      const conceptFile = parse(readFileSync(conceptsFile, 'utf8')) as {
        concepts: Array<{ id: string; title: string }>;
      };
      const starter = conceptFile.concepts.find(({ id }) => id === starterId);
      if (!starter) throw new Error('Missing starter topic');
      starter.title = 'Foundations';
      writeFileSync(conceptsFile, stringify(conceptFile));

      const created = run([
        'new',
        'topic',
        'second-topic',
        '--title',
        'Second topic',
        '--pack',
        pack,
      ]);
      expect(created.status, created.stderr).toBe(0);
      expect(created.stdout).not.toContain(`Removed the starter topic ${starterId}.`);
      expect(readFileSync(conceptsFile, 'utf8')).toContain('title: Foundations');
      expect(run(['check', pack]).status).toBe(0);
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  it('keeps a starter topic owned by a differently named exercises file', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'pack');
      expect(run(['init', pack, '--title', 'Applied Science']).status).toBe(0);
      const starterId = 'applied-science-first-topic';
      mkdirSync(join(pack, 'exercises'), { recursive: true });
      writeFileSync(
        join(pack, 'exercises/other-name.yaml'),
        stringify({
          concept: starterId,
          exercises: [
            {
              id: 'starter-diagnostic',
              dimension: 'conceptual',
              type: 'mc',
              role: 'diagnostic',
              difficulty: 1,
              est_minutes: 1,
              prompt: 'Choose the starter topic.',
              hints: [],
              solution: 'This exercise belongs to the starter topic.',
              options: [
                { id: 'starter', text: 'The starter topic', correct: true },
                { id: 'other', text: 'Another topic', correct: false },
              ],
            },
          ],
        }),
      );

      const created = run([
        'new',
        'topic',
        'second-topic',
        '--title',
        'Second topic',
        '--pack',
        pack,
      ]);
      expect(created.status, created.stderr).toBe(0);
      expect(created.stdout).not.toContain(`Removed the starter topic ${starterId}.`);
      const course = parse(
        readFileSync(join(pack, 'courses/applied-science-basics.yaml'), 'utf8'),
      ) as { units: Array<{ concepts: string[] }> };
      expect(course.units[0]?.concepts).toEqual([starterId, 'second-topic']);
      expect(run(['check', pack]).status).toBe(0);
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  it('keeps a starter topic referenced by a curriculum goal when removal fails validation', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'pack');
      expect(run(['init', pack, '--title', 'Applied Science']).status).toBe(0);
      const starterId = 'applied-science-first-topic';
      const curriculumFile = join(pack, 'curriculum.yaml');
      const curriculum = parse(readFileSync(curriculumFile, 'utf8')) as {
        goals: Array<{ id: string; text: string; concepts: string[] }>;
      };
      curriculum.goals = [
        { id: 'foundations', text: 'Learn the foundations.', concepts: [starterId] },
      ];
      writeFileSync(curriculumFile, stringify(curriculum));
      expect(run(['check', pack]).status).toBe(0);

      const created = run([
        'new',
        'topic',
        'second-topic',
        '--title',
        'Second topic',
        '--pack',
        pack,
      ]);
      expect(created.status, created.stderr).toBe(0);
      expect(created.stdout).not.toContain(`Removed the starter topic ${starterId}.`);
      const course = parse(
        readFileSync(join(pack, 'courses/applied-science-basics.yaml'), 'utf8'),
      ) as { units: Array<{ concepts: string[] }> };
      expect(course.units[0]?.concepts).toEqual([starterId, 'second-topic']);
      const concepts = parse(readFileSync(join(pack, 'concepts/main.yaml'), 'utf8')) as {
        concepts: Array<{ id: string }>;
      };
      expect(concepts.concepts.map(({ id }) => id)).toContain(starterId);
      expect(concepts.concepts.map(({ id }) => id)).toContain('second-topic');
      expect(run(['check', pack]).status).toBe(0);
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });
});
