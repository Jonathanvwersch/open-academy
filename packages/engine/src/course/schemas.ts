import { z } from 'zod';

export const IdSchema = z
  .string()
  .regex(
    /^(?:published-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}-[0-9]+--)?[a-z0-9]+(?:-[a-z0-9]+)*$/,
  );
const ProjectEvidenceIdSchema = z.string().regex(/^[a-z0-9]+(?:[_-][a-z0-9]+)*$/);

export const DimensionSchema = z.enum(['conceptual', 'math', 'implementation', 'transfer']);
export const ExerciseRoleSchema = z.enum([
  'core',
  'transfer',
  'review',
  'recall',
  'diagnostic',
  'check',
  'practice',
  'basics',
]);
export const MistakeCategorySchema = z.enum([
  'missing_prerequisite',
  'misunderstood_definition',
  'math_error',
  'incorrect_reasoning',
  'implementation_error',
  'misapplied_technique',
  'recall_failure',
  'incomplete_explanation',
]);

const ScheduleSchema = z
  .object({
    mon: z.number().int().positive(),
    tue: z.number().int().positive(),
    wed: z.number().int().positive(),
    thu: z.number().int().positive(),
    fri: z.number().int().positive(),
    sat: z.number().int().positive(),
    sun: z.number().int().positive(),
  })
  .strict();

export const CourseUnitSchema = z
  .object({
    title: z.string().min(1),
    intro: z.string().optional(),
    project: IdSchema.optional(),
    papers: z.array(IdSchema).optional(),
    saturday: z.string().optional(),
    sunday: z.string().optional(),
    concepts: z.array(IdSchema).min(1),
  })
  .strict();

export const CourseSchema = z
  .object({
    id: IdSchema,
    title: z.string().min(1),
    description: z.string(),
    subject: IdSchema.optional(),
    entrySkills: z
      .array(
        z
          .object({
            skill: z.string().trim().min(1),
            topicId: IdSchema.optional(),
            courseId: IdSchema.optional(),
          })
          .strict(),
      )
      .optional(),
    outcomes: z.array(z.string().trim().min(1)).optional(),
    application_practice: z.boolean().optional(),
    units: z.array(CourseUnitSchema).min(1),
  })
  .strict();

export const CurriculumSchema = z
  .object({
    schedule: ScheduleSchema,
    domains: z
      .array(
        z
          .object({
            id: IdSchema,
            title: z.string().min(1),
            description: z.string(),
          })
          .strict(),
      )
      .min(1),
    courses: z.array(IdSchema).min(1),
    default_course: IdSchema,
    goals: z
      .array(
        z
          .object({
            id: IdSchema,
            text: z.string().min(1),
            concepts: z.array(IdSchema).min(1),
          })
          .strict(),
      )
      .default([]),
    subject: z
      .object({
        title: z.string().min(1),
        tutor_context: z.string().optional(),
      })
      .strict()
      .optional(),
    subjects: z
      .array(
        z
          .object({
            id: IdSchema,
            title: z.string().min(1),
          })
          .strict(),
      )
      .superRefine((subjects, context) => {
        const ids = new Set<string>();
        for (const [index, subject] of subjects.entries()) {
          if (ids.has(subject.id)) {
            context.addIssue({
              code: 'custom',
              message: `duplicate subject id "${subject.id}"`,
              path: [index, 'id'],
            });
          }
          ids.add(subject.id);
        }
      })
      .optional(),
    grounded: z.boolean().optional(),
  })
  .strict();

export const ConceptSchema = z
  .object({
    id: IdSchema,
    title: z.string().min(1),
    description: z.string(),
    difficulty: z.number().int().min(1).max(5),
    est_minutes: z.number().positive(),
    goal_weight: z.number().min(0).max(3),
    supplemental: z.literal(true).optional(),
    dimensions: z.array(DimensionSchema).min(1),
    prereqs: z
      .array(
        z
          .object({
            id: IdSchema,
            strength: z.enum(['hard', 'soft']).default('hard'),
          })
          .strict(),
      )
      .default([]),
    encompassings: z
      .array(
        z
          .object({
            id: IdSchema,
            weight: z.number().min(0).max(1),
          })
          .strict(),
      )
      .optional(),
    confused_with: z.array(IdSchema).optional(),
    related: z.array(IdSchema).default([]),
    objectives: z
      .array(
        z
          .object({
            text: z.string().min(1),
            dimension: DimensionSchema,
          })
          .strict(),
      )
      .min(1),
    projects: z.array(IdSchema).default([]),
    sources: z
      .array(
        z
          .object({
            title: z.string().min(1),
            url: z.string().url(),
          })
          .strict(),
      )
      .default([]),
    status: z.enum(['authored', 'stub']),
  })
  .strict();

