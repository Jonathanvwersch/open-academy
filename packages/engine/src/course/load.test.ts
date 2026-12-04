import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { expect, it } from 'vitest';
import { parse, stringify } from 'yaml';
import { ContentValidationError, loadContentFromDirectory, parseCourses } from './load.js';

type FixtureMultistepDocument = {
  context: string;
  parts: Array<{ exercise: { prompt: string } }>;
};

async function readPackFiles(root: string): Promise<Record<string, string>> {
  return Object.fromEntries(
    await Promise.all(
      (await readdir(root, { recursive: true }))
        .filter((file) => file.endsWith('.yaml'))
        .map(
          async (file) =>
            [file.replaceAll('\\', '/'), await readFile(join(root, file), 'utf8')] as const,
        ),
    ),
  );
}

async function captureValidationError(
  run: () => unknown | Promise<unknown>,
): Promise<ContentValidationError> {
  try {
    await run();
  } catch (error) {
    if (error instanceof ContentValidationError) return error;
    throw error;
  }
  throw new Error('Expected content validation to fail');
}

it('parses the same content as the directory loader', async () => {
  const directory = resolve('tests/fixtures/content');
  expect(parseCourses(await readPackFiles(directory))).toEqual(
    await loadContentFromDirectory(directory),
  );
});

it('indexes multistep parts without adding them to regular exercise pools', async () => {
  const content = await loadContentFromDirectory(resolve('tests/fixtures/content'));

  expect(content.multistepsById.get('fixture-gradient-path')?.parts).toEqual([
    expect.objectContaining({
      concept: 'derivatives',
      exercise: expect.objectContaining({ id: 'fixture-multistep-derivative' }),
    }),
    expect.objectContaining({
      concept: 'gradients',
      exercise: expect.objectContaining({ id: 'fixture-multistep-gradient' }),
    }),
    expect.objectContaining({
      concept: 'linear-algebra',
      exercise: expect.objectContaining({ id: 'fixture-multistep-gradient-step' }),
    }),
  ]);
  expect(content.exercisesById.get('fixture-multistep-gradient')?.concept).toBe('gradients');
  expect(
    content.exercisesByConcept
      .get('gradients')
      ?.some(({ id }) => id === 'fixture-multistep-gradient'),
  ).toBe(false);
});

it.each([
  'Using your loss and parameter-trajectory plots, explain what the largest learning rate did.',
  'Do the blocks in our example share weights?',
])('rejects missing context in a standalone exercise: %s', async (prompt) => {
  const files = await readPackFiles(resolve('tests/fixtures/content'));
  const file = 'exercises/gradients.yaml';
  const document = parse(files[file] ?? '');
  const exercise = document.exercises[0];
  exercise.prompt = prompt;
  files[file] = stringify(document);

  const invalid = await captureValidationError(() => parseCourses(files));
  expect(invalid.issues).toContainEqual(
    expect.objectContaining({
      file,
      id: exercise.id,
      message: expect.stringContaining('stand alone'),
    }),
  );
});

it('allows a part prompt to refer to a table in multistep context', async () => {
  const files = await readPackFiles(resolve('tests/fixtures/content'));
  const path = 'multisteps/fixture-gradient-path.yaml';
  const multistep = parse(files[path] ?? '') as FixtureMultistepDocument;
  const firstPart = multistep.parts[0];
  if (!firstPart) throw new Error('Fixture multistep has no parts');
  multistep.context +=
    '\n\nThe table lists the derivative of L with respect to w1 at w1=2.\n\n| Quantity | Value |\n|-|-|\n| Derivative | $4$ |';
  firstPart.exercise.prompt =
    'What is the derivative of $L$ with respect to $w_1$ at $w_1=2$, as shown in the table?';
  files[path] = stringify(multistep);

  expect(() => parseCourses(files)).not.toThrow();
});

