import { z } from 'zod';

const limitedText = (limit: number) =>
  z.string().trim().min(1).max(limit).describe(`1 to ${limit} characters.`);
const line = limitedText(2000);
const title = limitedText(160);
export const skillMapSnapshot = z.strictObject({
  diagnosticId: limitedText(200),
  topic: title,
  map: z.string().max(8000).describe('Up to 8000 characters.'),
  skills: z
    .array(
      z.strictObject({
        id: limitedText(80),
        label: limitedText(80),
        level: z
          .number()
          .int()
          .min(0)
          .max(5)
          .nullable()
          .describe('Saved mastery from 0 to 5 or null for an unassessed skill.'),
        topicId: limitedText(80)
          .optional()
          .describe('Published topic ID for a linked skill if available.'),
      }),
    )
    .max(10)
    .describe('Up to 10 skills.'),
});
export const seriesId = z
  .string()
  .max(160)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const privateLesson = z.strictObject({
  title,
  series: z
    .strictObject({
      id: seriesId.describe('Up to 160 characters using lowercase letters, digits and hyphens.'),
      title,
      position: z
        .int()
        .positive()
        .describe('One-based order in this series. Put the final assessment last.'),
    })
    .optional()
    .describe('Omit for a standalone lesson. Reuse the same ID and title across the series.'),
  objective: line,
  explanation: limitedText(24000),
  workedExample: limitedText(6000),
  questions: z
    .array(
      z
        .strictObject({
          prompt: line,
          options: z
            .array(line)
            .min(2)
            .max(8)
            .describe('2 to 8 options of up to 2000 characters each.'),
          correctIndex: z.int().nonnegative().describe('Zero-based index of the correct option.'),
          feedback: line,
        })
        .refine((q) => q.correctIndex < q.options.length, 'Choose a valid option index.'),
    )
    .min(1)
    .max(20)
    .describe('1 to 20 questions.'),
  diagnosticId: limitedText(200)
    .refine((id) => z.uuid().safeParse(id).success, 'Use a valid UUID from save_skill_diagnostic.')
    .optional()
    .describe('ID from save_skill_diagnostic. Max 200 characters.'),
  skillMap: skillMapSnapshot
    .optional()
    .describe(
      'Provide diagnosticId and omit skillMap. The server generates skillMap from the stored diagnostic and ignores any supplied map.',
    ),
});
const filenamePattern =
  /^(?:(?:curriculum|notation)|sources\/index|(?:courses|concepts|lessons|exercises|projects|papers|multisteps)\/[a-z0-9][a-z0-9-]{0,100})\.yaml$/;
const filename = z.string().regex(filenamePattern);
export function invalidPackFilePaths(paths: readonly string[]) {
  return paths.flatMap((path, index) => (filenamePattern.test(path) ? [] : [{ path, index }]));
}
export function invalidPackFilePathMessage(invalid: ReturnType<typeof invalidPackFilePaths>) {
  const label = invalid.length === 1 ? 'Invalid file path' : 'Invalid file paths';
  const listed = invalid
    .slice(0, 5)
    .map(({ path, index }) =>
      ['content/curriculum.yaml', 'content/notation.yaml', 'content/sources/index.yaml'].includes(
        path,
      )
        ? `files.entry.${index} (${path})`
        : `files.entry.${index}`,
    )
    .join(', ');
  const more = invalid.length > 5 ? ` and ${invalid.length - 5} more` : '';
  return (
    `Check files. ${label} ${listed}${more}. ` +
    'Omit any leading content/ prefix and use curriculum.yaml, notation.yaml, sources/index.yaml, ' +
    'or courses/<slug>.yaml, concepts/<slug>.yaml, lessons/<slug>.yaml, exercises/<slug>.yaml, ' +
    'projects/<slug>.yaml, papers/<slug>.yaml, or multisteps/<slug>.yaml with lowercase hyphenated slugs.'
  );
}
export const fileChanges = z.record(z.string(), z.string().max(60000).nullable());
export const pack = z.strictObject({ title, files: z.record(filename, z.string()) });
