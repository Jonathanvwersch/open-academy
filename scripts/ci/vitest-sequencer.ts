import { relative, sep } from 'node:path';
import { BaseSequencer, type TestSpecification } from 'vitest/node';

import { balancedShard } from './balanced-shard.js';

// Rounded file durations from GitHub Actions run 47733015941, with estimates for split files.
const secondsByFile = new Map<string, number>([
  ['apps/api/tests/auth/auth.test.ts', 15],
  ['apps/api/tests/auth/demo-isolation.test.ts', 28],
  ['apps/api/tests/auth/demo.test.ts', 23],
  ['apps/api/tests/content/content.test.ts', 15],
  ['apps/api/tests/course/learn-course-api.test.ts', 4],
  ['apps/api/tests/learning/learning-flow.test.ts', 7],
  ['apps/api/tests/learning/review-invariants.test.ts', 22],
  ['apps/api/tests/learning/simulate-learners.test.ts', 29],
  ['apps/api/tests/learning/simulation-driver-parity.test.ts', 60],
  ['apps/api/tests/learning/simulation-prerequisite-gap.test.ts', 60],
  ['apps/api/tests/learning/simulation-report.test.ts', 72],
  ['apps/api/tests/lessons/lesson-runs.test.ts', 11],
  ['apps/api/tests/mcp/course-drafts.test.ts', 21],
  ['apps/api/tests/mcp/lesson-walkthrough.test.ts', 12],
  ['apps/api/tests/mcp/study-settings.test.ts', 15],
  ['apps/api/tests/mcp/study.test.ts', 21],
  ['apps/api/tests/mcp/tutoring-memory.test.ts', 17],
  ['apps/api/tests/papers/papers.test.ts', 2],
  ['apps/api/tests/placement/placement-api.test.ts', 3],
  ['apps/api/tests/placement/placement-grants.test.ts', 2],
  ['apps/api/tests/tutor/tutor-threads.test.ts', 4],
  ['labs/char-transformer/lab-verifier.test.ts', 2],
  ['labs/lab-verifier.test.ts', 15],
  ['labs/rl-sim/lab-verifier.test.ts', 11],
  ['packages/engine/src/cli/check-command.test.ts', 10],
  ['packages/engine/src/cli/cli-authoring-rules.test.ts', 36],
  ['packages/engine/src/cli/cli-curriculum-editing.test.ts', 32],
  ['packages/engine/src/cli/cli-curriculum-files.test.ts', 28],
  ['packages/engine/src/cli/cli-lesson-authoring.test.ts', 24],
  ['packages/engine/src/cli/cli-source-management.test.ts', 26],
  ['packages/engine/src/cli/cli-validation.test.ts', 41],
  ['packages/engine/src/cli/index.test.ts', 22],
  ['packages/engine/src/course/load.test.ts', 2],
  ['packages/engine/src/course/option-order.test.ts', 9],
  ['packages/engine/src/engine/create-engine.test.ts', 14],
  ['packages/engine/src/engine/tutoring-memory.test.ts', 11],
  ['packages/engine/src/lessons/grading/expression.test.ts', 10],
  ['packages/engine/src/lessons/run-commands.test.ts', 11],
  ['packages/engine/src/planner/generalization-candidate.test.ts', 7],
  ['packages/engine/src/planner/scheduler.test.ts', 3],
  ['packages/engine/src/quizzes/quiz-commands.test.ts', 10],
  ['packages/engine/src/simulator/cli.test.ts', 4],
  ['packages/engine/src/simulator/memory-driver.test.ts', 55],
  ['packages/engine/src/tutor/context.test.ts', 8],
  ['tests/integration/markdown-corpus-1.test.ts', 20],
  ['tests/integration/markdown-corpus-2.test.ts', 15],
  ['tests/integration/markdown-corpus-3.test.ts', 15],
]);

export default class DurationSequencer extends BaseSequencer {
  override async shard(files: TestSpecification[]) {
    const { root, shard } = this.ctx.config;
    if (!shard) return files;

    const tests = files.map((test) => {
      const path = relative(root, test.moduleId).split(sep).join('/');
      return { test, path, seconds: secondsByFile.get(path) ?? 1 };
    });
    return balancedShard(tests, shard.index, shard.count);
  }
}
