export const publicFeatureModules = {
  web: new Set([
    'features/exercises/exercise-form.tsx',
    'features/exercises/feedback-panel.tsx',
    'features/exercises/hint-ladder.tsx',
    'features/lessons/lesson-block.tsx',
    'features/lessons/lesson-runner.tsx',
    'features/quizzes/quiz-start.tsx',
    'features/sessions/session-activity-header.tsx',
    'features/sessions/start-session.ts',
    'features/progress/streak-card.tsx',
    'features/tutor/tutor-sidebar.tsx',
    'features/course/use-switch-course.ts',
    'features/course/queries.ts',
    'features/auth/queries.ts',
    'features/landing/host-routing.ts',
    'features/landing/public-paths.ts',
    'features/map/queries.ts',
    'features/reviews/queries.ts',
  ]),
  api: new Set([
    'features/papers/service.ts',
    'features/tutor/provider.ts',
    'features/tutor/judge-explanation.ts',
    'features/tutor/schemas.ts',
    'features/tutor/service.ts',
  ]),
};

export const sourceLayers = {
  web: new Set(['app', 'routes', 'features', 'components', 'api', 'lib', 'hooks']),
  api: new Set(['features', 'content', 'db', 'http']),
};

export const sourceEntries = {
  web: new Set(['main.tsx', 'routeTree.gen.ts', 'katex-contrib.d.ts', 'vite-env.d.ts']),
  api: new Set(['app.ts', 'index.ts', 'prod.ts', 'vercel.ts', 'config.ts', 'paths.ts']),
};

// The Vercel entry point is a deployment adapter, not a second application.
export const deploymentImports = new Set(['apps/api/dist-vercel/server.mjs']);

export const enginePublicEntries = new Set([
  '@open-academy/engine',
  '@open-academy/engine/api',
  '@open-academy/engine/node',
  '@open-academy/engine/simulator',
  '@open-academy/engine/store',
  '@open-academy/engine/testing',
]);
export const browserForbiddenPackages = new Set(['@open-academy/engine']);
export const browserSafeEngineImports = new Set(['@open-academy/engine/api']);

export const sharedPackageDependencies = new Set(['zod', '@academy/shared']);

// The root Academy script launches the CLI with tsx.
export const engineDependencies = new Set(['mathjs', 'ts-fsrs', 'yaml', 'zod']);

export const engineBuiltins = new Set(['node:crypto', 'node:fs/promises', 'node:path']);

export const engineBuildBuiltins = new Set(['node:fs', 'node:path']);

// The authoring CLI uses Node process and filesystem APIs; engine modules remain browser-safe.
export const cliBuiltins = new Set([
  'node:child_process',
  'node:fs',
  'node:path',
  'node:url',
  'node:util',
]);

// Only the simulator CLI writes reports; keep filesystem access out of simulator drivers.
export const simulatorBuiltins = new Set(['node:fs/promises', 'node:path', 'node:url']);

