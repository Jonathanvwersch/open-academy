# Content format

All curriculum content lives in `content/` as YAML and is validated by `pnpm content:check`. Markdown fields (`md`, `prompt`, `solution`, `feedback`, hint strings) support GFM, KaTeX math (`$…$`, `$$…$$`) and fenced code blocks.

## content/curriculum.yaml
```yaml
schedule: { mon: 60, tue: 60, wed: 60, thu: 60, fri: 60, sat: 300, sun: 60 }   # default minutes
domains:
  - { id: math, title: Mathematics for ML, description: "..." }
courses: [ml-basics]
default_course: ml-basics
subject:
  title: Machine learning
  tutor_context: "The learner is a software engineer building their understanding of this subject."
grounded: false
goals:
  - { id: g-training, text: "Explain how modern ML models are trained", concepts: [gradient-descent, ...] }
```

`subject` and `grounded` are optional. When `grounded: true`, every authored lesson must cite at least one source listed in `sources/index.yaml`.

## content/courses/<course-id>.yaml

Each optional entry skill describes what a learner should already be able to do. Link a refresher with an existing `topicId` or `courseId`. Outcomes describe what learners can do after completing the course.
```yaml
id: ml-basics
title: Machine learning basics
description: "A first path through the subject."
entrySkills:
  - skill: Substitute numbers into a formula.
  - skill: Interpret the components of a vector.
    topicId: vectors
outcomes:
  - Fit a linear model and interpret its predictions.
units:
  - title: Foundations
    intro: "..."
    concepts: [vectors, gradient-descent]
    project: linreg-numpy
    papers: [attention-is-all-you-need]
    saturday: "Build a small model."
    sunday: "Review the week's ideas."
```

Set the optional course field `application_practice: true` to require a standalone application on the second correct answer of a step when one is available. It applies to lessons listed in the course, including shared topics.

Each unit has a non-empty `title` and at least one concept. `intro`, `project`, `papers`, `saturday`, and `sunday` are optional.

## content/concepts/<domain>.yaml
```yaml
domain: math
concepts:
  - id: gradient-descent          # kebab-case, globally unique
    title: Gradient descent
    description: ...
    difficulty: 2                 # 1-5
    est_minutes: 35               # first-learning estimate
    goal_weight: 3                # 0-3 scheduling weight
    dimensions: [conceptual, math, implementation, transfer]   # which apply
    prereqs: [{ id: gradients }, { id: matrices, strength: soft }]   # strength default hard
    confused_with: [classification-softmax]  # optional; list each confusable pair on one side
    related: [other-id]           # optional
    objectives: [{ text: "...", dimension: math }]
    projects: [linreg-numpy]      # optional
    sources: [{ title: "...", url: "https://..." }]   # optional links
    status: authored | stub       # stub = graph node with placement probes only; no lesson or practice
```

On a concept, `prereqs` is an optional array of objects and defaults to `[]`. Each object requires `id`, a concept ID string in kebab-case. The optional `strength` string must be `hard` or `soft` and defaults to `hard`. No other fields are allowed. A bare ID string is invalid.

On a concept, `related` is an array of concept ID strings (`string[]`). Use `[other-concept-id]` for one link or `[]` for none. Objects are invalid.

Concepts are core unless they set `supplemental: true`. A supplemental topic cannot be a direct or transitive hard prerequisite of a core topic; the content checker reports the core topic, supplemental ancestor and prerequisite chain. Soft prerequisites do not count.

`confused_with` is optional. List an easily confused topic on one side only; the content index treats the relation as symmetric. Each ID must refer to another concept and cannot be the concept itself. The scheduler does not plan either topic as new learning on the same local day.

`academy check` warns about prerequisite-free topics deep in a course, fully sequential courses with six or more topics,
and first-unit prerequisites that only appear in later courses in the same subject.
New CLI packs include common notation terms with empty `introduced_by`; add each teaching topic there before using that notation.

Stub concepts may have exercises only when `role: diagnostic`, and must not have a lesson file. These exercises can be used as placement probes. Stub concepts are not scheduled for lessons or practice until authored.

