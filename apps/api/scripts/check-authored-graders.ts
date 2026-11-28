import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Exercise } from '@open-academy/engine';
import {
  ExerciseSchema,
  gradeExercise,
  instantiateExercise,
  isTemplate,
} from '@open-academy/engine';
import { parse } from 'yaml';
import { resolveContentDirectory } from '../src/content/load.js';

const directory = join(resolveContentDirectory(), 'exercises');
let files: string[];
try {
  files = (await readdir(directory)).filter((file) => file.endsWith('.yaml')).sort();
} catch (error) {
  if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
  files = [];
}
const failures: string[] = [];
let exerciseCount = 0;
let commonWrongCount = 0;

for (const file of files) {
  const raw = parse(await readFile(join(directory, file), 'utf8'));
  if (!isRecord(raw) || !Array.isArray(raw.exercises)) {
    failures.push(`${file}: missing exercise list`);
    continue;
  }
  for (const rawExercise of raw.exercises) {
    const parsed = ExerciseSchema.safeParse(rawExercise);
    if (!parsed.success) {
      failures.push(`${file}: invalid exercise structure`);
      continue;
    }
    const authoredExercise = parsed.data;
    const templateExercise = isTemplate(authoredExercise);
    const exercise = templateExercise
      ? instantiateExercise(authoredExercise, 0).exercise
      : authoredExercise;
    const seed = seedForExercise(exercise.id);
    const label = `${file} [${exercise.id}]`;
    const answer = authoredAnswer(exercise);
    if (answer === undefined) {
      failures.push(`${label}: no authored correct answer could be selected`);
      continue;
    }
    const correctResult = await gradeExercise(exercise, answer, { random: mulberry32(seed) });
    exerciseCount += 1;
    if (correctResult.status !== 'graded' || correctResult.correct !== 1) {
      failures.push(`${label}: authored answer graded ${JSON.stringify(correctResult)}`);
    }

    if (
      exercise.type === 'numeric' ||
      exercise.type === 'expression' ||
      (exercise.type === 'code_read' && 'answer' in exercise)
    ) {
      const earlierCommonWrong: CheckableCommonWrong[] = [];
      for (const wrong of exercise.common_wrong ?? []) {
        if (!('answer' in wrong)) continue;
        const wrongResult = await gradeExercise(exercise, wrong.answer, {
          random: mulberry32(seed),
        });
        commonWrongCount += 1;

        let collision: CheckableCommonWrong | undefined;
        for (const earlierWrong of earlierCommonWrong) {
          if (await matchesEarlierCommonWrong(exercise, wrong.answer, earlierWrong, seed)) {
            collision = earlierWrong;
            break;
          }
        }
        if (collision) {
          if (templateExercise) {
            earlierCommonWrong.push(wrong);
            continue;
          }
          failures.push(
            `${label}: common_wrong ${JSON.stringify(wrong.answer)} duplicates earlier common_wrong ${JSON.stringify(collision.answer)}`,
          );
          earlierCommonWrong.push(wrong);
          continue;
        }

        if (wrongResult.status !== 'graded' || wrongResult.mistake_category !== wrong.category) {
          failures.push(
            `${label}: common_wrong ${JSON.stringify(wrong.answer)} expected ${wrong.category}, got ${JSON.stringify(wrongResult)}`,
          );
        }
        earlierCommonWrong.push(wrong);
      }
    }
  }
}

console.log(
  `Checked ${exerciseCount} authored answers and ${commonWrongCount} common_wrong answers across ${files.length} exercise files.`,
);
if (failures.length > 0) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
}

function authoredAnswer(exercise: Exercise): unknown {
  switch (exercise.type) {
    case 'mc':
      return exercise.options.filter((option) => option.correct).map((option) => option.id);
    case 'numeric':
    case 'expression':
      return exercise.type === 'numeric' && !('answer' in exercise) ? undefined : exercise.answer;
    case 'text':
    case 'code_complete':
      return exercise.accept[0];
    case 'code_read':
      return 'answer' in exercise ? exercise.answer : exercise.accept[0];
    case 'debug':
      return {
        line: exercise.buggy_line,
        fixId: exercise.fix_options.find((option) => option.correct)?.id,
      };
    case 'explain':
      return {
        text: exercise.exemplar,
        metCriteria: exercise.rubric.map((criterion) => criterion.id),
      };
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

type CheckableCommonWrong = {
  answer: string | number;
  category: string;
  feedback: string;
  tolerance?: { abs?: number; rel?: number };
};

function seedForExercise(id: string): number {
  return createHash('sha256').update(id).digest().readUInt32LE(0);
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 0x1_0000_0000;
  };
}

async function matchesEarlierCommonWrong(
  exercise: Exercise,
  answer: unknown,
  earlierWrong: CheckableCommonWrong,
  seed: number,
): Promise<boolean> {
  const earlierWrongExercise = {
    ...exercise,
    common_wrong: [earlierWrong],
  } as Exercise;
  const result = await gradeExercise(earlierWrongExercise, answer, {
    random: mulberry32(seed),
  });
  return (
    result.status === 'graded' &&
    result.correct === 0 &&
    result.mistake_category === earlierWrong.category
  );
}
