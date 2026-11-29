import { z } from 'zod';
import { DimensionSchema, ExerciseRoleSchema, IdSchema, MistakeCategorySchema } from './schemas.js';

const CommonExerciseSchema = z.object({
  id: IdSchema,
  dimension: DimensionSchema,
  role: ExerciseRoleSchema,
  knowledge_point: IdSchema.optional(),
  lesson_only: z.boolean().default(false),
  difficulty: z.number().int().min(1).max(5),
  target_seconds: z.number().int().min(5).max(600).optional(),
  est_minutes: z.number().positive(),
  prompt: z.string().min(1),
  hints: z.array(z.string().min(1)).max(4).default([]),
  solution: z.string().min(1),
  misconceptions: z
    .array(
      z
        .object({
          category: MistakeCategorySchema,
          feedback: z.string().min(1),
        })
        .strict(),
    )
    .optional(),
});

const OptionSchema = z
  .object({
    id: IdSchema,
    text: z.string().min(1),
    correct: z.boolean(),
    feedback: z.string().optional(),
    category: MistakeCategorySchema.optional(),
  })
  .strict();

const NumericToleranceSchema = z
  .object({
    abs: z.number().nonnegative().optional(),
    rel: z.number().nonnegative().optional(),
  })
  .strict();

const CommonWrongNumericFixedSchema = z
  .object({
    answer: z.number(),
    tolerance: NumericToleranceSchema.optional(),
    category: MistakeCategorySchema,
    feedback: z.string().min(1),
  })
  .strict();

const CommonWrongNumericTemplateSchema = z
  .object({
    answer_expr: z.string().min(1),
    tolerance: NumericToleranceSchema.optional(),
    category: MistakeCategorySchema,
    feedback: z.string().min(1),
  })
  .strict();

const CommonWrongNumericSchema = z.union([
  CommonWrongNumericFixedSchema,
  CommonWrongNumericTemplateSchema,
]);

const CommonWrongExpressionSchema = z
  .object({
    answer: z.string().min(1),
    category: MistakeCategorySchema,
    feedback: z.string().min(1),
  })
  .strict();

const MultipleChoiceExerciseSchema = CommonExerciseSchema.extend({
  type: z.literal('mc'),
  options: z.array(OptionSchema).min(2),
  multi: z.boolean().default(false),
}).strict();

const NumericExerciseBaseSchema = CommonExerciseSchema.extend({
  type: z.literal('numeric'),
  tolerance: NumericToleranceSchema,
});

const NumericExerciseSchema = z.union([
  NumericExerciseBaseSchema.extend({
    answer: z.number(),
    common_wrong: z.array(CommonWrongNumericFixedSchema).optional(),
  }).strict(),
  NumericExerciseBaseSchema.extend({
    answer_expr: z.string().min(1),
    params: z
      .record(
        z.string().min(1),
        z
          .object({
            min: z.number().finite(),
            max: z.number().finite(),
            step: z.number().finite().positive().default(1),
          })
          .strict()
          .refine((range) => range.min <= range.max, {
            message: 'parameter min must be no greater than max',
          }),
      )
      .refine((params) => Object.keys(params).length > 0, {
        message: 'a template must define at least one parameter',
      }),
    constraints: z.array(z.string().min(1)).optional(),
    common_wrong: z.array(CommonWrongNumericSchema).optional(),
  }).strict(),
]);

const ExpressionVariableSchema = z.union([
  z.tuple([z.number().finite(), z.number().finite()]),
  z
    .object({
      values: z.array(z.number().finite()).min(1),
    })
    .strict(),
]);

const ExpressionExerciseSchema = CommonExerciseSchema.extend({
  type: z.literal('expression'),
  answer: z.string().min(1),
  variables: z.record(z.string(), ExpressionVariableSchema),
  common_wrong: z.array(CommonWrongExpressionSchema).optional(),
}).strict();

const TextExerciseSchema = CommonExerciseSchema.extend({
  type: z.literal('text'),
  accept: z.array(z.string().min(1)).min(1),
  regex: z.string().optional(),
  exact_match: z.boolean().optional(),
}).strict();

const CodeReadNumericExerciseSchema = CommonExerciseSchema.extend({
  type: z.literal('code_read'),
  code: z.string().min(1),
  answer: z.number(),
  tolerance: NumericToleranceSchema,
  common_wrong: z.array(CommonWrongNumericFixedSchema).optional(),
}).strict();

const CodeReadTextExerciseSchema = CommonExerciseSchema.extend({
  type: z.literal('code_read'),
  code: z.string().min(1),
  accept: z.array(z.string().min(1)).min(1),
  regex: z.string().optional(),
  exact_match: z.boolean().optional(),
}).strict();

const CodeCompleteExerciseSchema = CommonExerciseSchema.extend({
  type: z.literal('code_complete'),
  code: z.string().min(1),
  accept: z.array(z.string().min(1)).min(1),
}).strict();

const DebugExerciseSchema = CommonExerciseSchema.extend({
  type: z.literal('debug'),
  code: z.string().min(1),
  buggy_line: z.number().int().positive(),
  fix_options: z.array(OptionSchema).min(2),
}).strict();

const ExplainExerciseSchema = CommonExerciseSchema.extend({
  solution: z.string().min(1).optional(),
  type: z.literal('explain'),
  rubric: z
    .array(
      z
        .object({
          id: IdSchema,
          criterion: z.string().min(1),
          weight: z.number().positive(),
          required: z.boolean().default(false),
        })
        .strict(),
    )
    .min(1),
  exemplar: z.string().min(1),
}).strict();

export const ExerciseSchema = z
  .union([
    MultipleChoiceExerciseSchema,
    NumericExerciseSchema,
    ExpressionExerciseSchema,
    TextExerciseSchema,
    CodeReadNumericExerciseSchema,
    CodeReadTextExerciseSchema,
    CodeCompleteExerciseSchema,
    DebugExerciseSchema,
    ExplainExerciseSchema,
  ])
  .superRefine((exercise, context) => {
    if (exercise.role === 'recall' && !exercise.knowledge_point) {
      context.addIssue({
        code: 'custom',
        path: ['knowledge_point'],
        message: 'Recall exercises must specify a knowledge point.',
      });
    } else if (exercise.role !== 'recall' && exercise.knowledge_point !== undefined) {
      context.addIssue({
        code: 'custom',
        path: ['knowledge_point'],
        message: 'Only recall exercises may specify a knowledge point.',
      });
    }
  });

export const ExerciseFileSchema = z
  .object({
    concept: IdSchema,
    exercises: z.array(ExerciseSchema),
  })
  .strict();

export const MultistepSchema = z
  .object({
    id: IdSchema,
    course: IdSchema,
    title: z.string().min(1),
    context: z.string().min(1),
    parts: z
      .array(
        z
          .object({
            concept: IdSchema,
            exercise: ExerciseSchema,
          })
          .strict(),
      )
      .min(3)
      .max(6),
  })
  .strict();

export type Exercise = z.infer<typeof ExerciseSchema>;
export type Multistep = z.infer<typeof MultistepSchema>;
