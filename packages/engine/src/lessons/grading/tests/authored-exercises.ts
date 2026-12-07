import { readFile } from 'node:fs/promises';
import { parseCourses } from '../../../course/load.js';

const exerciseDirectory = new URL('../../../../../../content/exercises/', import.meta.url);

export async function loadAuthoredExercises(files: string[]) {
  const sources = await Promise.all(
    files.map(async (file) => [
      `exercises/${file}`,
      await readFile(new URL(file, exerciseDirectory), 'utf8'),
    ]),
  );
  return parseCourses(Object.fromEntries(sources), { validate: false }).exercisesById;
}