## content/notation.yaml
```yaml
terms: []   # required file; use an empty list when the course does not register notation
avoid: []   # optional prose replacements
```
The loader requires `notation.yaml` whenever the pack has concepts. Each term has an `id`, `label`, `match` regexes, and `introduced_by` topic IDs. A course that does not use maths notation can keep `terms: []`.

## content/lessons/<concept-id>.yaml  (required for authored concepts)

**A knowledge-point title must not contain `$`.** Use plain text such as `Exponential growth` for `knowledge_points[].title`. Put formulas in `explain` or `worked`.

Authored lessons must use `version: 3` and `knowledge_points`. A `version: 1` lesson with `blocks` fails validation with `authored lessons must use knowledge_points`.

```yaml
concept: supervised-learning
version: 3
objective: "What the learner will be able to do."
where_this_fits: |
  Explain how this lesson connects to what the learner already knows, in 30 to 130 words.
recap:
  - concept: vectors
    text: "A vector is a list of numbers that can represent a direction or a quantity."
knowledge_points:
  - id: sl-inputs-targets
    title: Inputs, targets and the model
    tldr: | # optional, shown before explain: 2-4 short bullets, at most 60 words
      - A model turns what you know into a guess.
      - The target is the answer it learns to guess.
    explain: "A short explanation."
    worked: "A worked example with the steps shown."
    problems: [slp-predict, slp-input-target, slp-parameters]
  - id: sl-measuring-error
    title: Measuring error
    explain: "..."
    worked: "..."
    problems: [slp-squared-error, slp-error-sum, slp-why-square]
final: sl-explain
summary: |
  Restate the main results.
  **Next:** Name the next lesson or the practice that follows.
```
Each citation's `source` must match an ID in `sources/index.yaml`; `section` is optional. Source files are not checked for existence.
`where_this_fits` must contain 30–130 words. `summary` must contain a line starting with `**Next:**`. `final` must name a core `explain` exercise for the same concept.

`recap` is optional. If present, include exactly one entry for every prerequisite that has an authored lesson. Each `concept` must be a prerequisite with an authored lesson, and its `text` must state one fact in at most 40 words. The lesson shows each prerequisite as a link with its recap; without this field, it shows the usual “Before this” links instead. When a recap is present, `where_this_fits` is rendered as plain lesson prose below the Recap card.

Knowledge-point lessons have 1–4 steps, as many as the topic needs. The first problem in each step is the concept multiple-choice question, marked `role: basics` in content but labelled like every other question. Each point also needs one `lesson_only` self-explanation question about its worked example.

Knowledge-point IDs are globally unique. Each point needs at least 3 problems, at least 1 fixed problem, and either 3 fixed problems or at least 1 template. The authoring skill asks for at least 5 practice problems across difficulties 1–3. A parameterised template may provide fresh values when fixed items are exhausted. These questions supply both step practice and the lesson quiz. The loader derives legacy-compatible objective, intuition, worked, check, and summary blocks; each check uses the point's first fixed problem.

Legacy `version: 1` files with `blocks` still parse, but authored concepts cannot use that format.

## content/exercises/<concept-id>.yaml
```yaml
concept: gradient-descent
exercises:
  - id: gd-step-numeric           # globally unique
    dimension: math               # conceptual | math | implementation | transfer
    type: numeric                 # see below
    role: core                    # core | transfer | review | diagnostic | check | practice
    difficulty: 2
    target_seconds: 30             # optional response target, 5-600 seconds
    est_minutes: 3
    prompt: "..."
    hints: ["L1 general", "L2 principle", "L3 intermediate step", "L4 partial solution"]  # 0-4 authored; L5 = solution
    solution: "full worked explanation shown after submission"
    # type-specific fields:
```
`target_seconds` is an optional integer from 5 to 600. In review and lesson quizzes, a correct answer that takes longer than this is rated Hard.

Each authored dimension needs at least 5 review questions with role `review`, `core`, `practice`, `transfer`, or `basics`. `lesson_only` questions and templates do not count. Multiple-choice options must write negative numbers in maths, such as `$-1$`. Inline code and fenced code are ignored by that check.

### Type-specific fields

