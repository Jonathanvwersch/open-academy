# Ownership and local checks

Open Academy uses pnpm workspaces. Applications live in `apps`, and reusable libraries in
`packages`. The learner frontend is `apps/web`; the Hono backend is `apps/api`. Authored curriculum
and learner Python projects stay in `content` and `labs`.

Frontend routes describe URLs and loaders; features own pages, queries, mutations and local tests.
The app layer composes features. Generic UI and transport helpers stay below features. Backend
routes decode HTTP and call the request-scoped engine learner; API adapters provide PostgreSQL,
authentication and tutor services. The engine owns common grading, mastery and scheduling rules.
Browser-safe API types live in `packages/engine/src/api`; pure shared behavior
lives in shared. The engine also owns the learner simulator in `src/simulator` and the Academy CLI in
`src/cli`; the HTTP/PostgreSQL simulator driver remains in `apps/api/scripts`. Package exports and
declared workspace dependencies define the public boundary.

`pnpm check` runs architecture checks, Biome, workspace types, curriculum validation and the
checker and tooling tests, without a database or provider keys. `pnpm test:unit` runs database-free
suites, including Python lab verifiers. Run `pnpm labs:setup` once to install the lab requirements
into the checkout’s `.venv`. Both test commands select that interpreter automatically.
`pnpm test` also starts PostgreSQL and runs API integration suites. Playwright journeys and
shared cross-app fixtures remain under root `tests/e2e` and `tests/fixtures`.

`pnpm bootstrap` installs dependencies and configures this checkout's Git hooks. The pre-commit
hook runs architecture and lint checks without rewriting the working tree or index. Hooks remain
bypassable; agents must run checks and relevant tests before handoff. GitHub Actions runs the
checks, unit and API suites, production build, and browser journeys on pushes and pull requests.

`scripts/architecture/policy.mjs` lists public feature modules and deployment exceptions. The
checker resolves imports, aliases, re-exports, dynamic imports and type imports, rejecting cycles
and relative paths that bypass package exports. Keep exceptions narrow and explained. Semantic
decisions about feature cohesion still require review.

Root commands remain the entry point for development and deployment. Migrations and database
runners belong to the API. Root `api/index.ts` is only a Vercel adapter; production serves
`apps/web/dist`. Prompts resolve beside their provider; root-owned assets use `repositoryPath`
instead of the caller's working directory.