export const NotationSchema = z
  .object({
    terms: z
      .array(
        z
          .object({
            id: IdSchema,
            label: z.string().min(1),
            match: z.array(z.string().min(1)).min(1),
            introduced_by: z.array(IdSchema),
          })
          .strict(),
      )
      .default([]),
    avoid: z
      .array(
        z
          .object({
            pattern: z.string().min(1),
            use: z.string().min(1),
          })
          .strict(),
      )
      .optional(),
  })
  .strict();

const BlockMarkdownSchema = z
  .object({
    kind: z.enum(['objective', 'intuition', 'example', 'math', 'worked', 'summary', 'tldr']),
    md: z.string(),
  })
  .strict();

const BlockExerciseSchema = z
  .object({
    kind: z.enum(['check', 'faded']),
    exercise: IdSchema,
    md: z.string().optional(),
  })
  .strict();

const LessonBlockSchema = z.union([BlockMarkdownSchema, BlockExerciseSchema]);

const LessonFieldsSchema = z.object({
  concept: IdSchema,
  version: z.number().int().positive(),
  sources: z
    .array(
      z
        .object({
          source: IdSchema,
          section: z.string().optional(),
        })
        .strict(),
    )
    .optional(),
});

const LegacyLessonSchema = LessonFieldsSchema.extend({
  blocks: z.array(LessonBlockSchema).min(1),
  fast_path: z
    .array(
      z.enum([
        'objective',
        'intuition',
        'example',
        'check',
        'math',
        'worked',
        'faded',
        'summary',
        'tldr',
      ]),
    )
    .default([]),
}).strict();

const KnowledgePointSchema = z
  .object({
    id: IdSchema,
    title: z.string(),
    tldr: z.string().min(1).optional(),
    explain: z.string(),
    worked: z.string(),
    problems: z.array(IdSchema),
    key_prereqs: z.array(IdSchema).max(3).optional(),
  })
  .strict();

const KnowledgePointLessonSchema = LessonFieldsSchema.extend({
  objective: z.string().min(1),
  where_this_fits: z.string().min(1),
  recap: z
    .array(
      z
        .object({
          concept: IdSchema,
          text: z.string().min(1),
        })
        .strict(),
    )
    .min(1)
    .max(4)
    .optional(),
  knowledge_points: z.array(KnowledgePointSchema).min(1).max(4),
  final: IdSchema,
  summary: z.string().min(1),
}).strict();

export const LessonSchema = z.union([LegacyLessonSchema, KnowledgePointLessonSchema]);

export type LessonBlock = z.infer<typeof LessonBlockSchema>;
export type KnowledgePoint = z.infer<typeof KnowledgePointSchema>;
export type LessonInput = z.infer<typeof LessonSchema>;
export type KnowledgePointLessonInput = z.infer<typeof KnowledgePointLessonSchema>;

import type { LessonPrerequisite } from '../api/lessons.js';

export type { LessonPrerequisite } from '../api/lessons.js';
export type Lesson = Omit<z.infer<typeof LegacyLessonSchema>, 'fast_path'> & {
  fast_path: z.infer<typeof LegacyLessonSchema>['fast_path'];
  knowledge_points?: KnowledgePoint[];
  final?: string;
  where_this_fits?: string;
  recap?: { concept: string; text: string }[];
  summary?: string;
  prerequisites?: LessonPrerequisite[];
};

