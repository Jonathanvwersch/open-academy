import { relative, sep } from 'node:path';
import { BaseSequencer, type TestSpecification } from 'vitest/node';

import { balancedShard } from './balanced-shard.js';

// Rounded file durations from GitHub Actions runs 47754563611 and 47755815623.
const secondsByFile = new Map<string, number>([
  ['apps/api/tests/auth/auth.test.ts', 14],
  ['apps/api/tests/auth/demo-isolation.test.ts', 27],
  ['apps/api/tests/auth/demo.test.ts', 28],
  ['apps/api/tests/content/content.test.ts', 24],
  ['apps/api/tests/course/learn-course-api.test.ts', 6],
  ['apps/api/tests/learning/learning-flow.test.ts', 6],
  ['apps/api/tests/learning/review-invariants.test.ts', 36],
  ['apps/api/tests/learning/simulate-learners.test.ts', 31],
  ['apps/api/tests/learning/simulation-driver-parity.test.ts', 37],
  ['apps/api/tests/learning/simulation-graph-change-report.test.ts', 26],
  ['apps/api/tests/learning/simulation-prerequisite-gap.test.ts', 34],
  ['apps/api/tests/learning/simulation-report.test.ts', 30],
  ['apps/api/tests/learning/simulation-struggling-parity.test.ts', 24],
  ['apps/api/tests/lessons/lesson-runs.test.ts', 13],
  ['apps/api/tests/mcp/course-drafts.test.ts', 19],
  ['apps/api/tests/mcp/course-extensions.test.ts', 3],
  ['apps/api/tests/mcp/lesson-walkthrough.test.ts', 12],
  ['apps/api/tests/mcp/study-settings.test.ts', 13],
  ['apps/api/tests/mcp/study.test.ts', 19],
  ['apps/api/tests/mcp/tutoring-memory.test.ts', 20],
  ['apps/api/tests/placement/placement-api.test.ts', 4],
  ['apps/api/tests/tutor/tutor-threads.test.ts', 4],
  ['labs/lab-verifier.test.ts', 19],
  ['labs/rl-sim/lab-verifier.test.ts', 22],
  ['packages/engine/src/cli/check-command.test.ts', 18],
  ['packages/engine/src/cli/cli-authoring-rules.test.ts', 41],
  ['packages/engine/src/cli/cli-course-placeholders.test.ts', 24],
  ['packages/engine/src/cli/cli-curriculum-editing.test.ts', 23],
  ['packages/engine/src/cli/cli-curriculum-files.test.ts', 11],
  ['packages/engine/src/cli/cli-lesson-authoring.test.ts', 8],
  ['packages/engine/src/cli/cli-source-management.test.ts', 34],
  ['packages/engine/src/cli/cli-validation.test.ts', 26],
  ['packages/engine/src/cli/index.test.ts', 16],
  ['packages/engine/src/course/load.test.ts', 5],
  ['packages/engine/src/course/option-order.test.ts', 12],
  ['packages/engine/src/engine/create-engine.test.ts', 16],
  ['packages/engine/src/engine/tutoring-memory.test.ts', 13],
  ['packages/engine/src/lessons/grading/expression.test.ts', 14],
  ['packages/engine/src/lessons/run-commands.test.ts', 14],
  ['packages/engine/src/planner/generalization-candidate.test.ts', 10],
  ['packages/engine/src/quizzes/quiz-commands.test.ts', 14],
  ['packages/engine/src/simulator/cli.test.ts', 7],
  ['packages/engine/src/simulator/memory-determinism.test.ts', 42],
  ['packages/engine/src/simulator/memory-driver.test.ts', 19],
  ['packages/engine/src/tutor/context.test.ts', 12],
  ['tests/integration/markdown-corpus-1.test.ts', 23],
  ['tests/integration/markdown-corpus-2.test.ts', 23],
  ['tests/integration/markdown-corpus-3.test.ts', 23],
  ['tests/integration/markdown-corpus-4.test.ts', 23],
  ['tests/integration/markdown-corpus-5.test.ts', 23],
]);

function timing(root: string, test: TestSpecification) {
  const path = relative(root, test.moduleId).split(sep).join('/');
  return { test, path, seconds: secondsByFile.get(path) ?? 1 };
}

export default class DurationSequencer extends BaseSequencer {
  override async shard(files: TestSpecification[]) {
    const { root, shard } = this.ctx.config;
    if (!shard) return files;
    return balancedShard(
      files.map((test) => timing(root, test)),
      shard.index,
      shard.count,
    );
  }

  override async sort(files: TestSpecification[]) {
    const { root, shard } = this.ctx.config;
    if (!shard) return super.sort(files);
    return files
      .map((test) => timing(root, test))
      .sort((a, b) => b.seconds - a.seconds)
      .map(({ test }) => test);
  }
}
