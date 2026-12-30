import { z } from 'zod';
import { creationStep, reviewFields } from '../review-output.js';
import type { draftPage } from './draft-list.js';

// Keep the JSON reference reusable as input to strict follow-up tools.
export class DraftResponse {
  constructor(
    readonly data: unknown,
    readonly option: { webOption?: string } = {},
    readonly metadata?:
      | ReturnType<typeof draftPage>['metadata']
      | { next?: string; arguments?: Record<string, string>; nextStep: string },
  ) {}
}

// Drizzle returns Dates before the SDK serializes structuredContent to JSON.
const timestamp = z.preprocess(
  (value) => (value instanceof Date ? value.toISOString() : value),
  z.string(),
);
const version = {
  id: z.string(),
  revision: z.number().describe('Use this revision for the next edit or export.'),
};
const series = z.object({ id: z.string(), title: z.string(), position: z.number() });
const choice = z.object({ id: z.string(), text: z.string(), label: z.string() });
const question = z.object({
  prompt: z.string(),
  options: z.array(z.string()),
  choices: z.array(choice),
});
const target = z
  .object({ ...version, attempt: z.number() })
  .describe('Copy these fields into answer_private_lesson with the chosen option.');
const turn = {
  attempt: z.number(),
  question,
  target,
  upNext: z
    .object({ title: z.string(), question, target, canPresentWhileSaving: z.boolean() })
    .nullable(),
  next: z.literal('answer_private_lesson'),
};
const files = z
  .record(z.string(), z.string())
  .describe('YAML source keyed by relative content path.');