export const sourceLineAllowlist = {
  'apps/api/src/db/learner-store.ts': {
    max: 1520,
    reason: 'Learner-store queries share transactional state and query-budget constraints.',
  },
  'apps/api/src/db/schema.ts': {
    max: 726,
    reason: 'Drizzle schemas and relations stay together for migration tooling.',
  },
  'apps/api/src/features/tutor/routes.ts': {
    max: 617,
    reason: 'Tutor endpoints share middleware and response contracts.',
  },
  'apps/api/scripts/learner-simulation-http-driver.ts': {
    max: 581,
    reason: 'The simulation HTTP driver shares its deterministic transport protocol.',
  },
  'apps/api/tests/content/content.test.ts': {
    max: 2682,
    reason: 'Large content integration tests remain untouched for PR C.',
  },
  'apps/api/tests/course/learn-course-api.test.ts': {
    max: 3210,
    reason: 'Large course API integration tests remain untouched for PR C.',
  },
  'apps/api/tests/learning/learning-flow.test.ts': {
    max: 3520,
    reason: 'Large learning-flow integration tests remain untouched for PR C.',
  },
  'apps/api/tests/learning/learning.test.ts': {
    max: 4789,
    reason: 'Large learning integration tests remain untouched for PR C.',
  },
  'apps/api/tests/learning/review-invariants.test.ts': {
    max: 3474,
    reason: 'Large review-invariant tests remain untouched for PR C.',
  },
  'apps/api/tests/learning/simulate-learners.test.ts': {
    max: 1540,
    reason: 'Large simulator integration tests remain untouched for PR C.',
  },
  'apps/api/tests/lessons/lesson-runs.test.ts': {
    max: 2433,
    reason: 'Large lesson-run integration tests remain untouched for PR C.',
  },
  'apps/api/tests/lessons/lesson-runner.test.ts': {
    max: 649,
    reason: 'Large lesson-runner integration tests remain untouched for PR C.',
  },
  'apps/api/tests/placement/placement-api.test.ts': {
    max: 638,
    reason: 'Large placement integration tests remain untouched for PR C.',
  },
  'apps/api/tests/tutor/tutor-threads.test.ts': {
    max: 1531,
    reason: 'Large tutor integration tests remain untouched for PR C.',
  },
  'apps/web/src/app/app-shell.tsx': {
    max: 650,
    reason: 'Application shell composition remains in its single route boundary.',
  },
  'apps/web/src/components/ui/sidebar.tsx': {
    max: 553,
    reason: 'The shared sidebar implementation keeps its stateful accessibility behavior together.',
  },
  'apps/web/src/features/course/course-page.tsx': {
    max: 630,
    reason: 'Course-page rendering composes one route-owned content projection.',
  },
  'apps/web/src/features/course/learn-page.tsx': {
    max: 517,
    reason: 'Learn-page layout composes one route-owned activity surface.',
  },
  'apps/web/src/features/exercises/exercise-form.tsx': {
    max: 552,
    reason: 'Exercise form state and grading interaction remain within one feature form.',
  },
  'apps/web/src/features/lessons/lesson-runner.tsx': {
    max: 1264,
    reason: 'Lesson progression and local grading state remain coordinated in one runner.',
  },
  'apps/web/src/features/papers/paper-reader-page.tsx': {
    max: 729,
    reason: 'Paper reading state and pagination share one reader view.',
  },
  'apps/web/src/features/sessions/session-page.tsx': {
    max: 1129,
    reason: 'Session activity state and navigation remain coordinated in one route.',
  },
  'apps/web/src/features/tutor/tutor-sidebar.tsx': {
    max: 1383,
    reason: 'Tutor interactions share the sidebar conversation and lesson state.',
  },
  'packages/engine/src/cli/index.test.ts': {
    max: 1703,
    reason: 'Large CLI integration tests remain untouched for PR C.',
  },
  'packages/engine/src/course/learn-home.ts': {
    max: 917,
    reason: 'Learn-home projections share request-scoped scheduler state.',
  },
  'packages/engine/src/course/schemas.ts': {
    max: 700,
    reason: 'Recursive course schemas share Zod types and transforms.',
  },
  'packages/engine/src/course/validate.ts': {
    max: 1455,
    reason: 'Cross-file validation passes share the parsed content graph and issue collector.',
  },
  'packages/engine/src/cli/index.ts': {
    max: 1171,
    reason: 'CLI commands share pack resolution, parsed arguments, and file-edit transactions.',
  },
  'packages/engine/src/engine/create-engine.test.ts': {
    max: 750,
    reason: 'Large engine integration tests remain untouched for PR C.',
  },
  'packages/engine/src/engine/sessions.ts': {
    max: 563,
    reason: 'Session commands coordinate activity and lesson transitions.',
  },
  'packages/engine/src/planner/scheduler.ts': {
    max: 1516,
    reason: 'Weekday packing coordinates candidate state while focused seams are extracted.',
  },
  'packages/engine/src/quizzes/quiz-commands.test.ts': {
    max: 559,
    reason: 'Large quiz-command tests remain untouched for PR C.',
  },
  'packages/engine/src/quizzes/quiz-commands.ts': {
    max: 617,
    reason: 'Quiz commands coordinate transactional state progression.',
  },
  'packages/engine/src/simulator/simulator.ts': {
    max: 2120,
    reason: 'Profile orchestration and the daily simulation loop remain together by design.',
  },
  'packages/engine/src/store/learner-store.contract.ts': {
    max: 1950,
    reason: 'The learner-store contract suite remains untouched for PR C.',
  },
  'packages/engine/src/store/memory-store.ts': {
    max: 1763,
    reason: 'Memory-store operations share transaction-backed state and serialization.',
  },
  'tests/e2e/app-sidebar.spec.ts': {
    max: 1183,
    reason: 'Large end-to-end specifications remain untouched for PR C.',
  },
  'tests/e2e/layout.spec.ts': {
    max: 645,
    reason: 'Large end-to-end specifications remain untouched for PR C.',
  },
  'tests/e2e/learn-course.spec.ts': {
    max: 1484,
    reason: 'Large end-to-end specifications remain untouched for PR C.',
  },
  'tests/e2e/lesson-runner.spec.ts': {
    max: 2721,
    reason: 'Large end-to-end specifications remain untouched for PR C.',
  },
  'tests/e2e/lesson-step-navigation.spec.ts': {
    max: 857,
    reason: 'Large end-to-end specifications remain untouched for PR C.',
  },
  'tests/e2e/session-cleanup.spec.ts': {
    max: 687,
    reason: 'Large end-to-end specifications remain untouched for PR C.',
  },
  'tests/e2e/tutor-sidebar.spec.ts': {
    max: 3103,
    reason: 'Large end-to-end specifications remain untouched for PR C.',
  },
};
