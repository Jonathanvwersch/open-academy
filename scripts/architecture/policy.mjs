export const publicFeatureModules = {
  web: new Set([
    'features/exercises/exercise-form.tsx',
    'features/exercises/exercise-option-inputs.tsx',
    'features/exercises/feedback-panel.tsx',
    'features/exercises/hint-ladder.tsx',
    'features/lessons/lesson-block.tsx',
    'features/lessons/lesson-markdown.tsx',
    'features/lessons/lesson-runner.tsx',
    'features/quizzes/quiz-start.tsx',
    'features/sessions/session-activity-header.tsx',
    'features/sessions/start-session.ts',
    'features/progress/streak-card.tsx',
    'features/tutor/tutor-sidebar.tsx',
    'features/tutor/connect-your-ai.tsx',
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
  'apps/api/src/db/schema.ts': {
    max: 683,
    reason: 'Drizzle schemas and relations stay together for migration tooling.',
  },
  'apps/api/tests/content/content.test.ts': {
    max: 2682,
    reason: 'Large content integration tests remain untouched for PR C.',
  },
  'apps/api/tests/course/learn-course-api.test.ts': {
    max: 3205,
    reason: 'Large course API integration tests remain untouched for PR C.',
  },
  'apps/api/tests/learning/learning-flow.test.ts': {
    max: 3516,
    reason: 'Large learning-flow integration tests remain untouched for PR C.',
  },
  'apps/api/tests/learning/learning.test.ts': {
    max: 4712,
    reason: 'Large learning integration tests remain untouched for PR C.',
  },
  'apps/api/tests/learning/review-invariants.test.ts': {
    max: 3473,
    reason: 'Large review-invariant tests remain untouched for PR C.',
  },
  'apps/api/tests/learning/simulate-learners.test.ts': {
    max: 1368,
    reason: 'Simulator invariant and setup coverage share the same fixtures.',
  },
  'apps/api/tests/lessons/lesson-runs.test.ts': {
    max: 2427,
    reason: 'Large lesson-run integration tests remain untouched for PR C.',
  },
  'apps/api/tests/lessons/lesson-runner.test.ts': {
    max: 646,
    reason: 'Large lesson-runner integration tests remain untouched for PR C.',
  },
  'apps/api/tests/placement/placement-api.test.ts': {
    max: 640,
    reason: 'Large placement integration tests remain untouched for PR C.',
  },
  'apps/api/tests/tutor/tutor-threads.test.ts': {
    max: 1523,
    reason: 'Large tutor integration tests remain untouched for PR C.',
  },
  'apps/web/src/components/ui/sidebar.tsx': {
    max: 553,
    reason: 'The shared sidebar implementation keeps its stateful accessibility behavior together.',
  },
  'packages/engine/src/engine/create-engine.test.ts': {
    max: 746,
    reason: 'Large engine integration tests remain untouched for PR C.',
  },
  'packages/engine/src/quizzes/quiz-commands.test.ts': {
    max: 556,
    reason: 'Large quiz-command tests remain untouched for PR C.',
  },
  'packages/engine/src/store/learner-store.contract.ts': {
    max: 1942,
    reason: 'The learner-store contract suite remains untouched for PR C.',
  },
  'tests/e2e/app-sidebar.spec.ts': {
    max: 756,
    reason: 'Large end-to-end specifications remain untouched for PR C.',
  },
  'tests/e2e/layout.spec.ts': {
    max: 659,
    reason: 'Large end-to-end specifications remain untouched for PR C.',
  },
  'tests/e2e/learn-course.spec.ts': {
    max: 1488,
    reason: 'Large end-to-end specifications remain untouched for PR C.',
  },
  'tests/e2e/lesson-quiz.spec.ts': {
    max: 964,
    reason: 'Quiz coverage keeps submission, revision, warm-up, and retake in one browser journey.',
  },
  'tests/e2e/lesson-runner.spec.ts': {
    max: 1815,
    reason: 'Lesson flow tests share the lesson runner and practice session setup.',
  },
  'tests/e2e/lesson-step-navigation.spec.ts': {
    max: 858,
    reason: 'Large end-to-end specifications remain untouched for PR C.',
  },
  'tests/e2e/session-cleanup.spec.ts': {
    max: 700,
    reason: 'Large end-to-end specifications remain untouched for PR C.',
  },
  'tests/e2e/timed-mixed-quiz.spec.ts': {
    max: 526,
    reason:
      'Timed quiz journeys verify persisted attempts, safe recovery, and retakes across page reloads.',
  },
  'tests/e2e/tutor-sidebar.spec.ts': {
    max: 3095,
    reason: 'Large end-to-end specifications remain untouched for PR C.',
  },
};