- `mc` uses `options: [{ id, text, correct: bool, feedback?, category? }]`, `multi?: bool` (default single).
- `numeric` uses `answer: number`, `tolerance: { abs?: number, rel?: number }` (default abs 1e-6), `common_wrong?: [{ answer, tolerance?, category, feedback }]`.
- Numeric practice exercises may be parameterised. A template has parameter ranges, optional constraints, and an `answer_expr` instead of `answer`.
  ```yaml
  params:
    w: { min: 1, max: 5, step: 1 } # step defaults to 1
    x: { min: 50, max: 150, step: 10 }
  constraints: ["w * x != 100"]    # mathjs boolean expressions over the parameters
  answer_expr: "w * x + 20"
  common_wrong:
    - { answer_expr: "w * x", category: math_error, feedback: "..." }
  ```
  Exactly one of `answer` and `answer_expr` is required; `answer_expr` requires `params`. Text fields may use `{{= expression }}` to show a sampled calculation. Templates must have role `practice` and be referenced by one knowledge point.
- `expression` uses `answer: "2*w*x - 2*x*y"` (mathjs syntax), `variables: { w: [-3, 3], x: [-3, 3] }` (sample ranges), `common_wrong?: [{ answer, category, feedback }]`. Learner may type `^`, `*`, implicit multiplication is allowed by mathjs.
- `text` uses `accept: ["..."]` (compared case/whitespace-normalized), `regex?: "..."`. Use `exact_match: true` for literal tokens and tool calls whose case, punctuation or internal spaces matter. The grader trims surrounding whitespace and checks the regex with case sensitivity.
- `code_read` uses `code: "..."` (Python), plus either numeric fields (`answer`, `tolerance`) or text fields (`accept`, optional `regex` and `exact_match`).
- `code_complete` uses `code: "... ____ ..."` (one blank), `accept: ["..."]` (whitespace-insensitive, `'`≡`"`).
- `debug` uses `code: "..."`, `buggy_line: 3` (1-based), `fix_options: [{ id, text, correct, feedback? }]`. A correct line and fix earn full credit. The line alone earns 0.5.
- `explain` uses `rubric: [{ id, criterion, weight, required?: bool }]`, `exemplar: "..."`.

Choose a mistake `category` from missing_prerequisite | misunderstood_definition | math_error | incorrect_reasoning | implementation_error | misapplied_technique | recall_failure | incomplete_explanation.

Knowledge-point lessons require a `final` exercise ID. It is the "Explain it" self-check before
the quiz. The learner sees the model answer and marks their own work, so it is not part of the
quiz score. It must identify a core `explain` exercise for the same concept and must not appear
in any knowledge point's `problems`. The loader adds this exercise as the final check block,
after the knowledge points and before the summary. See the
[write-lesson skill](../.agents/skills/write-lesson/SKILL.md) for authoring guidance.

Fenced `svg` blocks in lesson and exercise Markdown render as accessible diagrams. Each SVG
must be well-formed XML with an `<svg>` root, a `viewBox`, and a non-empty `aria-label`.
Scripts, `foreignObject`, event-handler attributes, and external `href` references are
forbidden; colors must be literal hexadecimal values.

A lesson may opt an existing SVG into a trusted interactive visual with the following fence metadata.

````markdown
```svg academy-visual=eigen-directions
<svg viewBox="0 0 640 360" aria-label="Describe the complete static result here">...</svg>
```
````

`eigen-directions` is the only supported scene. It follows the three inputs `(1, 1)`,
`(1, -1)` and `(1, 0)` through the matrix with rows `(2, 1)` and `(1, 2)`. The SVG body
remains required and passes the same accessibility and safety checks as any other diagram.
It is shown when reduced motion is preferred and remains available from the interactive
visual's static-diagram control. Unsupported metadata is rejected by `content:check`;
the renderer falls back to the SVG instead of interpreting unrecognized instructions.

Use motion for a specific teaching moment, such as following an arrow through a transformation,
watching a curve change, or comparing successive steps. It should answer something a still
picture makes hard to follow. Keep explanatory prose, formulas, and an accurate static
diagram; never make playback necessary to answer a question. Use explicit play, pause,
replay, and keyboard-accessible scrubbing, with no autoplay. New scenes need a reviewed,
lesson-owned component and an explicit allowlist entry; authored content cannot execute code.

