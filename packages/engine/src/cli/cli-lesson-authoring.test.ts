import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { parse, stringify } from 'yaml';

import { run, runWithInitCwd, temporaryDirectory, usePackFixture } from './tests/helpers.js';

vi.setConfig({ testTimeout: 60_000 });
const copyPack = usePackFixture('Applied Science');

describe('academy CLI', () => {
  it('generates lesson and exercise skeletons with actionable TODO fields', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'pack');
      copyPack(pack);
      const topicId = 'applied-science-first-topic';
      const exerciseFile = join(pack, 'exercises', `${topicId}.yaml`);
      mkdirSync(join(pack, 'exercises'), { recursive: true });
      writeFileSync(
        exerciseFile,
        stringify({
          concept: topicId,
          exercises: [
            {
              id: `${topicId}-diagnostic`,
              dimension: 'conceptual',
              type: 'mc',
              role: 'diagnostic',
              difficulty: 1,
              est_minutes: 1,
              prompt: 'Existing diagnostic question.',
              options: [
                { id: 'a', text: 'Correct', correct: true, feedback: 'Correct.' },
                { id: 'b', text: 'Incorrect', correct: false, feedback: 'Incorrect.' },
              ],
              solution: 'The first option is correct.',
            },
          ],
        }),
      );
      const before = runWithInitCwd(['check', pack], parent);
      expect(before.status, before.stderr).toBe(0);
      const created = run(['new', 'lesson', topicId, '--pack', pack]);
      expect(created.status, created.stderr).toBe(0);
      expect(created.stdout.trim()).toBe(
        'Write it with .agents/skills/write-lesson/SKILL.md, then run academy check.',
      );
      const lessonFile = join(pack, 'lessons', `${topicId}.yaml`);
      const lessonSource = readFileSync(lessonFile, 'utf8');
      const lesson = parse(lessonSource) as {
        knowledge_points: Array<{ tldr?: string }>;
      };
      expect(lesson.knowledge_points[0]?.tldr).toContain(
        '- TODO: Write a short summary of this step.',
      );
      expect(lessonSource).toMatch(/tldr: \|\n\s+- TODO: Write a short summary of this step\./);
      const exercises = parse(readFileSync(exerciseFile, 'utf8')) as {
        exercises: Array<{ id: string; role: string; prompt: string }>;
      };
      const existingDiagnostic = exercises.exercises.filter(
        (exercise) => exercise.id === `${topicId}-diagnostic`,
      );
      expect(existingDiagnostic).toHaveLength(1);
      expect(existingDiagnostic[0]).toMatchObject({
        id: `${topicId}-diagnostic`,
        role: 'diagnostic',
        prompt: 'Existing diagnostic question.',
      });
      const checked = runWithInitCwd(['check', pack], parent);
      expect(checked.status).toBe(1);
      expect(checked.stderr).toContain('TODO field at .objective');
      expect(checked.stderr).toContain('TODO field at .knowledge_points[0].tldr');
      expect(checked.stderr).toContain('TODO field at .exercises[1].prompt');
      expect(
        checked.stderr
          .trim()
          .split('\n')
          .every((issue) => issue.includes('TODO field at ')),
      ).toBe(true);
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  it('generates a loadable review pool for every dimension of a new lesson', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'pack');
      copyPack(pack);
      const topicId = 'applied-science-first-topic';
      const conceptFile = join(pack, 'concepts', 'main.yaml');
      const source = parse(readFileSync(conceptFile, 'utf8')) as {
        concepts: Array<{ dimensions: string[] }>;
      };
      const [concept] = source.concepts;
      if (!concept) throw new Error('Expected a starter concept');
      concept.dimensions = ['math', 'implementation'];
      writeFileSync(conceptFile, stringify(source));

      const created = run(['new', 'lesson', topicId, '--pack', pack]);
      expect(created.status, created.stderr).toBe(0);
      const checked = runWithInitCwd(['check', pack], parent);
      expect(checked.status).toBe(1);
      expect(checked.stderr).toContain('TODO field at .objective');
      expect(
        checked.stderr
          .trim()
          .split('\n')
          .every((issue) => issue.includes('TODO field at ')),
      ).toBe(true);

      const { exercises } = parse(
        readFileSync(join(pack, 'exercises', `${topicId}.yaml`), 'utf8'),
      ) as { exercises: Array<{ dimension: string; role: string }> };
      for (const dimension of concept.dimensions) {
        expect(
          exercises.filter(
            ({ dimension: questionDimension, role }) =>
              questionDimension === dimension && role === 'review',
          ),
        ).toHaveLength(5);
      }
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  it('chooses a free skeleton ID when an existing exercise uses the base ID', () => {
    const parent = temporaryDirectory();
    try {
      const pack = join(parent, 'pack');
      copyPack(pack);
      const topicId = 'applied-science-first-topic';
      const exerciseFile = join(pack, 'exercises', `${topicId}.yaml`);
      mkdirSync(join(pack, 'exercises'), { recursive: true });
      writeFileSync(
        exerciseFile,
        stringify({
          concept: topicId,
          exercises: [
            {
              id: `${topicId}-problem-1`,
              dimension: 'conceptual',
              type: 'mc',
              role: 'diagnostic',
              difficulty: 1,
              est_minutes: 1,
              prompt: 'Existing diagnostic question.',
              options: [
                { id: 'a', text: 'Correct', correct: true, feedback: 'Correct.' },
                { id: 'b', text: 'Incorrect', correct: false, feedback: 'Incorrect.' },
              ],
              solution: 'The first option is correct.',
            },
          ],
        }),
      );

      const before = runWithInitCwd(['check', pack], parent);
      expect(before.status, before.stderr).toBe(0);
      const created = run(['new', 'lesson', topicId, '--pack', pack]);
      expect(created.status, created.stderr).toBe(0);

      const lesson = parse(readFileSync(join(pack, 'lessons', `${topicId}.yaml`), 'utf8')) as {
        knowledge_points: Array<{ problems: string[] }>;
      };
      expect(lesson.knowledge_points[0]?.problems[0]).toBe(`${topicId}-problem-1-2`);

      const exercises = parse(readFileSync(exerciseFile, 'utf8')) as {
        exercises: Array<{ id: string; role: string; prompt: string }>;
      };
      const existingExercise = exercises.exercises.filter(
        (exercise) => exercise.id === `${topicId}-problem-1`,
      );
      expect(existingExercise).toHaveLength(1);
      expect(existingExercise[0]).toMatchObject({
        id: `${topicId}-problem-1`,
        role: 'diagnostic',
        prompt: 'Existing diagnostic question.',
      });
      expect(
        exercises.exercises.find((exercise) => exercise.id === `${topicId}-problem-1-2`),
      ).toMatchObject({
        id: `${topicId}-problem-1-2`,
        role: 'basics',
      });

      const checked = runWithInitCwd(['check', pack], parent);
      expect(checked.status).toBe(1);
      expect(checked.stderr).toContain('TODO field at .objective');
      expect(
        checked.stderr
          .trim()
          .split('\n')
          .every((issue) => issue.includes('TODO field at ')),
      ).toBe(true);
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });
});
