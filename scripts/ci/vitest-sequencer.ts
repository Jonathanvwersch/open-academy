import { relative, sep } from 'node:path';
import { BaseSequencer, type TestSpecification } from 'vitest/node';

import { balancedShard } from './balanced-shard.js';

// Rounded file durations from GitHub Actions run 47727291885.
const secondsByFile = new Map<string, number>([
  ['apps/api/tests/auth/auth.test.ts', 9],
  ['apps/api/tests/auth/demo.test.ts', 31],
  ['apps/api/tests/content/ai-multisteps.test.ts', 8],
  ['apps/api/tests/content/ai-review-pools.test.ts', 7],
  ['apps/api/tests/content/content.test.ts', 64],
  ['apps/api/tests/content/templates.test.ts', 17],
  ['apps/api/tests/course/course-service.test.ts', 8],
  ['apps/api/tests/course/learn-course-api.test.ts', 27],
  ['apps/api/tests/course/query-budget.test.ts', 14],
  ['apps/api/tests/course/study-map-api.test.ts', 8],
  ['apps/api/tests/course/unknown-pack-state-api.test.ts', 8],
  ['apps/api/tests/exercises/grading.test.ts', 16],
  ['apps/api/tests/learning/learning-flow.test.ts', 20],
  ['apps/api/tests/learning/learning.test.ts', 47],
  ['apps/api/tests/learning/multistep-audit.test.ts', 16],
  ['apps/api/tests/learning/review-invariants.test.ts', 15],
  ['apps/api/tests/learning/scheduler-budget.test.ts', 9],
  ['apps/api/tests/learning/simulate-learners.test.ts', 68],
  ['apps/api/tests/learning/simulation-driver-parity.test.ts', 59],
  ['apps/api/tests/learning/simulation-prerequisite-gap.test.ts', 116],
  ['apps/api/tests/learning/simulation-report.test.ts', 43],
  ['apps/api/tests/learning/timed-mixed-quiz.test.ts', 55],
  ['apps/api/tests/lessons/lesson-quiz.test.ts', 5],
  ['apps/api/tests/lessons/lesson-runs.test.ts', 11],
  ['apps/api/tests/mcp/course-drafts.test.ts', 7],
  ['apps/api/tests/mcp/lesson-walkthrough.test.ts', 6],
  ['apps/api/tests/mcp/practice-hints.test.ts', 9],
  ['apps/api/tests/mcp/study-settings.test.ts', 6],
  ['apps/api/tests/mcp/study.test.ts', 8],
  ['apps/api/tests/mcp/tutoring-memory.test.ts', 11],
  ['apps/api/tests/placement/placement-api.test.ts', 10],
  ['apps/api/tests/tutor/tutor-threads.test.ts', 10],
  ['labs/char-transformer/lab-verifier.test.ts', 2],
  ['labs/lab-verifier.test.ts', 13],
  ['labs/rl-sim/lab-verifier.test.ts', 9],
  ['packages/engine/src/cli/check-command.test.ts', 9],
  ['packages/engine/src/cli/cli-curriculum-editing.test.ts', 47],
  ['packages/engine/src/cli/cli-curriculum-files.test.ts', 24],
  ['packages/engine/src/cli/cli-lesson-authoring.test.ts', 47],
  ['packages/engine/src/cli/index.test.ts', 82],
  ['packages/engine/src/course/option-order.test.ts', 5],
  ['packages/engine/src/engine/create-engine.test.ts', 5],
  ['packages/engine/src/engine/tutoring-memory.test.ts', 8],
  ['packages/engine/src/lessons/grading/authored-answers.test.ts', 6],
  ['packages/engine/src/lessons/grading/code-complete.test.ts', 8],
  ['packages/engine/src/lessons/grading/expression.test.ts', 8],
  ['packages/engine/src/lessons/run-commands.test.ts', 8],
  ['packages/engine/src/planner/generalization-candidate.test.ts', 8],
  ['packages/engine/src/planner/scheduler.test.ts', 2],
  ['packages/engine/src/quizzes/quiz-commands.test.ts', 8],
  ['packages/engine/src/simulator/cli.test.ts', 3],
  ['packages/engine/src/simulator/memory-driver.test.ts', 40],
  ['packages/engine/src/tutor/context.test.ts', 5],
  ['tests/integration/markdown-render.test.ts', 78],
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
