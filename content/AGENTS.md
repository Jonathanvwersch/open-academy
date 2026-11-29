# Authored curriculum

- Write and rewrite lessons with `../.agents/skills/write-lesson/SKILL.md`; `lessons/gradient-descent.yaml` is the model lesson.
- Write, rewrite and audit questions with `../.agents/skills/write-questions/SKILL.md`.
- Keep authored content here and executable learner projects in `../labs/<project-id>`.
- Preserve stable concept, lesson, exercise and project IDs; learner progress and prerequisites depend on them.
- Write multi-topic problems under `multisteps/<id>.yaml`. Use 3–6 parts from concepts in the course outline, with globally unique exercise IDs, supported dimensions, and no templates or explain exercises.
- Concepts are core unless marked `supplemental: true`; a supplemental topic cannot be a direct or transitive hard prerequisite of a core topic.
- `curriculum.subjects` orders subject groups; each listed course names its subject with `subject: <id>`.
- From the root run `pnpm content:check` and relevant tests (`pnpm exec vitest run apps/api/tests/content/`). Use `pnpm test` for database-backed learning behavior and `pnpm test:e2e` for journeys.
