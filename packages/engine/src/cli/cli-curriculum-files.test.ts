import { cpSync, existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { parse, stringify } from 'yaml';

import { root, run, runWithInitCwd, temporaryDirectory } from './tests/helpers.js';

vi.setConfig({ testTimeout: 60_000 });

describe('academy CLI', () => {
  it('finds concept files by their domain header and topic ID', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'content');
      cpSync(join(root, 'content'), pack, { recursive: true });
      const topicId = 'new-post-training-topic';
      const createdTopic = run([
        'new',
        'topic',
        topicId,
        '--title',
        'New post-training topic',
        '--domain',
        'llm-post-training',
        '--pack',
        pack,
      ]);
      expect(createdTopic.status).toBe(0);
      expect(readFileSync(join(pack, 'concepts/post-training.yaml'), 'utf8')).toContain(
        `id: ${topicId}`,
      );
      expect(existsSync(join(pack, 'concepts/llm-post-training.yaml'))).toBe(false);

      const postTraining = parse(
        readFileSync(join(pack, 'concepts/post-training.yaml'), 'utf8'),
      ) as { concepts: Array<{ id: string; status: string }> };
      const stub = postTraining.concepts.find((concept) => concept.status === 'stub');
      if (!stub) throw new Error('Expected a stub topic in post-training.yaml');
      expect(run(['new', 'lesson', stub.id, '--pack', pack]).status).toBe(0);

      const checked = runWithInitCwd(['check', pack], parent);
      expect(checked.status).toBe(1);
      const issues = checked.stderr.trim().split('\n').filter(Boolean);
      expect(issues.length).toBeGreaterThan(0);
      expect(issues.every((issue) => issue.includes('TODO field at '))).toBe(true);
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  }, 60_000);

  it('adds course placeholders to the existing domain file regardless of its filename', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'pack');
      expect(run(['init', pack, '--title', 'Applied Science']).status).toBe(0);
      const renamedFile = join(pack, 'concepts/science.yaml');
      renameSync(join(pack, 'concepts/main.yaml'), renamedFile);
      const created = run([
        'new',
        'course',
        'advanced-path',
        '--title',
        'Advanced path',
        '--pack',
        pack,
      ]);
      expect(created.status).toBe(0);
      expect(readFileSync(renamedFile, 'utf8')).toContain('advanced-path-first-topic');
      expect(existsSync(join(pack, 'concepts/main.yaml'))).toBe(false);
      expect(run(['check', pack]).status).toBe(0);
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  it('finds renamed course files and refuses to overwrite a file owned by another course', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'pack');
      expect(run(['init', pack, '--title', 'Applied Science']).status).toBe(0);
      const courseFile = join(pack, 'courses/advanced-path.yaml');
      renameSync(join(pack, 'courses/applied-science-basics.yaml'), courseFile);
      const added = run([
        'new',
        'topic',
        'second-topic',
        '--title',
        'Second topic',
        '--pack',
        pack,
      ]);
      expect(added.status).toBe(0);
      expect(readFileSync(courseFile, 'utf8')).toContain('second-topic');
      const original = readFileSync(courseFile, 'utf8');
      const conflict = run([
        'new',
        'course',
        'advanced-path',
        '--title',
        'Advanced path',
        '--pack',
        pack,
      ]);
      expect(conflict.status).toBe(1);
      expect(conflict.stderr).toContain('Refusing to overwrite');
      expect(readFileSync(courseFile, 'utf8')).toBe(original);
      expect(run(['check', pack]).status).toBe(0);
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  it('creates a valid unit placeholder when the first domain has no concept file', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'pack');
      run(['init', pack, '--title', 'Applied Science']);
      const conceptFile = join(pack, 'concepts/main.yaml');
      const conceptData = parse(readFileSync(conceptFile, 'utf8')) as {
        concepts: Array<{ id: string }>;
        domain: string;
      };
      conceptData.domain = 'other';
      const firstConcept = conceptData.concepts[0];
      if (!firstConcept) throw new Error('Missing generated concept');
      firstConcept.id = 'anchor-topic';
      renameSync(conceptFile, join(pack, 'concepts/other.yaml'));
      writeFileSync(join(pack, 'concepts/other.yaml'), stringify(conceptData));

      const curriculumFile = join(pack, 'curriculum.yaml');
      const curriculum = parse(readFileSync(curriculumFile, 'utf8')) as {
        domains: Array<{ id: string; title: string; description: string }>;
      };
      curriculum.domains.push({
        id: 'other',
        title: 'Other',
        description: 'Other topics.',
      });
      writeFileSync(curriculumFile, stringify(curriculum));

      const courseFile = join(pack, 'courses/applied-science-basics.yaml');
      const course = parse(readFileSync(courseFile, 'utf8')) as {
        units: Array<{ concepts: string[] }>;
      };
      const firstUnit = course.units[0];
      if (!firstUnit) throw new Error('Missing generated course unit');
      firstUnit.concepts = ['anchor-topic'];
      writeFileSync(courseFile, stringify(course));

      expect(
        run(['new', 'course', 'advanced-path', '--title', 'Advanced path', '--pack', pack]).status,
      ).toBe(0);
      expect(readFileSync(join(pack, 'concepts/main.yaml'), 'utf8')).toContain(
        'id: advanced-path-first-topic',
      );
      expect(run(['check', pack]).status).toBe(0);
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });
});