## content/sources/index.yaml
```yaml
sources:
  - id: gradient-descent-notes
    title: Gradient descent notes
    file: gradient-descent.pdf
    kind: pdf
    added: 2026-11-14
```
The `sources` list may be empty. Each entry has an ID, title, and local filename; `kind` is optional and may be `pdf`, `notes`, `book`, `paper`, `slides`, or `other`. `added` is an optional `YYYY-MM-DD` date. The local file itself is not validated.

Lessons may cite these source IDs with an optional section. `grounded: true` in the curriculum requires each authored lesson to have at least one citation.

## content/projects/<project-id>.yaml
```yaml
id: linreg-numpy
title: ...
status: authored | stub
est_hours: 4
objective: "..."
background: "..."            # markdown
prereqs: [linear-regression, gradient-descent]
tasks: [{ id, title, md }]
acceptance: ["..."]
tests:                       # maps verifier test ids -> evidence
  - { id: test_predict, concepts: [linear-regression], dimension: implementation }
metrics: [{ id: val_mse, label: "Validation MSE", threshold: 0.3, direction: below }]
reflection: [ex-id, ...]     # exercise ids asked after submission
follow_up: ["..."]
```
Metrics use strict `above` or `below` comparisons by default. Set `inclusive: true` on a
metric when equality should pass, for example an accuracy requirement of at least 90%.

Lab code lives in `labs/<project-id>/` (starter/, tests/, README.md). `labs/verify.py <project-id>` writes `labs/<project-id>/work/results.json` in this format.
`{ "project": id, "version": 1, "tests": [{ "id", "passed", "message" }], "metrics": { id: number }, "generated_at": iso }`.

## content/multisteps/<id>.yaml
```yaml
id: ms-attention-cost
course: transformers-llms
title: Sizing attention for a long document
context: |
  A single scenario with all the information needed for the questions.
parts:
  - concept: attention-scores
    exercise:
      id: ms-attention-score
      dimension: math
      type: numeric
      role: review
      difficulty: 3
      est_minutes: 3
      prompt: "..."
      hints: []
      solution: "..."
      answer: 128
      tolerance: { abs: 0.000001 }
  - concept: causal-masking
    exercise: { ... }
  - concept: kv-cache
    exercise: { ... }
```
The course must exist, and every part concept must appear in its outline. Each multistep has
3–6 parts across at least two distinct concepts. Each part has one normal authored exercise;
its ID must be unique across exercise files and all multistep parts, and its dimension must
belong to its concept. Templates and `type: explain` are not allowed.

## content/papers/<paper-id>.yaml
```yaml
id: attention-is-all-you-need
title: "Attention Is All You Need"
authors: "Vaswani et al."
year: 2017
est_minutes: 90
source: { arxiv: "1706.03762v7" } # or { url: "https://arxiv.org/pdf/1706.03762.pdf" }
concepts: [attention, transformer-block]
why_this_week: "..."
how_to_read: "..."
questions:
  - { id: claim, kind: claim, prompt: "..." }
  - { id: method, kind: method, prompt: "..." }
  - { id: evidence, kind: evidence, prompt: "..." }
  - { id: limitations, kind: limitations, prompt: "..." }
summary:
  prompt: "..."
  rubric:
    - { id: contribution, criterion: "...", weight: 1, required: true }
    - { id: evidence, criterion: "...", weight: 1, required: false }
    - { id: limitation, criterion: "...", weight: 1, required: false }
  exemplar: "..."
```
Paper IDs and concepts must exist, and each paper must be assigned to at least one course unit. A paper can appear in several units. Each paper has exactly one question of each kind. URLs must be HTTPS PDFs hosted on `arxiv.org`, `homes.cs.washington.edu`, `proceedings.neurips.cc` or `people.math.harvard.edu`; arXiv identifiers include a version suffix. The PDF fetcher checks the host of every redirect and requires a PDF content type and PDF bytes. Summary rubrics contain 3–5 uniquely identified criteria.
