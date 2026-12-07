import { relative, sep } from 'node:path';
import { BaseSequencer, type TestSpecification } from 'vitest/node';

// Rounded file durations from GitHub Actions run 47721750870. The split suites
// use their constituent test times. These estimates only affect load balance.
const secondsByFile = new Map<string, number>([
  ['apps/api/tests/auth/auth.test.ts', 7],
  ['apps/api/tests/auth/demo.test.ts', 24],
  ['apps/api/tests/content/ai-multisteps.test.ts', 6],
  ['apps/api/tests/content/ai-review-pools.test.ts', 6],
  ['apps/api/tests/content/content.test.ts', 74],
  ['apps/api/tests/content/templates.test.ts', 12],
  ['apps/api/tests/course/course-service.test.ts', 6],
  ['apps/api/tests/course/learn-course-api.test.ts', 21],
  ['apps/api/tests/course/query-budget.test.ts', 12],
  ['apps/api/tests/course/study-map-api.test.ts', 6],
  ['apps/api/tests/course/unknown-pack-state-api.test.ts', 7],
  ['apps/api/tests/exercises/grading.test.ts', 12],
  ['apps/api/tests/learning/learning-flow.test.ts', 16],
  ['apps/api/tests/learning/learning.test.ts', 35],
  ['apps/api/tests/learning/multistep-audit.test.ts', 12],
  ['apps/api/tests/learning/review-invariants.test.ts', 18],
  ['apps/api/tests/learning/scheduler-budget.test.ts', 7],
  ['apps/api/tests/learning/simulate-learners.test.ts', 53],
  ['apps/api/tests/learning/simulation-driver-parity.test.ts', 71],
  ['apps/api/tests/learning/simulation-prerequisite-gap.test.ts', 80],
  ['apps/api/tests/learning/simulation-report.test.ts', 58],
  ['apps/api/tests/learning/timed-mixed-quiz.test.ts', 47],
  ['apps/api/tests/lessons/lesson-quiz.test.ts', 7],
  ['apps/api/tests/lessons/lesson-runs.test.ts', 13],
  ['apps/api/tests/mcp/course-drafts.test.ts', 9],
  ['apps/api/tests/mcp/lesson-walkthrough.test.ts', 7],
  ['apps/api/tests/mcp/practice-hints.test.ts', 7],
  ['apps/api/tests/mcp/study-settings.test.ts', 7],
  ['apps/api/tests/mcp/study.test.ts', 9],
  ['apps/api/tests/mcp/tutoring-memory.test.ts', 7],
  ['apps/api/tests/placement/placement-api.test.ts', 8],
  ['apps/api/tests/tutor/tutor-threads.test.ts', 8],
  ['labs/lab-verifier.test.ts', 10],
  ['labs/rl-sim/lab-verifier.test.ts', 10],
  ['packages/engine/src/cli/check-command.test.ts', 8],
  ['packages/engine/src/cli/cli-curriculum-editing.test.ts', 30],
  ['packages/engine/src/cli/cli-curriculum-files.test.ts', 29],
  ['packages/engine/src/cli/cli-lesson-authoring.test.ts', 38],
  ['packages/engine/src/cli/index.test.ts', 60],
  ['packages/engine/src/course/option-order.test.ts', 6],
  ['packages/engine/src/engine/create-engine.test.ts', 6],
  ['packages/engine/src/engine/tutoring-memory.test.ts', 6],
  ['packages/engine/src/lessons/grading/authored-answers.test.ts', 6],
  ['packages/engine/src/lessons/grading/code-complete.test.ts', 6],
  ['packages/engine/src/lessons/grading/expression.test.ts', 6],
  ['packages/engine/src/lessons/run-commands.test.ts', 6],
  ['packages/engine/src/planner/generalization-candidate.test.ts', 6],
  ['packages/engine/src/quizzes/quiz-commands.test.ts', 6],
  ['packages/engine/src/simulator/cli.test.ts', 4],
  ['packages/engine/src/simulator/memory-driver.test.ts', 34],
  ['packages/engine/src/tutor/context.test.ts', 6],
  ['tests/integration/markdown-render.test.ts', 62],
]);

export default class DurationSequencer extends BaseSequencer {
  override async shard(files: TestSpecification[]) {
    const { root, shard } = this.ctx.config;
    if (!shard) return files;

    const tests = files.map((spec) => {
      const path = relative(root, spec.moduleId).split(sep).join('/');
      return { spec, path, seconds: secondsByFile.get(path) ?? 1 };
    });
    tests.sort((a, b) => b.seconds - a.seconds || a.path.localeCompare(b.path));

    // Every job sees the same test discovery and computes the same partition.
    // Schedule the longest files first on the lightest available shard.
    const shards = Array.from({ length: shard.count }, () => ({
      files: [] as TestSpecification[],
      seconds: 0,
    }));
    for (const test of tests) {
      const lightest = shards.reduce((a, b) => (a.seconds <= b.seconds ? a : b));
      lightest.files.push(test.spec);
      lightest.seconds += test.seconds;
    }
    return shards[shard.index - 1].files;
  }
}