export function normalizeLesson(
  lesson: KnowledgePointLessonInput,
  isTemplateProblem: (exerciseId: string) => boolean,
): Lesson {
  const blocks: LessonBlock[] = [{ kind: 'objective', md: lesson.objective }];
  for (const point of lesson.knowledge_points) {
    if (point.tldr) blocks.push({ kind: 'tldr', md: point.tldr });
    blocks.push({ kind: 'intuition', md: `### ${point.title}\n\n${point.explain}` });
    blocks.push({ kind: 'worked', md: point.worked });
    const fixedProblem = point.problems.slice(1).find((problemId) => !isTemplateProblem(problemId));
    if (fixedProblem) blocks.push({ kind: 'check', exercise: fixedProblem });
  }
  blocks.push({ kind: 'check', exercise: lesson.final });
  blocks.push({ kind: 'summary', md: lesson.summary });
  return {
    concept: lesson.concept,
    version: lesson.version,
    sources: lesson.sources,
    where_this_fits: lesson.where_this_fits,
    recap: lesson.recap,
    summary: lesson.summary,
    final: lesson.final,
    knowledge_points: lesson.knowledge_points,
    blocks,
    fast_path: ['objective', 'summary'],
  };
}

export const ProjectSchema = z
  .object({
    id: IdSchema,
    title: z.string().min(1),
    status: z.enum(['authored', 'stub']),
    est_hours: z.number().positive(),
    objective: z.string().min(1),
    background: z.string(),
    prereqs: z.array(IdSchema).default([]),
    tasks: z
      .array(
        z
          .object({
            id: IdSchema,
            title: z.string().min(1),
            md: z.string(),
          })
          .strict(),
      )
      .default([]),
    acceptance: z.array(z.string()).default([]),
    tests: z
      .array(
        z
          .object({
            id: ProjectEvidenceIdSchema,
            concepts: z.array(IdSchema).min(1),
            dimension: DimensionSchema,
          })
          .strict(),
      )
      .default([]),
    metrics: z
      .array(
        z
          .object({
            id: ProjectEvidenceIdSchema,
            label: z.string().min(1),
            threshold: z.number(),
            direction: z.enum(['below', 'above']),
            inclusive: z.boolean().optional(),
          })
          .strict(),
      )
      .default([]),
    reflection: z.array(IdSchema).default([]),
    follow_up: z.array(z.string()).default([]),
  })
  .strict();

const PaperQuestionSchema = z
  .object({
    id: IdSchema,
    kind: z.enum(['claim', 'method', 'evidence', 'limitations']),
    prompt: z.string().min(1),
  })
  .strict();

const PaperRubricSchema = z
  .object({
    id: IdSchema,
    criterion: z.string().min(1),
    weight: z.number().positive(),
    required: z.boolean().default(false),
  })
  .strict();

export const PaperSchema = z
  .object({
    id: IdSchema,
    title: z.string().min(1),
    authors: z.string().min(1),
    year: z.number().int().positive(),
    est_minutes: z.number().int().min(30).max(180),
    source: z.union([
      z.object({ arxiv: z.string().regex(/^\d{4}\.\d{4,5}v\d+$/) }).strict(),
      z.object({ url: z.string().url() }).strict(),
    ]),
    concepts: z.array(IdSchema).min(1),
    why_this_week: z.string().min(1),
    how_to_read: z.string().min(1),
    questions: z.array(PaperQuestionSchema).length(4),
    summary: z
      .object({
        prompt: z.string().min(1),
        rubric: z.array(PaperRubricSchema).min(3).max(5),
        exemplar: z.string().min(1),
      })
      .strict(),
  })
  .strict();

export const SourceIndexEntrySchema = z
  .object({
    id: IdSchema,
    title: z.string().min(1),
    file: z.string().min(1),
    kind: z.enum(['pdf', 'notes', 'book', 'paper', 'slides', 'other']).optional(),
    added: z.iso.date().optional(),
  })
  .strict();

export const SourceIndexSchema = z
  .object({
    sources: z.array(SourceIndexEntrySchema),
  })
  .strict();

export type Curriculum = z.infer<typeof CurriculumSchema>;
export type Course = z.infer<typeof CourseSchema>;
export type Concept = z.infer<typeof ConceptSchema>;
export type SourceIndexEntry = z.infer<typeof SourceIndexEntrySchema>;
export type SourceIndex = z.infer<typeof SourceIndexSchema>;
export type NotationRegistry = z.infer<typeof NotationSchema>;
export type Project = z.infer<typeof ProjectSchema>;
export type Paper = z.infer<typeof PaperSchema>;
export type Dimension = z.infer<typeof DimensionSchema>;
export type ExerciseRole = z.infer<typeof ExerciseRoleSchema>;
export type MistakeCategory = z.infer<typeof MistakeCategorySchema>;
