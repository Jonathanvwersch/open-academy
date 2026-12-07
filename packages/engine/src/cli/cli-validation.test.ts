import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { parse, stringify } from 'yaml';

import { root, run, runWithInitCwd, temporaryDirectory } from './tests/helpers.js';

vi.setConfig({ testTimeout: 60_000 });

describe('academy CLI', () => {
  it('initializes a template pack that passes check and refuses non-empty directories', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'my-pack');
      expect(run(['init', pack, '--title', 'Applied Science']).status).toBe(0);
      expect(readFileSync(join(pack, 'concepts/main.yaml'), 'utf8')).toContain(
        'id: applied-science-first-topic',
      );
      const notation = parse(readFileSync(join(pack, 'notation.yaml'), 'utf8')) as {
        avoid: unknown[];
        terms: { id: string; match: string[]; introduced_by: string[] }[];
      };
      expect(notation.terms.map(({ id }) => id)).toEqual([
        'real-space',
        'sum',
        'transpose',
        'matrix',
        'limit',
        'exp',
        'ln',
        'partial',
        'nabla',
        'composition',
        'argmin',
        'hadamard',
        'indicator',
      ]);
      expect(notation.terms.every(({ introduced_by }) => introduced_by.length === 0)).toBe(true);
      expect(notation.avoid).toEqual([]);
      for (const [id, pattern] of [
        ['real-space', 'ℝ'],
        ['sum', '∑'],
        ['transpose', '⊤'],
        ['partial', '∂'],
        ['nabla', '∇'],
        ['composition', '∘'],
        ['hadamard', '⊙'],
        ['indicator', '𝟙'],
      ]) {
        expect(notation.terms.find((term) => term.id === id)?.match).toContain(pattern);
      }
      expect(notation.terms.find((term) => term.id === 'sum')?.match).not.toContain('Σ');
      const result = run(['check', pack]);
      expect(result.status).toBe(0);
      expect(result.stdout).toContain('1 topics, 0 lessons, 0 questions, 1 courses');
      expect(result.stdout).toContain('0 warnings');
      expect(runWithInitCwd(['check', 'my-pack'], parent).status).toBe(0);
      expect(runWithInitCwd(['check'], parent, { CONTENT_DIR: 'my-pack' }).status).toBe(0);
      expect(run(['check'], root, { ...process.env, CONTENT_DIR: pack }).status).toBe(0);
      const templateFiles = [
        '.agents/skills/create-course/SKILL.md',
        '.agents/skills/write-from-sources/SKILL.md',
        '.agents/skills/write-lesson/SKILL.md',
        '.agents/skills/write-lesson/reference/lesson.yaml',
        '.agents/skills/write-lesson/reference/exercises.yaml',
        '.agents/skills/write-lesson/reference/CONTENT_FORMAT.md',
        '.agents/skills/write-lesson/reference/lesson-standard.md',
        '.agents/skills/write-questions/SKILL.md',
        '.agents/skills/set-weights/SKILL.md',
      ];
      const agents = readFileSync(join(pack, 'AGENTS.md'), 'utf8');
      expect(agents).toContain('npm i -D @open-academy/engine');
      expect(agents).toContain('npx academy check');
      expect(agents).not.toContain('{{ACADEMY}}');
      expect(agents).toContain(templateFiles[0]);
      const readme = readFileSync(join(pack, 'README.md'), 'utf8');
      expect(readme).toContain('npm i -D @open-academy/engine');
      expect(readme).toContain('npx academy check');
      for (const file of templateFiles) expect(existsSync(join(pack, file))).toBe(true);
      const transformedFiles = [
        '.agents/skills/write-lesson/SKILL.md',
        '.agents/skills/write-questions/SKILL.md',
        '.agents/skills/set-weights/SKILL.md',
        '.agents/skills/write-lesson/reference/CONTENT_FORMAT.md',
        '.agents/skills/write-lesson/reference/lesson-standard.md',
      ];
      for (const file of transformedFiles) {
        expect(readFileSync(join(pack, file), 'utf8')).not.toMatch(/content\/|docs\/|pnpm |apps\//);
      }
      const packWriteLesson = readFileSync(
        join(pack, '.agents/skills/write-lesson/SKILL.md'),
        'utf8',
      );
      expect(packWriteLesson).toContain('academy prereqs <concept-id>');
      expect(packWriteLesson).not.toContain('pnpm academy prereqs');
      const packWriteQuestions = readFileSync(
        join(pack, '.agents/skills/write-questions/SKILL.md'),
        'utf8',
      );
      expect(packWriteQuestions).toContain('../set-weights/SKILL.md');
      const packSetWeights = readFileSync(
        join(pack, '.agents/skills/set-weights/SKILL.md'),
        'utf8',
      );
      expect(packSetWeights).toContain('academy weights verify <uses.yaml> --pack <dir>');
      const yamlTemplateCopies = [
        ['content/lessons/gradient-descent.yaml', templateFiles[3]],
        ['content/exercises/gradient-descent.yaml', templateFiles[4]],
      ] as const;
      for (const [source, target] of yamlTemplateCopies) {
        expect(readFileSync(join(pack, target), 'utf8')).toBe(
          readFileSync(join(root, source), 'utf8'),
        );
      }
      const referenceLesson = parse(readFileSync(join(pack, templateFiles[3]), 'utf8')) as {
        knowledge_points: Array<{ tldr?: string }>;
      };
      expect(referenceLesson.knowledge_points.length).toBeGreaterThan(0);
      expect(referenceLesson.knowledge_points.every(({ tldr }) => Boolean(tldr))).toBe(true);
      expect(run(['init', pack, '--title', 'Replacement']).status).toBe(1);
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  }, 20_000);

  it('prints non-failing content warnings from academy check', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'pack');
      expect(run(['init', pack, '--title', 'Applied Science']).status).toBe(0);
      for (const [id, title] of [
        ['second-topic', 'Second topic'],
        ['third-topic', 'Third topic'],
        ['fourth-topic', 'Fourth topic'],
        ['fifth-topic', 'Fifth topic'],
      ]) {
        expect(run(['new', 'topic', id, '--title', title, '--pack', pack]).status).toBe(0);
      }

      const result = run(['check', pack]);
      expect(result.status).toBe(0);
      expect(result.stdout).toContain(
        'warning: concepts/main.yaml [fifth-topic] has no prerequisites but sits in unit 1 of Applied Science basics; is a link missing?',
      );
      expect(result.stdout).toContain('1 warning');
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  }, 30_000);

  it('prints prerequisite guidance for a draft with untaught notation', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'pack');
      cpSync(join(root, 'tests/fixtures/content'), pack, { recursive: true });
      const notationFile = join(pack, 'notation.yaml');
      const notation = parse(readFileSync(notationFile, 'utf8')) as {
        terms: Array<{ id: string; label: string; match: string[]; introduced_by: string[] }>;
      };
      notation.terms.push({
        id: 'draft-only-term',
        label: 'draft-only term',
        match: ['draft-only-marker'],
        introduced_by: ['vectors'],
      });
      writeFileSync(notationFile, stringify(notation));
      const lessonFile = join(pack, 'lessons/derivatives.yaml');
      const lesson = parse(readFileSync(lessonFile, 'utf8')) as {
        knowledge_points: Array<{ explain: string }>;
      };
      const firstStep = lesson.knowledge_points[0];
      if (!firstStep) throw new Error('Missing derivatives fixture step');
      firstStep.explain += '\n\nThis draft uses draft-only-marker.';
      writeFileSync(lessonFile, stringify(lesson));

      expect(run(['check', pack]).status).not.toBe(0);
      const result = run(['prereqs', 'derivatives', '--pack', pack]);
      expect(result.status).toBe(0);
      expect(result.stdout).toContain('derivatives');
      expect(result.stderr).toMatch(
        /Note: content has \d+ check errors \(run academy check\)\. Showing prerequisites anyway\./,
      );
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  it('skips missing prerequisite ids in prerequisite guidance', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'pack');
      cpSync(join(root, 'tests/fixtures/content'), pack, { recursive: true });
      const conceptFile = join(pack, 'concepts/math.yaml');
      const concepts = parse(readFileSync(conceptFile, 'utf8')) as {
        concepts: Array<{
          id: string;
          prereqs: Array<{ id: string; strength?: 'hard' | 'soft' }>;
        }>;
      };
      const topic = concepts.concepts.find(({ id }) => id === 'derivatives');
      if (!topic) throw new Error('Missing derivatives fixture topic');
      topic.prereqs.push({ id: 'missing-prerequisite', strength: 'hard' });
      writeFileSync(conceptFile, stringify(concepts));

      const result = run(['prereqs', 'derivatives', '--pack', pack]);
      expect(result.status).toBe(0);
      expect(result.stdout).toContain('derivatives');
      expect(result.stderr).toContain('Note: content has');
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  it('explains how to teach notation before using it in a lesson', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'pack');
      cpSync(join(root, 'tests/fixtures/content'), pack, { recursive: true });

      const notationFile = join(pack, 'notation.yaml');
      const notation = parse(readFileSync(notationFile, 'utf8')) as {
        terms: {
          id: string;
          label: string;
          match: string[];
          introduced_by: string[];
        }[];
        avoid?: unknown[];
      };
      const starterNotation = parse(
        readFileSync(join(root, 'packages/engine/src/cli/template/notation.yaml'), 'utf8'),
      ) as typeof notation;
      const sumTerm = starterNotation.terms.find(({ id }) => id === 'sum');
      const nablaTerm = starterNotation.terms.find(({ id }) => id === 'nabla');
      if (!sumTerm || !nablaTerm) throw new Error('Missing starter notation terms');
      notation.terms.push(sumTerm, nablaTerm);

      const lessonFile = join(pack, 'lessons/vectors.yaml');
      const lesson = parse(readFileSync(lessonFile, 'utf8')) as {
        knowledge_points: { explain: string }[];
      };
      const firstPoint = lesson.knowledge_points[0];
      if (!firstPoint) throw new Error('Missing vector knowledge point');
      firstPoint.explain = `${firstPoint.explain}\n\nThe symbol ${String.raw`\sum`} adds values. The symbol ∇ points along the gradient.`;

      writeFileSync(notationFile, stringify(notation));
      writeFileSync(lessonFile, stringify(lesson));
      for (const directory of ['lessons', 'exercises']) {
        for (const concept of ['switching-topic', 'supervised-learning']) {
          const contentFile = join(pack, directory, `${concept}.yaml`);
          const content = readFileSync(contentFile, 'utf8');
          const sumPattern = directory === 'lessons' ? String.raw`\sum` : String.raw`\\sum`;
          writeFileSync(contentFile, content.replaceAll(sumPattern, 'sum'));
        }
      }
      const switchingLessonFile = join(pack, 'lessons/switching-topic.yaml');
      const switchingLesson = parse(readFileSync(switchingLessonFile, 'utf8')) as {
        knowledge_points: { explain: string }[];
      };
      const switchingFirstPoint = switchingLesson.knowledge_points[0];
      if (!switchingFirstPoint) throw new Error('Missing switching-topic knowledge point');
      switchingFirstPoint.explain = `${switchingFirstPoint.explain}\n\nThe lowercase sigma symbol σ appears here as prose.`;
      writeFileSync(switchingLessonFile, stringify(switchingLesson));

      const missingIntroducer = run(['check', pack]);
      expect(missingIntroducer.status).toBe(1);
      expect(missingIntroducer.stderr).toContain(
        'uses Σ summation, but no topic teaches it yet; near "',
      );
      expect(missingIntroducer.stderr).toContain(
        '. Add the topic that teaches it to introduced_by in notation.yaml',
      );
      expect(missingIntroducer.stderr).toContain(
        'uses ∇ gradient, but no topic teaches it yet; near "',
      );
      expect(missingIntroducer.stderr).not.toContain('lowercase sigma symbol σ');

      const sum = notation.terms.find(({ id }) => id === 'sum');
      if (!sum) throw new Error('Missing summation notation term');
      sum.introduced_by = ['vectors'];
      writeFileSync(notationFile, stringify(notation));
      const missingNablaIntroducer = run(['check', pack]);
      expect(missingNablaIntroducer.status).toBe(1);
      expect(missingNablaIntroducer.stderr).not.toContain(
        'uses Σ summation, but no topic teaches it yet',
      );
      expect(missingNablaIntroducer.stderr).toContain(
        'uses ∇ gradient, but no topic teaches it yet; near "',
      );
      expect(missingNablaIntroducer.stderr).not.toContain('lowercase sigma symbol σ');

      const nabla = notation.terms.find(({ id }) => id === 'nabla');
      if (!nabla) throw new Error('Missing gradient notation term');
      nabla.introduced_by = ['vectors'];
      writeFileSync(notationFile, stringify(notation));
      expect(run(['check', pack]).status).toBe(0);
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });
});
