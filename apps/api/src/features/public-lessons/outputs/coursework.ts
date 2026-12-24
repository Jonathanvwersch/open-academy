import { z } from 'zod';
import { exercise, rubric, titled } from './common.js';

const paper = titled.extend({ authors: z.string(), year: z.number(), est_minutes: z.number() });
export const papers = z.object({
  units: z.array(
    z.object({
      courseId: z.string(),
      courseTitle: z.string(),
      unit: z.number(),
      title: z.string(),
      papers: z.array(paper.extend({ status: z.string() })),
    }),
  ),
});
const judgement = z
  .looseObject({
    criteria: z
      .array(
        z.looseObject({ id: z.string(), judgement: z.string(), evidence: z.string().nullish() }),
      )
      .optional(),
    feedback_md: z.string().optional(),
  })
  .nullable();
const progress = z.object({
  paperId: z.string(),
  lastPage: z.number(),
  notes: z.record(z.string(), z.string()),
  summary: z.string().nullable(),
  summaryJudgement: judgement,
  completedAt: z.string().nullable(),
  updatedAt: z.string(),
});
const detail = z.object({
  paper: paper.loose().extend({
    source: z.union([z.object({ arxiv: z.string() }), z.object({ url: z.string() })]),
    concepts: z.array(z.string()),
    why_this_week: z.string(),
    how_to_read: z.string(),
    questions: z.array(z.looseObject({ id: z.string(), kind: z.string(), prompt: z.string() })),
    summary: z.object({ prompt: z.string(), rubric: rubric.optional() }),
  }),
  progress: progress.nullable(),
  originalUrl: z.string(),
});
const metrics = z.record(z.string(), z.number());
const submission = z.object({
  id: z.string(),
  projectId: z.string(),
  passed: z.number(),
  total: z.number(),
  metrics,
  createdAt: z.string(),
  results: z.object({
    project: z.string(),
    version: z.number(),
    tests: z.array(z.object({ id: z.string(), passed: z.boolean(), message: z.string() })),
    metrics,
    generated_at: z.string(),
  }),
});
const reflection = z.array(exercise);
export const project = z.object({
  project: titled.extend({
    objective: z.string(),
    background: z.string(),
    tasks: z.array(titled.extend({ md: z.string() })),
    acceptance: z.array(z.string()),
    reflection: z.array(z.string()),
    status: z.string(),
  }),
  checksTotal: z.number(),
  submitted: z.boolean(),
  latestSubmission: submission.nullable(),
  evidence: z.string().nullable(),
  reflection,
  status: z.string(),
});
export const courseworkOutputs = {
  read_paper: z.union([papers, detail]),
  read_paper_page: z.object({
    paperId: z.string(),
    title: z.string(),
    page: z.number(),
    text: z.string(),
    truncated: z.boolean(),
  }),
  save_paper_notes: progress,
  submit_paper_summary: z.object({
    judgement,
    completedAt: z.string(),
    rubric,
    reason: z.string().optional(),
  }),
  read_project: z.union([z.array(titled), project]),
  submit_project: z.object({ submission, status: z.string(), evidence: z.string(), reflection }),
};
