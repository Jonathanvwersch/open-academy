import { z } from 'zod';

const line = z.string().trim().min(1).max(2000);
const title = line.max(160);
export const skillMapSnapshot = z.strictObject({
  diagnosticId: z.string().trim().min(1).max(200),
  topic: title,
  map: z.string().max(8000),
  skills: z
    .array(
      z.strictObject({
        id: z.string().trim().min(1).max(80),
        label: z.string().trim().min(1).max(80),
        level: z.number().int().min(0).max(5).nullable(),
        topicId: z.string().trim().min(1).max(80).optional(),
      }),
    )
    .max(10),
});
export const privateLesson = z.strictObject({
  title,
  series: z
    .strictObject({
      id: z
        .string()
        .max(160)
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
      title,
      position: z.int().positive(),
    })
    .optional(),
  objective: line,
  explanation: z.string().trim().min(1).max(12000),
  workedExample: line,
  questions: z
    .array(
      z
        .strictObject({
          prompt: line,
          options: z.array(line).min(2).max(8),
          correctIndex: z.int().nonnegative(),
          feedback: line,
        })
        .refine((q) => q.correctIndex < q.options.length, 'Choose a valid option index.'),
    )
    .min(1)
    .max(20),
  diagnosticId: z.string().trim().min(1).max(200).optional(),
  skillMap: skillMapSnapshot.optional(),
});
const filename = z
  .string()
  .regex(
    /^(?:(?:curriculum|notation)|sources\/index|(?:courses|concepts|lessons|exercises|projects|papers|multisteps)\/[a-z0-9][a-z0-9-]{0,100})\.yaml$/,
  );
export const fileChanges = z.record(filename, z.string().max(60000).nullable());
export const pack = z.strictObject({ title, files: z.record(filename, z.string()) });