it('rejects a table reference when shared context only mentions a table', async () => {
  const files = await readPackFiles(resolve('tests/fixtures/content'));
  const path = 'multisteps/fixture-gradient-path.yaml';
  const multistep = parse(files[path] ?? '') as FixtureMultistepDocument;
  const firstPart = multistep.parts[0];
  if (!firstPart) throw new Error('Fixture multistep has no parts');
  multistep.context = 'The table describes derivative values for the current model.';
  firstPart.exercise.prompt =
    'What is the derivative of $L$ with respect to $w_1$ at $w_1=2$, as shown in the table?';
  files[path] = stringify(multistep);

  const invalid = await captureValidationError(() => parseCourses(files));
  expect(invalid.issues).toContainEqual(
    expect.objectContaining({
      file: path,
      id: 'fixture-multistep-derivative',
      message:
        'exercise prompt references lesson-only context; set lesson_only: true or make it stand alone',
    }),
  );
});

it('rejects a picture reference when shared context contains no picture', async () => {
  const files = await readPackFiles(resolve('tests/fixtures/content'));
  const path = 'multisteps/fixture-gradient-path.yaml';
  const multistep = parse(files[path] ?? '') as FixtureMultistepDocument;
  const firstPart = multistep.parts[0];
  if (!firstPart) throw new Error('Fixture multistep has no parts');
  multistep.context = 'The context contains no image.';
  firstPart.exercise.prompt =
    'What is the derivative of $L$ with respect to $w_1$ at $w_1=2$, as shown in the picture?';
  files[path] = stringify(multistep);

  const invalid = await captureValidationError(() => parseCourses(files));
  expect(invalid.issues).toContainEqual(
    expect.objectContaining({
      file: path,
      id: 'fixture-multistep-derivative',
      message:
        'exercise prompt references lesson-only context; set lesson_only: true or make it stand alone',
    }),
  );
});

it('validates multistep parts against the outline and exercise rules', async () => {
  const files = await readPackFiles(resolve('tests/fixtures/content'));
  const invalidMultistep = await readFile(resolve('tests/fixtures/multistep-invalid.yaml'), 'utf8');
  files['multisteps/invalid.yaml'] = invalidMultistep;

  const invalid = await captureValidationError(() => parseCourses(files));
  const messages = invalid.issues.map(({ message }) => message);
  expect(messages).toEqual(
    expect.arrayContaining([
      'duplicate exercise id',
      'multistep must have at least 2 distinct concepts',
      'multistep part exercise must not be a template',
      'multistep part exercise must not be type explain',
      'dimension "implementation" is not supported by concept "derivatives"',
      'multiple-choice exercise must have at least one correct option',
    ]),
  );

  files['multisteps/invalid.yaml'] = invalidMultistep.replace(
    '  - concept: derivatives\n    exercise:\n      id: ms-invalid-template',
    '  - concept: switching-topic\n    exercise:\n      id: ms-invalid-template',
  );
  const outsideOutline = await captureValidationError(() => parseCourses(files));
  expect(outsideOutline.issues).toContainEqual(
    expect.objectContaining({
      file: 'multisteps/invalid.yaml',
      message: 'concept "switching-topic" is not in course outline "fixture-course"',
    }),
  );
});

it('normalizes ./-prefixed paths', async () => {
  const files = await readPackFiles(resolve('tests/fixtures/content'));
  const prefixedFiles = Object.fromEntries(
    Object.entries(files).map(([path, source]) => [`./${path}`, source]),
  );
  expect(parseCourses(prefixedFiles)).toEqual(parseCourses(files));
});

it('reports the same invalid file as the directory loader', async () => {
  const directory = resolve('tests/fixtures/content');
  const files = await readPackFiles(directory);
  files['courses/fixture-course.yaml'] = 'course: [';
  const scratch = await mkdtemp(join(tmpdir(), 'engine-content-'));

  try {
    for (const [file, source] of Object.entries(files)) {
      const path = join(scratch, ...file.split('/'));
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, source);
    }

    const parseError = await captureValidationError(() => parseCourses(files));
    const directoryError = await captureValidationError(() => loadContentFromDirectory(scratch));
    expect(parseError.message).toBe(directoryError.message);
    expect(parseError.issues).toEqual(directoryError.issues);
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
});