const prerequisites = z.array(z.object({ id: z.string(), strength: z.enum(['hard', 'soft']) }));
const entrySkills = z.array(
  z.object({ skill: z.string(), topicId: z.string().optional(), courseId: z.string().optional() }),
);
const grade = {
  ...reviewFields,
  title: z.string(),
  ...version,
  correctAnswer: z.string().optional(),
  retry: z.boolean().optional(),
  correct: z.boolean(),
  feedback: z.string(),
  dueAt: timestamp.nullable(),
};
const nextStep = z.string().describe('How to continue from this result.');
export const draftOutputs = {
  get_published_course_outline: z.object({
    id: z.string(),
    version: z.number(),
    title: z.string(),
    courses: z.array(
      z.object({
        id: z.string(),
        title: z.string(),
        description: z.string().optional(),
        entrySkills: entrySkills.optional(),
        outcomes: z.array(z.string()).optional(),
      }),
    ),
  }),
  enroll_published_course: z.object({
    ...creationStep,
    activeCourseId: z.string().nullable(),
    courseId: z.string(),
    path: z.string(),
    url: z.string(),
    nextStep,
  }),
  list_drafts: z.array(
    z.object({
      ...version,
      title: z.string(),
      kind: z.enum(['course', 'lesson']),
      createdAt: timestamp,
      dueAt: timestamp.nullable(),
      objective: z.string().nullable(),
      series: series.nullable(),
      publishedVersion: z.number().nullable(),
    }),
  ),
  open_draft: z.union([
    z.object({ ...version, kind: z.literal('course'), title: z.string(), files }),
    z.object({
      ...version,
      kind: z.literal('lesson'),
      title: z.string(),
      objective: z.string(),
      series: series.optional(),
      diagnosticId: z.string().optional(),
      skillMap: z
        .object({
          diagnosticId: z.string(),
          topic: z.string(),
          map: z.string(),
          skills: z.array(
            z.looseObject({
              id: z.string(),
              label: z.string(),
              level: z.number().nullable(),
              topicId: z.string().optional(),
            }),
          ),
        })
        .optional(),
      startingKnowledge: z.string().optional(),
      explanation: z.string(),
      workedExample: z.string(),
      dueAt: timestamp.nullable(),
      ...turn,
      tutoring: z.object({ mode: z.string(), guidance: z.string() }),
    }),
  ]),
  save_private_lesson: z.object(version),
  answer_private_lesson: z.union([
    z.object({ ...grade, ...turn }),
    z.object({
      ...grade,
      question: z.null(),
      upNext: z.null(),
      passComplete: z.literal(true),
      next: z.enum(['open_draft', 'get_next_activity', 'read_skill_map']).nullable(),
      nextStep: nextStep.optional(),
      arguments: z
        .union([
          z.object({ id: z.string() }),
          z.object({ reviewNow: z.literal(true), reviewTopicId: z.string() }),
          z.object({ diagnosticId: z.string() }),
        ])
        .optional(),
      nextLesson: z
        .object({ id: z.string(), title: z.string(), seriesId: z.string(), position: z.number() })
        .optional(),
    }),
  ]),
  build_from_lesson: z.object({
    ...version,
    seriesId: z.string().optional(),
    lessonCount: z.number().optional(),
    startingKnowledge: z.string().optional(),
  }),
  get_course_extension_context: z.object({
    courseId: z.string(),
    courseVersion: z
      .string()
      .describe('Version required to save approved additions after sign-in.'),
    title: z.string(),
    description: z.string().optional(),
    units: z.array(
      z.object({
        unitNumber: z.number(),
        title: z.string(),
        intro: z.string().optional(),
        topics: z.array(
          z.object({
            id: z.string(),
            title: z.string().optional(),
            description: z.string().optional(),
            domain: z.string().optional(),
            prerequisites: prerequisites.optional(),
          }),
        ),
      }),
    ),
    sourceIds: z.array(z.string()).optional(),
    authoringGuide: z.string(),
    authoringGuideTool: z.string(),
  }),
  extend_course: z.object({ courseId: z.string(), topicIds: z.array(z.string()) }),
  save_course_draft: z.object({
    ...creationStep,
    ...version,
    issues: z.array(z.string()),
    nextStep,
  }),
  preview_course: z.union([
    z.object({
      ...version,
      courses: z.array(
        z.object({
          title: z.string(),
          entrySkills,
          units: z.array(
            z.object({
              title: z.string(),
              topics: z.array(
                z.object({
                  id: z.string(),
                  title: z.string().optional(),
                  prerequisites,
                }),
              ),
            }),
          ),
        }),
      ),
    }),
    z.object({
      ...version,
      title: z.string().optional(),
      summary: z.string().optional(),
      points: z
        .array(z.object({ title: z.string(), explanation: z.string(), worked: z.string() }))
        .optional(),
      questions: z.array(
        z.object({ id: z.string(), prompt: z.string(), options: z.array(choice).optional() }),
      ),
    }),
  ]),
  export_course: z.object({ title: z.string(), files }),
  publish_course: z.union([
    z.object({
      published: z.literal(false).describe('This call only validated the draft.'),
      id: z.uuid(),
      revision: z.int().positive(),
      title: z.string(),
      approvalUrl: z.url().describe('Optional private browser preview.'),
      nextStep: z.string().describe('Ask for explicit confirmation before publishing through MCP.'),
    }),
    z.object({
      published: z.literal(true),
      ...creationStep,
      id: z.uuid().describe('Release ID for enrollment and catalog review.'),
      version: z.int().positive().describe('Published draft revision.'),
      url: z.url().describe('Public course page with downloadable source files.'),
      path: z.string(),
      courseId: z.string().describe('First course ID in this release.'),
      courses: z
        .array(z.object({ id: z.string(), title: z.string() }))
        .min(1)
        .describe('All courses in the release. Choose the intended ID for enrollment.'),
    }),
  ]),
  submit_course_to_catalog: z.object({ requested: z.literal(true), version: z.number() }),
  delete_draft: z.union([
    z.object({ id: z.string(), deleted: z.literal(true), kind: z.string(), title: z.string() }),
    z.object({ id: z.string(), deleted: z.literal(false), alreadyDeleted: z.literal(true) }),
  ]),
};
